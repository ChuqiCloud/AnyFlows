use std::{
    io::{Read, Write},
    net::{SocketAddr, TcpListener, TcpStream},
    sync::{
        Arc,
        atomic::{AtomicUsize, Ordering},
    },
    thread,
    time::Duration,
};

use af_adapter::{
    Adaptor, AdaptorError, AdaptorResult, AdaptorTarget, AnthropicAdaptor, BuiltInClientSimulation,
    Bytes, ChannelType, Credential, HeaderMap, Method, OpenAiAdaptor, Operation, PooledClient,
    Protocol, RelayContext, ResponseMode, UpstreamRequest,
};
use af_domain::{
    ChannelId, ClientSimulationProfile, ClientSimulationResult, UpstreamError, UpstreamServerStatus,
};
use af_httpclient::{HttpClientConfig, HttpClientPool, HttpTimeouts, ProxyConfig, RemoteDnsPolicy};
use af_relay::{
    RelayAttemptGate, RelayAttemptGateError, RelayAttemptGateFuture, RelayAttemptPermit,
    RelayAttemptReleaseFuture, RelayBuildError, RelayCandidate, RelayCandidateRequest, RelayError,
    RelayRequest, RelayState, RelayStateMachine,
};

const TEST_MODEL: &str = "test-model";
const TEST_REQUEST_BODY: &[u8] = br#"{"model":"test-model"}"#;
const TEST_TIMEOUT: Duration = Duration::from_secs(5);

struct ProxyResponse {
    status_line: &'static str,
    body: &'static [u8],
}

#[derive(Clone, Copy)]
enum RejectionStage {
    Credential,
    Url,
    Finalize,
}

struct RejectingAdaptor {
    stage: RejectionStage,
}

#[derive(Clone, Copy)]
enum GateMode {
    Permit,
    Limited,
    Internal,
}

struct FixedAttemptGate {
    mode: GateMode,
    acquired: Arc<AtomicUsize>,
    released: Arc<AtomicUsize>,
}

impl RelayAttemptGate for FixedAttemptGate {
    fn acquire(&self) -> RelayAttemptGateFuture<'_> {
        self.acquired.fetch_add(1, Ordering::AcqRel);
        let mode = self.mode;
        let released = Arc::clone(&self.released);
        Box::pin(async move {
            match mode {
                GateMode::Permit => {
                    Ok(Box::new(RecordingAttemptPermit { released })
                        as Box<dyn RelayAttemptPermit>)
                }
                GateMode::Limited => Err(RelayAttemptGateError::Limited),
                GateMode::Internal => Err(RelayAttemptGateError::Internal),
            }
        })
    }
}

struct RecordingAttemptPermit {
    released: Arc<AtomicUsize>,
}

impl RelayAttemptPermit for RecordingAttemptPermit {
    fn release(self: Box<Self>) -> RelayAttemptReleaseFuture {
        Box::pin(async move {
            self.released.fetch_add(1, Ordering::AcqRel);
        })
    }
}

fn attempt_gate(mode: GateMode) -> (Arc<FixedAttemptGate>, Arc<AtomicUsize>, Arc<AtomicUsize>) {
    let acquired = Arc::new(AtomicUsize::new(0));
    let released = Arc::new(AtomicUsize::new(0));
    (
        Arc::new(FixedAttemptGate {
            mode,
            acquired: Arc::clone(&acquired),
            released: Arc::clone(&released),
        }),
        acquired,
        released,
    )
}

#[async_trait::async_trait]
impl Adaptor for RejectingAdaptor {
    fn channel_type(&self) -> ChannelType {
        ChannelType::OpenAi
    }

    fn default_protocol(&self) -> Protocol {
        Protocol::OpenAiChat
    }

    fn default_base_url(&self) -> &str {
        "https://rejecting.invalid"
    }

    fn supported_models(&self) -> Vec<String> {
        vec![TEST_MODEL.to_owned()]
    }

    fn build_url(
        &self,
        context: &RelayContext,
        target: AdaptorTarget<'_>,
    ) -> AdaptorResult<String> {
        match self.stage {
            RejectionStage::Credential | RejectionStage::Finalize => {
                context.append_path(self.default_base_url(), "v1/chat/completions")
            }
            RejectionStage::Url => Err(AdaptorError::UnsupportedOperation {
                operation: target.operation(),
            }),
        }
    }

    fn setup_headers(
        &self,
        _headers: &mut HeaderMap,
        _credential: &Credential,
        _context: &RelayContext,
    ) -> AdaptorResult<()> {
        match self.stage {
            RejectionStage::Credential => Err(AdaptorError::InvalidHeader),
            RejectionStage::Url | RejectionStage::Finalize => Ok(()),
        }
    }

    async fn finalize_request(
        &self,
        request: UpstreamRequest,
        _credential: &Credential,
        _context: &RelayContext,
    ) -> AdaptorResult<UpstreamRequest> {
        match self.stage {
            RejectionStage::Finalize => Err(AdaptorError::RequestSigning),
            RejectionStage::Credential | RejectionStage::Url => Ok(request),
        }
    }
}

fn direct_client() -> PooledClient {
    HttpClientPool::default()
        .get(&HttpClientConfig::default())
        .expect("测试 HTTP Client 必须可创建")
}

fn proxy_client(address: SocketAddr) -> PooledClient {
    let config = HttpClientConfig::new(
        ProxyConfig::parse(format!("http://{address}")).unwrap(),
        HttpTimeouts::default(),
    )
    .with_remote_dns_policy(RemoteDnsPolicy::TrustProxy);
    HttpClientPool::default()
        .get(&config)
        .expect("测试代理 Client 必须可创建")
}

fn candidate(client: &PooledClient, base_url: &str, models: &[&str]) -> RelayCandidate {
    RelayCandidate::new(
        Arc::new(OpenAiAdaptor::with_supported_models(models.iter().copied())),
        RelayContext::new(client.clone())
            .with_base_url(base_url)
            .expect("测试基础地址必须有效"),
        Credential::api_key("credential-secret").unwrap(),
    )
}

fn grouped_candidate(client: &PooledClient, base_url: &str, channel_id: i64) -> RelayCandidate {
    candidate(client, base_url, &[TEST_MODEL])
        .with_channel_group(ChannelId::new(channel_id).unwrap())
}

fn request() -> RelayRequest {
    RelayRequest::new(
        TEST_MODEL,
        Operation::Chat,
        Method::POST,
        Some(Bytes::from_static(TEST_REQUEST_BODY)),
    )
    .unwrap()
}

fn spawn_proxy(responses: Vec<ProxyResponse>) -> (SocketAddr, thread::JoinHandle<()>) {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let address = listener.local_addr().unwrap();
    let server = thread::spawn(move || {
        for response in responses {
            let (mut stream, _) = listener.accept().unwrap();
            stream.set_read_timeout(Some(TEST_TIMEOUT)).unwrap();
            let request = read_request(&mut stream);
            assert!(request.starts_with(b"POST http://"));
            let header = format!(
                "HTTP/1.1 {}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                response.status_line,
                response.body.len()
            );
            stream.write_all(header.as_bytes()).unwrap();
            stream.write_all(response.body).unwrap();
            stream.flush().unwrap();
        }
    });
    (address, server)
}

fn spawn_capturing_proxy(
    response: ProxyResponse,
) -> (
    SocketAddr,
    std::sync::mpsc::Receiver<Vec<u8>>,
    thread::JoinHandle<()>,
) {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let address = listener.local_addr().unwrap();
    let (sender, receiver) = std::sync::mpsc::channel();
    let server = thread::spawn(move || {
        let (mut stream, _) = listener.accept().unwrap();
        stream.set_read_timeout(Some(TEST_TIMEOUT)).unwrap();
        sender.send(read_request(&mut stream)).unwrap();
        let header = format!(
            "HTTP/1.1 {}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            response.status_line,
            response.body.len()
        );
        stream.write_all(header.as_bytes()).unwrap();
        stream.write_all(response.body).unwrap();
        stream.flush().unwrap();
    });
    (address, receiver, server)
}

fn read_request(stream: &mut TcpStream) -> Vec<u8> {
    let mut request = Vec::with_capacity(1_024);
    let mut buffer = [0_u8; 512];
    let header_end = loop {
        let read = stream.read(&mut buffer).unwrap();
        assert!(read > 0, "客户端在请求头结束前关闭连接");
        request.extend_from_slice(&buffer[..read]);
        assert!(request.len() <= 16 * 1_024, "测试请求超过 16 KiB");
        if let Some(index) = request.windows(4).position(|window| window == b"\r\n\r\n") {
            break index + 4;
        }
    };
    let headers = String::from_utf8_lossy(&request[..header_end]);
    let content_length = headers
        .lines()
        .find_map(|line| {
            let (name, value) = line.split_once(':')?;
            name.eq_ignore_ascii_case("content-length")
                .then(|| value.trim().parse::<usize>().unwrap())
        })
        .unwrap_or(0);
    while request.len() - header_end < content_length {
        let read = stream.read(&mut buffer).unwrap();
        assert!(read > 0, "客户端在请求体结束前关闭连接");
        request.extend_from_slice(&buffer[..read]);
    }
    request
}

struct SemaphoreAttemptGate(Arc<tokio::sync::Semaphore>);

struct SemaphoreAttemptPermit(tokio::sync::OwnedSemaphorePermit);

struct ReleasedLimitedAttemptGate(Arc<tokio::sync::Semaphore>);

impl RelayAttemptGate for ReleasedLimitedAttemptGate {
    fn acquire(&self) -> RelayAttemptGateFuture<'_> {
        Box::pin(async move {
            let _permit = self
                .0
                .clone()
                .acquire_owned()
                .await
                .map_err(|_| RelayAttemptGateError::Internal)?;
            Err(RelayAttemptGateError::Limited)
        })
    }
}

impl RelayAttemptGate for SemaphoreAttemptGate {
    fn acquire(&self) -> RelayAttemptGateFuture<'_> {
        Box::pin(async move {
            let permit = self
                .0
                .clone()
                .acquire_owned()
                .await
                .map_err(|_| RelayAttemptGateError::Internal)?;
            Ok(Box::new(SemaphoreAttemptPermit(permit)) as Box<dyn RelayAttemptPermit>)
        })
    }
}

impl RelayAttemptPermit for SemaphoreAttemptPermit {
    fn release(self: Box<Self>) -> RelayAttemptReleaseFuture {
        Box::pin(async move { drop(self.0) })
    }
}

fn spawn_racing_stream(
    barrier: Arc<std::sync::Barrier>,
    completes: bool,
) -> (SocketAddr, thread::JoinHandle<()>) {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let address = listener.local_addr().unwrap();
    let server = thread::spawn(move || {
        let (mut stream, _) = listener.accept().unwrap();
        stream.set_read_timeout(Some(TEST_TIMEOUT)).unwrap();
        read_request(&mut stream);
        stream
            .write_all(b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\n")
            .unwrap();
        let role = b"data: {\"id\":\"chatcmpl-race\",\"object\":\"chat.completion.chunk\",\"created\":1,\"model\":\"test-model\",\"choices\":[{\"index\":0,\"delta\":{\"role\":\"assistant\"}}]}\n\n";
        write!(stream, "{:x}\r\n", role.len()).unwrap();
        stream.write_all(role).unwrap();
        stream.write_all(b"\r\n").unwrap();
        stream.flush().unwrap();
        barrier.wait();
        if completes {
            let output = b"data: {\"id\":\"chatcmpl-race\",\"object\":\"chat.completion.chunk\",\"created\":1,\"model\":\"test-model\",\"choices\":[{\"index\":0,\"delta\":{\"content\":\"winner\"},\"finish_reason\":\"stop\"}]}\n\ndata: [DONE]\n\n";
            write!(stream, "{:x}\r\n", output.len()).unwrap();
            stream.write_all(output).unwrap();
            stream.write_all(b"\r\n0\r\n\r\n").unwrap();
            stream.flush().unwrap();
        } else {
            // Both upstreams have replied 200, but this one never emits usable output.
            let mut buffer = [0_u8; 1];
            assert_eq!(stream.read(&mut buffer).unwrap(), 0);
        }
    });
    (address, server)
}

#[tokio::test]
async fn race_waits_for_usable_output_and_cancels_loser_permit() {
    let barrier = Arc::new(std::sync::Barrier::new(2));
    let (slow_address, slow_server) = spawn_racing_stream(barrier.clone(), false);
    let (fast_address, fast_server) = spawn_racing_stream(barrier, true);
    let slow_slots = Arc::new(tokio::sync::Semaphore::new(1));
    let fast_slots = Arc::new(tokio::sync::Semaphore::new(1));
    let make_candidate = |address, slots: Arc<tokio::sync::Semaphore>| {
        grouped_candidate(&proxy_client(address), "http://race.invalid", 1)
            .with_race_width(Some(2))
            .with_response_validation(Protocol::OpenAiChat)
            .with_first_output_timeout(TEST_TIMEOUT)
            .with_attempt_gate(Arc::new(SemaphoreAttemptGate(slots)))
    };
    let machine = RelayStateMachine::new(vec![
        // Scheduling already orders the candidate list by Key priority. The
        // configured race width must still span adjacent priority tiers.
        make_candidate(slow_address, slow_slots.clone()),
        make_candidate(fast_address, fast_slots.clone()),
    ])
    .unwrap();
    let response = tokio::time::timeout(
        TEST_TIMEOUT,
        machine.execute_with_report(request().with_response_mode(ResponseMode::Stream)),
    )
    .await
    .unwrap()
    .unwrap();
    assert_eq!(response.report().successful_candidate_index(), Some(1));
    assert_eq!(response.attempts().get(), 2);
    assert_eq!(slow_slots.available_permits(), 1);
    assert_eq!(fast_slots.available_permits(), 0);
    let (response, _, permit) = response.into_parts_with_permit();
    let body = response.into_body().into_bytes().await.unwrap();
    assert!(String::from_utf8_lossy(&body).contains("winner"));
    assert!(String::from_utf8_lossy(&body).contains("[DONE]"));
    permit.unwrap().release().await;
    assert_eq!(fast_slots.available_permits(), 1);
    slow_server.join().unwrap();
    fast_server.join().unwrap();
}

#[tokio::test]
async fn race_refills_failed_slot_without_waiting_for_silent_peer() {
    let (slow_address, slow_server) =
        spawn_racing_stream(Arc::new(std::sync::Barrier::new(1)), false);
    let (fast_address, fast_server) =
        spawn_racing_stream(Arc::new(std::sync::Barrier::new(1)), true);
    let (failed_address, failed_server) = spawn_proxy(vec![ProxyResponse {
        status_line: "401 Unauthorized",
        body: br#"{"error":{"code":"invalid_api_key","message":"invalid API key"}}"#,
    }]);
    let slow_slots = Arc::new(tokio::sync::Semaphore::new(1));
    let (unused_gate, unused_acquired, _) = attempt_gate(GateMode::Permit);
    let make_candidate = |address, channel| {
        grouped_candidate(&proxy_client(address), "http://race.invalid", channel)
            .with_race_width(Some(2))
            .with_retry_limit(Some(0))
            .with_response_validation(Protocol::OpenAiChat)
            .with_first_output_timeout(TEST_TIMEOUT)
    };
    let machine = RelayStateMachine::new(vec![
        make_candidate(slow_address, 1)
            .with_attempt_gate(Arc::new(SemaphoreAttemptGate(slow_slots.clone()))),
        make_candidate(failed_address, 1),
        make_candidate(fast_address, 1),
        make_candidate(fast_address, 2).with_attempt_gate(unused_gate),
    ])
    .unwrap();
    let response = tokio::time::timeout(
        Duration::from_secs(3),
        machine.execute_with_report(request().with_response_mode(ResponseMode::Stream)),
    )
    .await
    .expect("a failed slot must refill before the silent candidate's timeout")
    .unwrap();
    assert_eq!(response.report().successful_candidate_index(), Some(2));
    assert_eq!(response.attempts().get(), 3);
    assert_eq!(response.report().failures().len(), 1);
    assert_eq!(response.report().failures()[0].candidate_index(), 1);
    assert_eq!(unused_acquired.load(Ordering::Acquire), 0);
    assert_eq!(slow_slots.available_permits(), 1);
    let body = response
        .into_response()
        .into_body()
        .into_bytes()
        .await
        .unwrap();
    assert!(String::from_utf8_lossy(&body).contains("winner"));
    slow_server.join().unwrap();
    failed_server.join().unwrap();
    fast_server.join().unwrap();
}

#[tokio::test]
async fn race_refills_retryable_server_failure_with_next_candidate() {
    let (failed_address, failed_server) = spawn_proxy(vec![ProxyResponse {
        status_line: "503 Service Unavailable",
        body: b"{}",
    }]);
    let (success_address, success_server) = spawn_proxy(vec![ProxyResponse {
        status_line: "200 OK",
        body: br#"{"ok":"next-key"}"#,
    }]);
    let pending_slots = Arc::new(tokio::sync::Semaphore::new(0));
    let make_candidate = |address| {
        grouped_candidate(&proxy_client(address), "http://race.invalid", 1)
            .with_race_width(Some(2))
            .with_retry_limit(Some(0))
    };
    let machine = RelayStateMachine::new(vec![
        make_candidate(failed_address),
        make_candidate(success_address)
            .with_attempt_gate(Arc::new(SemaphoreAttemptGate(pending_slots))),
        make_candidate(success_address),
    ])
    .unwrap();

    let response = tokio::time::timeout(TEST_TIMEOUT, machine.execute_with_report(request()))
        .await
        .expect("a server failure must refill before the blocked sibling completes")
        .unwrap();
    assert_eq!(response.report().successful_candidate_index(), Some(2));
    assert_eq!(response.attempts().get(), 2);
    assert_eq!(response.report().failures().len(), 1);
    assert_eq!(
        response.report().failures()[0].error(),
        UpstreamError::ServerError {
            status: UpstreamServerStatus::new(503).unwrap(),
        }
    );
    failed_server.join().unwrap();
    success_server.join().unwrap();
}

#[tokio::test]
async fn race_channel_failure_skips_unstarted_keys_and_then_falls_back() {
    let (address, server) = spawn_proxy(vec![ProxyResponse {
        status_line: "200 OK",
        body: br#"{"ok":"fallback"}"#,
    }]);
    let client = proxy_client(address);
    let slots = Arc::new(tokio::sync::Semaphore::new(0));
    let (unused_gate, unused_acquired, _) = attempt_gate(GateMode::Permit);
    let make_candidate = |channel| {
        grouped_candidate(&client, "http://race.invalid", channel)
            .with_race_width(Some(2))
            .with_retry_limit(Some(0))
    };
    let machine = RelayStateMachine::new(vec![
        candidate(&client, "http://unsupported.invalid", &["another-model"])
            .with_channel_group(ChannelId::new(1).unwrap())
            .with_race_width(Some(2)),
        make_candidate(1).with_attempt_gate(Arc::new(ReleasedLimitedAttemptGate(slots.clone()))),
        make_candidate(1).with_attempt_gate(unused_gate),
        make_candidate(2),
    ])
    .unwrap();
    // A pending sibling must finish before the next channel may start.
    let execution = machine.execute_with_report(request());
    tokio::pin!(execution);
    assert!(
        tokio::time::timeout(Duration::from_millis(30), &mut execution)
            .await
            .is_err()
    );
    slots.add_permits(1);
    let response = tokio::time::timeout(TEST_TIMEOUT, execution)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(response.report().successful_candidate_index(), Some(3));
    assert_eq!(unused_acquired.load(Ordering::Acquire), 0);
    server.join().unwrap();
}

#[tokio::test]
async fn invalid_success_body_retries_before_falling_back() {
    let valid = br#"{"id":"chatcmpl-ready","object":"chat.completion","created":1,"model":"test-model","choices":[{"index":0,"message":{"role":"assistant","content":"ok"},"finish_reason":"stop"}]}"#;
    let (address, server) = spawn_proxy(vec![
        ProxyResponse {
            status_line: "200 OK",
            body: b"{}",
        },
        ProxyResponse {
            status_line: "200 OK",
            body: b"{}",
        },
        ProxyResponse {
            status_line: "200 OK",
            body: valid,
        },
    ]);
    let client = proxy_client(address);
    let machine = RelayStateMachine::new(vec![
        grouped_candidate(&client, "http://invalid.invalid", 1)
            .with_response_validation(Protocol::OpenAiChat)
            .with_retry_limit(Some(1))
            .with_retry_delay_ms(Some(0)),
        grouped_candidate(&client, "http://fallback.invalid", 2)
            .with_response_validation(Protocol::OpenAiChat),
    ])
    .unwrap();
    let response = machine.execute_with_report(request()).await.unwrap();
    assert_eq!(response.attempts().get(), 3);
    assert_eq!(response.report().successful_candidate_index(), Some(1));
    assert_eq!(response.report().failures().len(), 2);
    assert_eq!(
        response
            .into_response()
            .into_body()
            .into_bytes()
            .await
            .unwrap(),
        Bytes::from_static(valid)
    );
    server.join().unwrap();
}

#[test]
fn rejects_empty_and_oversized_candidate_lists() {
    assert_eq!(
        RelayStateMachine::new(Vec::new()).unwrap_err(),
        RelayBuildError::NoCandidates
    );

    let client = direct_client();
    let candidates = (0..=RelayStateMachine::MAX_CANDIDATES)
        .map(|_| candidate(&client, "https://candidate.invalid", &[TEST_MODEL]))
        .collect();
    assert_eq!(
        RelayStateMachine::new(candidates).unwrap_err(),
        RelayBuildError::TooManyCandidates
    );

    let candidates = vec![
        grouped_candidate(&client, "https://first.invalid", 1),
        grouped_candidate(&client, "https://second.invalid", 2),
        grouped_candidate(&client, "https://third.invalid", 1),
    ];
    assert_eq!(
        RelayStateMachine::new(candidates).unwrap_err(),
        RelayBuildError::NonContiguousChannelGroup
    );
}

#[test]
fn rejects_invalid_model_before_execution() {
    assert_eq!(
        RelayRequest::new(" model", Operation::Chat, Method::POST, None).unwrap_err(),
        RelayError::InvalidModel
    );
}

#[tokio::test]
async fn unsupported_candidate_is_skipped_before_sending() {
    let (address, server) = spawn_proxy(vec![ProxyResponse {
        status_line: "200 OK",
        body: br#"{"ok":"second"}"#,
    }]);
    let client = proxy_client(address);
    let machine = RelayStateMachine::new(vec![
        candidate(&client, "http://first.invalid", &["other-model"]),
        candidate(&client, "http://second.invalid", &[TEST_MODEL]),
    ])
    .unwrap();

    let response = machine.execute(request()).await.unwrap();
    assert_eq!(response.attempts().get(), 2);
    assert_eq!(
        response
            .into_response()
            .into_body()
            .into_bytes()
            .await
            .unwrap(),
        Bytes::from_static(br#"{"ok":"second"}"#)
    );
    server.join().unwrap();
}

#[tokio::test]
async fn limited_candidate_gate_skips_to_the_next_candidate_before_network_io() {
    let (address, server) = spawn_proxy(vec![ProxyResponse {
        status_line: "200 OK",
        body: br#"{"ok":"fallback"}"#,
    }]);
    let client = proxy_client(address);
    let (gate, acquired, released) = attempt_gate(GateMode::Limited);
    let machine = RelayStateMachine::new(vec![
        candidate(&client, "http://limited.invalid", &[TEST_MODEL]).with_attempt_gate(gate),
        candidate(&client, "http://fallback.invalid", &[TEST_MODEL]),
    ])
    .unwrap();

    let response = machine.execute_with_report(request()).await.unwrap();
    assert_eq!(response.report().successful_candidate_index(), Some(1));
    assert_eq!(acquired.load(Ordering::Acquire), 1);
    assert_eq!(released.load(Ordering::Acquire), 0);
    server.join().unwrap();
}

#[tokio::test]
async fn gate_failures_keep_limited_and_internal_results_distinct() {
    let client = direct_client();
    let (limited, _, _) = attempt_gate(GateMode::Limited);
    let limited_machine = RelayStateMachine::new(vec![
        candidate(&client, "https://limited.invalid", &[TEST_MODEL]).with_attempt_gate(limited),
    ])
    .unwrap();
    assert_eq!(
        limited_machine.execute(request()).await.unwrap_err(),
        RelayError::ConcurrencyUnavailable
    );

    let (internal, _, _) = attempt_gate(GateMode::Internal);
    let internal_machine = RelayStateMachine::new(vec![
        candidate(&client, "https://internal.invalid", &[TEST_MODEL]).with_attempt_gate(internal),
    ])
    .unwrap();
    assert_eq!(
        internal_machine.execute(request()).await.unwrap_err(),
        RelayError::AttemptGateFailed
    );
}

#[tokio::test]
async fn attempt_permit_is_released_on_retry_and_returned_on_success() {
    let (address, server) = spawn_proxy(vec![
        ProxyResponse {
            status_line: "503 Service Unavailable",
            body: b"{}",
        },
        ProxyResponse {
            status_line: "200 OK",
            body: br#"{"ok":true}"#,
        },
    ]);
    let client = proxy_client(address);
    let (failed_gate, _, failed_released) = attempt_gate(GateMode::Permit);
    let (success_gate, _, success_released) = attempt_gate(GateMode::Permit);
    let machine = RelayStateMachine::new(vec![
        candidate(&client, "http://failed.invalid", &[TEST_MODEL]).with_attempt_gate(failed_gate),
        candidate(&client, "http://success.invalid", &[TEST_MODEL]).with_attempt_gate(success_gate),
    ])
    .unwrap();

    let response = machine.execute_with_report(request()).await.unwrap();
    assert_eq!(failed_released.load(Ordering::Acquire), 1);
    assert_eq!(success_released.load(Ordering::Acquire), 0);
    let (_, _, permit) = response.into_parts_with_permit();
    permit.expect("成功候选必须返回许可").release().await;
    assert_eq!(success_released.load(Ordering::Acquire), 1);
    server.join().unwrap();
}

#[tokio::test]
async fn candidate_request_controls_model_filter_url_and_body_together() {
    let (address, captured, server) = spawn_capturing_proxy(ProxyResponse {
        status_line: "200 OK",
        body: br#"{"ok":true}"#,
    });
    let client = proxy_client(address);
    let mapped_body = Bytes::from_static(br#"{"model":"mapped-model","temperature":0.25}"#);
    let mapped_request =
        RelayCandidateRequest::new("mapped-model", Some(mapped_body.clone())).unwrap();
    let mapped_candidate =
        candidate(&client, "http://mapped.invalid", &["mapped-model"]).with_request(mapped_request);
    let machine = RelayStateMachine::new(vec![mapped_candidate]).unwrap();

    machine.execute(request()).await.unwrap();

    let request = captured.recv_timeout(TEST_TIMEOUT).unwrap();
    assert!(request.ends_with(mapped_body.as_ref()));
    assert!(!request.ends_with(TEST_REQUEST_BODY));
    server.join().unwrap();
}

#[tokio::test]
async fn applied_client_simulation_adds_identity_headers_and_report_metadata() {
    let (address, captured, server) = spawn_capturing_proxy(ProxyResponse {
        status_line: "200 OK",
        body: br#"{"ok":true}"#,
    });
    let client = proxy_client(address);
    let candidate = RelayCandidate::new(
        Arc::new(AnthropicAdaptor::with_supported_models([TEST_MODEL])),
        RelayContext::new(client)
            .with_base_url("http://anthropic.invalid")
            .unwrap(),
        Credential::oauth("oauth-secret").unwrap(),
    )
    .with_client_simulation(Arc::new(BuiltInClientSimulation::new(
        ClientSimulationProfile::AnthropicCliHeadersV1,
    )));
    let machine = RelayStateMachine::new(vec![candidate]).unwrap();

    let response = machine.execute_with_report(request()).await.unwrap();
    let simulation = response
        .report()
        .successful_client_simulation()
        .expect("成功 Attempt 必须保留仿真元数据");
    assert_eq!(
        simulation.profile(),
        ClientSimulationProfile::AnthropicCliHeadersV1
    );
    assert_eq!(simulation.result(), ClientSimulationResult::Applied);
    let (_, report) = response.into_parts();
    assert_eq!(
        report.successful_client_simulation().unwrap().result(),
        ClientSimulationResult::Applied
    );

    let upstream_request = captured.recv_timeout(TEST_TIMEOUT).unwrap();
    let headers = String::from_utf8_lossy(&upstream_request);
    assert!(headers.contains("user-agent: claude-cli/2.1.114 (external, sdk-cli)"));
    assert!(headers.contains("x-app: cli"));
    assert!(headers.contains("authorization: Bearer oauth-secret"));
    server.join().unwrap();
}

#[tokio::test]
async fn failed_client_simulation_is_protocol_error_without_fallback() {
    let client = direct_client();
    let simulated_candidate = candidate(&client, "https://first.invalid", &[TEST_MODEL])
        .with_client_simulation(Arc::new(BuiltInClientSimulation::new(
            ClientSimulationProfile::AnthropicCliHeadersV1,
        )));
    let machine = RelayStateMachine::new(vec![
        simulated_candidate,
        candidate(&client, "https://fallback.invalid", &["other-model"]),
    ])
    .unwrap();

    let error = machine.execute_with_report(request()).await.unwrap_err();
    assert_eq!(
        error.error(),
        RelayError::Upstream(UpstreamError::ProtocolError)
    );
    assert!(error.report().request_aborted());
    assert_eq!(error.report().failures().len(), 1);
    let simulation = error.report().failures()[0]
        .client_simulation()
        .expect("失败 Attempt 必须保留仿真元数据");
    assert_eq!(
        simulation.profile(),
        ClientSimulationProfile::AnthropicCliHeadersV1
    );
    assert_eq!(simulation.result(), ClientSimulationResult::Failed);
}

#[tokio::test]
async fn race_preserves_fail_closed_client_simulation_for_mixed_widths() {
    let client = direct_client();
    for race_width in [1, 2] {
        let (unused_gate, unused_acquired, _) = attempt_gate(GateMode::Limited);
        let simulated_candidate = grouped_candidate(&client, "https://first.invalid", 1)
            .with_race_width(Some(race_width))
            .with_client_simulation(Arc::new(BuiltInClientSimulation::new(
                ClientSimulationProfile::AnthropicCliHeadersV1,
            )));
        let machine = RelayStateMachine::new(vec![
            simulated_candidate,
            grouped_candidate(&client, "https://fallback.invalid", 2)
                .with_race_width(Some(2))
                .with_attempt_gate(unused_gate),
        ])
        .unwrap();

        let error = machine.execute_with_report(request()).await.unwrap_err();
        assert_eq!(
            error.error(),
            RelayError::Upstream(UpstreamError::ProtocolError)
        );
        assert!(error.report().request_aborted());
        assert_eq!(error.report().failures().len(), 1);
        assert_eq!(
            error.report().failures()[0]
                .client_simulation()
                .unwrap()
                .result(),
            ClientSimulationResult::Failed,
        );
        assert_eq!(unused_acquired.load(Ordering::Acquire), 0);
    }
}

#[tokio::test]
async fn race_policy_error_aborts_before_fallback_candidate() {
    let client = direct_client();
    let fallback_slots = Arc::new(tokio::sync::Semaphore::new(0));
    let first = grouped_candidate(&client, "http://127.0.0.1", 1).with_race_width(Some(2));
    let second = grouped_candidate(&client, "http://fallback.invalid", 1)
        .with_race_width(Some(2))
        .with_attempt_gate(Arc::new(SemaphoreAttemptGate(fallback_slots)));
    let machine = RelayStateMachine::new(vec![first, second]).unwrap();

    let error = tokio::time::timeout(TEST_TIMEOUT, machine.execute_with_report(request()))
        .await
        .expect("policy failure must cancel the blocked race sibling")
        .unwrap_err();
    let policy_error = UpstreamError::network(af_domain::NetworkFailureKind::Policy);
    assert_eq!(error.error(), RelayError::Upstream(policy_error));
    assert!(
        error
            .report()
            .failures()
            .iter()
            .any(|failure| failure.error() == policy_error)
    );
}

#[tokio::test]
async fn retries_rate_limit_on_the_next_candidate() {
    let (address, server) = spawn_proxy(vec![
        ProxyResponse {
            status_line: "429 Too Many Requests",
            body: br#"{"error":{"code":"rate_limit_exceeded"}}"#,
        },
        ProxyResponse {
            status_line: "200 OK",
            body: br#"{"ok":"fallback"}"#,
        },
    ]);
    let client = proxy_client(address);
    let machine = RelayStateMachine::new(vec![
        grouped_candidate(&client, "http://first.invalid", 1),
        grouped_candidate(&client, "http://second.invalid", 1),
    ])
    .unwrap();

    let response = machine.execute_with_report(request()).await.unwrap();
    assert_eq!(response.attempts().get(), 2);
    assert_eq!(response.state(), RelayState::Completed);
    assert_eq!(response.report().successful_candidate_index(), Some(1));
    assert_eq!(response.report().failures().len(), 1);
    assert_eq!(response.report().failures()[0].candidate_index(), 0);
    assert_eq!(
        response.report().failures()[0].error(),
        UpstreamError::rate_limited(af_domain::RateLimitScope::Window)
    );
    assert_eq!(
        response
            .into_response()
            .into_body()
            .into_bytes()
            .await
            .unwrap(),
        Bytes::from_static(br#"{"ok":"fallback"}"#)
    );
    server.join().unwrap();
}

#[tokio::test]
async fn server_failure_tries_remaining_credentials_in_the_same_channel() {
    let (address, server) = spawn_proxy(vec![
        ProxyResponse {
            status_line: "503 Service Unavailable",
            body: b"{}",
        },
        ProxyResponse {
            status_line: "200 OK",
            body: br#"{"ok":"next-key"}"#,
        },
    ]);
    let client = proxy_client(address);
    let machine = RelayStateMachine::new(vec![
        grouped_candidate(&client, "http://first-key.invalid", 1),
        grouped_candidate(&client, "http://second-key.invalid", 1),
        grouped_candidate(&client, "http://next-channel.invalid", 2),
    ])
    .unwrap();

    let response = machine.execute_with_report(request()).await.unwrap();
    assert_eq!(response.attempts().get(), 2);
    assert_eq!(response.report().successful_candidate_index(), Some(1));
    assert_eq!(response.report().failures().len(), 1);
    assert_eq!(response.report().failures()[0].candidate_index(), 0);
    assert_eq!(
        response.report().failures()[0].error(),
        UpstreamError::ServerError {
            status: UpstreamServerStatus::new(503).unwrap(),
        }
    );
    assert_eq!(
        response
            .into_response()
            .into_body()
            .into_bytes()
            .await
            .unwrap(),
        Bytes::from_static(br#"{"ok":"next-key"}"#)
    );
    server.join().unwrap();
}

#[tokio::test]
async fn client_access_denied_stops_before_the_next_candidate() {
    let (address, server) = spawn_proxy(vec![ProxyResponse {
        status_line: "403 Forbidden",
        body: br#"{"error":{"code":"client_not_allowed","type":"permission_error"}}"#,
    }]);
    let client = proxy_client(address);
    let machine = RelayStateMachine::new(vec![
        candidate(&client, "http://first.invalid", &[TEST_MODEL]),
        candidate(&client, "http://second.invalid", &[TEST_MODEL]),
    ])
    .unwrap();

    assert_eq!(
        machine.execute(request()).await.unwrap_err(),
        RelayError::Upstream(UpstreamError::ClientNotAllowed)
    );
    server.join().unwrap();
}

#[tokio::test]
async fn does_not_retry_client_bad_request() {
    let (address, server) = spawn_proxy(vec![ProxyResponse {
        status_line: "400 Bad Request",
        body: b"{}",
    }]);
    let client = proxy_client(address);
    let machine = RelayStateMachine::new(vec![
        candidate(&client, "http://first.invalid", &[TEST_MODEL]),
        candidate(&client, "http://second.invalid", &[TEST_MODEL]),
    ])
    .unwrap();

    assert_eq!(
        machine.execute(request()).await.unwrap_err(),
        RelayError::Upstream(UpstreamError::BadRequest)
    );
    server.join().unwrap();
}

#[tokio::test]
async fn race_bad_request_aborts_pending_sibling_without_fallback() {
    let (address, server) = spawn_proxy(vec![ProxyResponse {
        status_line: "400 Bad Request",
        body: b"{}",
    }]);
    let client = proxy_client(address);
    let pending_slots = Arc::new(tokio::sync::Semaphore::new(0));
    let (unused_gate, unused_acquired, _) = attempt_gate(GateMode::Limited);
    let machine = RelayStateMachine::new(vec![
        grouped_candidate(&client, "http://first.invalid", 1).with_race_width(Some(2)),
        grouped_candidate(&client, "http://second.invalid", 1)
            .with_race_width(Some(2))
            .with_attempt_gate(Arc::new(SemaphoreAttemptGate(pending_slots))),
        grouped_candidate(&client, "http://fallback.invalid", 2)
            .with_race_width(Some(2))
            .with_attempt_gate(unused_gate),
    ])
    .unwrap();

    // The sibling cannot send or complete before the 400. A terminal error
    // must cancel that pending task instead of waiting for it or using fallback.
    let error = tokio::time::timeout(TEST_TIMEOUT, machine.execute_with_report(request()))
        .await
        .expect("a BadRequest must abort the pending race sibling")
        .unwrap_err();
    assert_eq!(
        error.error(),
        RelayError::Upstream(UpstreamError::BadRequest)
    );
    assert!(
        error
            .report()
            .failures()
            .iter()
            .any(|failure| failure.error() == UpstreamError::BadRequest)
    );
    assert_eq!(unused_acquired.load(Ordering::Acquire), 0);
    server.join().unwrap();
}

#[tokio::test]
async fn mixed_race_widths_do_not_fallback_after_serial_bad_request() {
    let (address, server) = spawn_proxy(vec![ProxyResponse {
        status_line: "400 Bad Request",
        body: b"{}",
    }]);
    let client = proxy_client(address);
    let (unused_gate, unused_acquired, _) = attempt_gate(GateMode::Limited);
    let machine = RelayStateMachine::new(vec![
        grouped_candidate(&client, "http://serial.invalid", 1).with_race_width(Some(1)),
        grouped_candidate(&client, "http://race.invalid", 2)
            .with_race_width(Some(2))
            .with_attempt_gate(unused_gate),
    ])
    .unwrap();

    let error = tokio::time::timeout(TEST_TIMEOUT, machine.execute_with_report(request()))
        .await
        .unwrap()
        .unwrap_err();
    assert_eq!(
        error.error(),
        RelayError::Upstream(UpstreamError::BadRequest)
    );
    assert_eq!(unused_acquired.load(Ordering::Acquire), 0);
    server.join().unwrap();
}

#[tokio::test]
async fn credential_url_and_finalization_failures_fall_through_to_next_candidate() {
    let (address, server) = spawn_proxy(vec![ProxyResponse {
        status_line: "200 OK",
        body: br#"{"ok":true}"#,
    }]);
    let client = proxy_client(address);
    let rejecting_credential = RelayCandidate::new(
        Arc::new(RejectingAdaptor {
            stage: RejectionStage::Credential,
        }),
        RelayContext::new(client.clone())
            .with_base_url("http://credential.invalid")
            .unwrap(),
        Credential::api_key("credential-secret").unwrap(),
    );
    let rejecting_url = RelayCandidate::new(
        Arc::new(RejectingAdaptor {
            stage: RejectionStage::Url,
        }),
        RelayContext::new(client.clone())
            .with_base_url("http://url.invalid")
            .unwrap(),
        Credential::api_key("credential-secret").unwrap(),
    );
    let rejecting_finalization = RelayCandidate::new(
        Arc::new(RejectingAdaptor {
            stage: RejectionStage::Finalize,
        }),
        RelayContext::new(client.clone())
            .with_base_url("http://finalization.invalid")
            .unwrap(),
        Credential::api_key("credential-secret").unwrap(),
    );
    let machine = RelayStateMachine::new(vec![
        rejecting_credential,
        rejecting_url,
        rejecting_finalization,
        candidate(&client, "http://fallback.invalid", &[TEST_MODEL]),
    ])
    .unwrap();

    let response = machine.execute(request()).await.unwrap();
    assert_eq!(response.attempts().get(), 4);
    server.join().unwrap();
}

#[tokio::test]
async fn stream_success_preserves_streaming_state_and_body() {
    let (address, server) = spawn_proxy(vec![ProxyResponse {
        status_line: "200 OK",
        body: b"stream-body",
    }]);
    let client = proxy_client(address);
    let machine = RelayStateMachine::new(vec![candidate(
        &client,
        "http://stream.invalid",
        &[TEST_MODEL],
    )])
    .unwrap();

    let response = machine
        .execute(request().with_response_mode(ResponseMode::Stream))
        .await
        .unwrap();
    assert_eq!(response.state(), RelayState::Streaming);
    let body = response.into_response().into_body();
    assert!(body.is_streaming());
    assert_eq!(
        body.into_bytes().await.unwrap(),
        Bytes::from_static(b"stream-body")
    );
    server.join().unwrap();
}

#[test]
fn debug_output_redacts_model_credential_url_and_body() {
    let client = direct_client();
    let candidate = candidate(
        &client,
        "https://candidate-secret.invalid",
        &["model-secret"],
    )
    .with_request(
        RelayCandidateRequest::new(
            "mapped-model-secret",
            Some(Bytes::from_static(b"mapped-body-secret")),
        )
        .unwrap(),
    );
    let candidate_debug = format!("{candidate:?}");
    let request = RelayRequest::new(
        "model-secret",
        Operation::Chat,
        Method::POST,
        Some(Bytes::from_static(b"body-secret")),
    )
    .unwrap();
    let machine = RelayStateMachine::new(vec![candidate]).unwrap();
    let rendered = format!("{machine:?}\n{request:?}\n{candidate_debug}");
    for secret in [
        "model-secret",
        "credential-secret",
        "candidate-secret",
        "body-secret",
        "mapped-model-secret",
        "mapped-body-secret",
    ] {
        assert!(!rendered.contains(secret), "Debug 泄露了 {secret}");
    }
}
