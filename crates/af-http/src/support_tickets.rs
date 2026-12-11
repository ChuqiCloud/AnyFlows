use std::sync::Arc;

use af_admin::{
    SessionAuthentication, SessionAuthenticator, SessionRole,
    support_tickets::{
        SupportTicketRepository, TicketCreate, TicketDetail, TicketError, TicketKind,
        TicketMessage, TicketPage, TicketStatus, TicketSummary, TicketTarget,
    },
};
use af_domain::UserId;
use axum::{
    Json, Router,
    extract::{
        DefaultBodyLimit, Extension, Path, Query, State,
        rejection::{JsonRejection, QueryRejection},
    },
    middleware,
    response::Response,
    routing::{get, post, put},
};
use http::StatusCode;
use serde::{Deserialize, Serialize};
use utoipa::{OpenApi, ToSchema};

use crate::{
    management_auth::{ManagementAuthenticationState, authenticate_management_session},
    management_error::ManagementError,
    management_session::no_store_json,
};

#[derive(Clone)]
struct TicketState {
    repository: SupportTicketRepository,
    staff: bool,
}

pub fn build_support_ticket_router(
    repository: SupportTicketRepository,
    authenticator: Arc<dyn SessionAuthenticator>,
) -> Router {
    let routes = |prefix: &str| {
        Router::new()
            .route(prefix, get(list))
            .route(&format!("{prefix}/{{id}}"), get(detail))
            .route(&format!("{prefix}/{{id}}/replies"), post(reply))
            .route(&format!("{prefix}/{{id}}/status"), put(set_status))
    };
    routes("/api/account/support-tickets")
        .route("/api/account/support-tickets", post(create))
        .with_state(TicketState {
            repository: repository.clone(),
            staff: false,
        })
        .merge(
            routes("/api/admin/support-tickets").with_state(TicketState {
                repository,
                staff: true,
            }),
        )
        .layer(DefaultBodyLimit::max(64 * 1024))
        .layer(middleware::from_fn_with_state(
            ManagementAuthenticationState::new(authenticator),
            authenticate_management_session,
        ))
}

impl TicketState {
    fn owner(&self, auth: SessionAuthentication) -> Result<Option<UserId>, ManagementError> {
        if self.staff {
            if auth.principal().role() != SessionRole::Admin {
                return Err(ManagementError::Forbidden);
            }
            Ok(None)
        } else {
            Ok(Some(auth.principal().user_id()))
        }
    }
}

#[derive(Clone, Copy, Deserialize, Serialize, ToSchema)]
#[serde(rename_all = "snake_case")]
#[schema(as = SupportTicketKind)]
enum Kind {
    Support,
    Report,
}

#[derive(Clone, Copy, Deserialize, Serialize, ToSchema)]
#[serde(rename_all = "snake_case")]
#[schema(as = SupportTicketStatus)]
enum Status {
    Open,
    Closed,
}

impl From<Status> for TicketStatus {
    fn from(value: Status) -> Self {
        match value {
            Status::Open => Self::Open,
            Status::Closed => Self::Closed,
        }
    }
}

#[derive(Deserialize, ToSchema)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
#[schema(as = SupportTicketTargetRequest)]
enum TargetRequest {
    MerchantService {
        pool_id: i64,
        service_id: i64,
        model: Option<String>,
    },
    Model {
        model: String,
    },
}

#[derive(Serialize, ToSchema)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[schema(as = SupportTicketTargetResponse)]
enum TargetResponse {
    MerchantService {
        pool_id: i64,
        service_id: i64,
        model: Option<String>,
        label: String,
    },
    Model {
        model: String,
        label: String,
    },
}

#[derive(Deserialize, ToSchema)]
#[serde(deny_unknown_fields)]
#[schema(as = SupportTicketCreateRequest)]
struct CreateRequest {
    kind: Kind,
    subject: String,
    message: String,
    target: Option<TargetRequest>,
}

#[derive(Deserialize, ToSchema)]
#[serde(deny_unknown_fields)]
#[schema(as = SupportTicketReplyRequest)]
struct ReplyRequest {
    message: String,
}

#[derive(Deserialize, ToSchema)]
#[serde(deny_unknown_fields)]
#[schema(as = SupportTicketStatusRequest)]
struct StatusRequest {
    status: Status,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ListQuery {
    status: Option<Status>,
    before_id: Option<i64>,
    limit: Option<u64>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct DetailQuery {
    after_id: Option<i64>,
    limit: Option<u64>,
}

#[derive(Serialize, ToSchema)]
#[schema(as = SupportTicketResponse)]
struct TicketResponse {
    id: i64,
    user_id: i64,
    kind: Kind,
    status: Status,
    subject: String,
    target: Option<TargetResponse>,
    created_at: i64,
    updated_at: i64,
}

impl From<TicketSummary> for TicketResponse {
    fn from(ticket: TicketSummary) -> Self {
        Self {
            id: ticket.id,
            user_id: ticket.owner_id,
            kind: match ticket.kind {
                TicketKind::Support => Kind::Support,
                TicketKind::Report => Kind::Report,
            },
            status: match ticket.status {
                TicketStatus::Open => Status::Open,
                TicketStatus::Closed => Status::Closed,
            },
            subject: ticket.title,
            target: ticket.target.map(|snapshot| match snapshot.target {
                TicketTarget::MerchantService {
                    pool_id,
                    service_id,
                    model,
                } => TargetResponse::MerchantService {
                    pool_id,
                    service_id,
                    model,
                    label: snapshot.label,
                },
                TicketTarget::PlatformModel { model } => TargetResponse::Model {
                    model,
                    label: snapshot.label,
                },
            }),
            created_at: ticket.created_at,
            updated_at: ticket.updated_at,
        }
    }
}

#[derive(Serialize, ToSchema)]
#[serde(rename_all = "snake_case")]
#[schema(as = SupportTicketAuthorRole)]
enum AuthorRole {
    User,
    Admin,
}

#[derive(Serialize, ToSchema)]
#[schema(as = SupportTicketMessageResponse)]
struct MessageResponse {
    id: i64,
    author_role: AuthorRole,
    message: String,
    created_at: i64,
}

impl From<TicketMessage> for MessageResponse {
    fn from(message: TicketMessage) -> Self {
        Self {
            id: message.id,
            author_role: if message.staff {
                AuthorRole::Admin
            } else {
                AuthorRole::User
            },
            message: message.body,
            created_at: message.created_at,
        }
    }
}

#[derive(Serialize, ToSchema)]
#[schema(as = SupportTicketListResponse)]
struct ListResponse {
    items: Vec<TicketResponse>,
    next_before_id: Option<i64>,
}

impl From<TicketPage> for ListResponse {
    fn from(page: TicketPage) -> Self {
        Self {
            items: page.items.into_iter().map(Into::into).collect(),
            next_before_id: page.next_before_id,
        }
    }
}

#[derive(Serialize, ToSchema)]
#[schema(as = SupportTicketDetailResponse)]
struct DetailResponse {
    ticket: TicketResponse,
    messages: Vec<MessageResponse>,
    next_after_id: Option<i64>,
}

impl From<TicketDetail> for DetailResponse {
    fn from(detail: TicketDetail) -> Self {
        Self {
            ticket: detail.ticket.into(),
            messages: detail.messages.into_iter().map(Into::into).collect(),
            next_after_id: detail.next_after_id,
        }
    }
}

#[derive(Serialize, ToSchema)]
#[schema(as = SupportTicketErrorBody)]
struct TicketErrorBody {
    code: &'static str,
}

fn error_response(error: TicketError) -> Response {
    let (status, code) = match error {
        TicketError::InvalidInput => (StatusCode::BAD_REQUEST, "invalid_request"),
        TicketError::InvalidTarget => (StatusCode::BAD_REQUEST, "invalid_ticket_target"),
        TicketError::NotFound => (StatusCode::NOT_FOUND, "ticket_not_found"),
        TicketError::Conflict => (StatusCode::CONFLICT, "ticket_conflict"),
        TicketError::Internal => (StatusCode::INTERNAL_SERVER_ERROR, "internal_error"),
    };
    let mut response = no_store_json(TicketErrorBody { code });
    *response.status_mut() = status;
    response
}

async fn create(
    State(state): State<TicketState>,
    Extension(auth): Extension<SessionAuthentication>,
    request: Result<Json<CreateRequest>, JsonRejection>,
) -> Result<Response, ManagementError> {
    let Json(request) = request.map_err(|_| ManagementError::InvalidRequest)?;
    let result = state
        .repository
        .create(
            auth.principal().user_id(),
            TicketCreate {
                kind: match request.kind {
                    Kind::Support => TicketKind::Support,
                    Kind::Report => TicketKind::Report,
                },
                title: request.subject,
                body: request.message,
                target: request.target.map(|target| match target {
                    TargetRequest::MerchantService {
                        pool_id,
                        service_id,
                        model,
                    } => TicketTarget::MerchantService {
                        pool_id,
                        service_id,
                        model,
                    },
                    TargetRequest::Model { model } => TicketTarget::PlatformModel { model },
                }),
            },
        )
        .await;
    Ok(match result {
        Ok(detail) => {
            let mut response = no_store_json(DetailResponse::from(detail));
            *response.status_mut() = StatusCode::CREATED;
            response
        }
        Err(error) => error_response(error),
    })
}

async fn list(
    State(state): State<TicketState>,
    Extension(auth): Extension<SessionAuthentication>,
    query: Result<Query<ListQuery>, QueryRejection>,
) -> Result<Response, ManagementError> {
    let owner = state.owner(auth)?;
    let Query(query) = query.map_err(|_| ManagementError::InvalidRequest)?;
    Ok(
        match state
            .repository
            .list(
                owner,
                query.status.map(Into::into),
                query.before_id,
                query.limit.unwrap_or(25),
            )
            .await
        {
            Ok(page) => no_store_json(ListResponse::from(page)),
            Err(error) => error_response(error),
        },
    )
}

async fn detail(
    State(state): State<TicketState>,
    Extension(auth): Extension<SessionAuthentication>,
    Path(id): Path<i64>,
    query: Result<Query<DetailQuery>, QueryRejection>,
) -> Result<Response, ManagementError> {
    let owner = state.owner(auth)?;
    let Query(query) = query.map_err(|_| ManagementError::InvalidRequest)?;
    Ok(
        match state
            .repository
            .detail(owner, id, query.after_id, query.limit.unwrap_or(50))
            .await
        {
            Ok(ticket) => no_store_json(DetailResponse::from(ticket)),
            Err(error) => error_response(error),
        },
    )
}

async fn reply(
    State(state): State<TicketState>,
    Extension(auth): Extension<SessionAuthentication>,
    Path(id): Path<i64>,
    request: Result<Json<ReplyRequest>, JsonRejection>,
) -> Result<Response, ManagementError> {
    state.owner(auth)?;
    let Json(request) = request.map_err(|_| ManagementError::InvalidRequest)?;
    Ok(
        match state
            .repository
            .reply(auth.principal().user_id(), state.staff, id, request.message)
            .await
        {
            Ok(message) => no_store_json(MessageResponse::from(message)),
            Err(error) => error_response(error),
        },
    )
}

async fn set_status(
    State(state): State<TicketState>,
    Extension(auth): Extension<SessionAuthentication>,
    Path(id): Path<i64>,
    request: Result<Json<StatusRequest>, JsonRejection>,
) -> Result<Response, ManagementError> {
    let owner = state.owner(auth)?;
    let Json(request) = request.map_err(|_| ManagementError::InvalidRequest)?;
    Ok(
        match state
            .repository
            .set_status(owner, id, request.status.into())
            .await
        {
            Ok(ticket) => no_store_json(TicketResponse::from(ticket)),
            Err(error) => error_response(error),
        },
    )
}

#[utoipa::path(
    get, path = "/api/account/support-tickets", operation_id = "listUserSupportTickets", summary = "列出我的工单", tag = "工单",
    params(("status" = Option<Status>, Query), ("before_id" = Option<i64>, Query), ("limit" = Option<u64>, Query)),
    responses(
        (status = 200, description = "操作成功", body = ListResponse),
        (status = 400, description = "请求或关联对象无效", body = TicketErrorBody),
        (status = 401, description = "会话无效", body = crate::management_error::ManagementErrorBody),
        (status = 500, description = "服务内部错误", body = TicketErrorBody)
    ),
    security(("bearerAuth" = []))
)]
#[allow(dead_code)]
fn list_contract() {}

#[utoipa::path(
    post, path = "/api/account/support-tickets", operation_id = "createUserSupportTicket", summary = "提交工单或举报", tag = "工单",
    request_body = CreateRequest,
    responses(
        (status = 201, description = "操作成功", body = DetailResponse),
        (status = 400, description = "请求或关联对象无效", body = TicketErrorBody),
        (status = 401, description = "会话无效", body = crate::management_error::ManagementErrorBody),
        (status = 500, description = "服务内部错误", body = TicketErrorBody)
    ),
    security(("bearerAuth" = []))
)]
#[allow(dead_code)]
fn create_contract() {}

#[utoipa::path(
    get, path = "/api/account/support-tickets/{id}", operation_id = "getUserSupportTicket", summary = "查看我的工单", tag = "工单",
    params(("id" = i64, Path), ("after_id" = Option<i64>, Query), ("limit" = Option<u64>, Query)),
    responses(
        (status = 200, description = "操作成功", body = DetailResponse),
        (status = 400, description = "请求或关联对象无效", body = TicketErrorBody),
        (status = 401, description = "会话无效", body = crate::management_error::ManagementErrorBody),
        (status = 404, description = "工单不存在", body = TicketErrorBody),
        (status = 500, description = "服务内部错误", body = TicketErrorBody)
    ),
    security(("bearerAuth" = []))
)]
#[allow(dead_code)]
fn detail_contract() {}

#[utoipa::path(
    post, path = "/api/account/support-tickets/{id}/replies", operation_id = "replyUserSupportTicket", summary = "回复我的工单", tag = "工单",
    request_body = ReplyRequest,
    params(("id" = i64, Path)),
    responses(
        (status = 200, description = "操作成功", body = MessageResponse),
        (status = 400, description = "请求或关联对象无效", body = TicketErrorBody),
        (status = 401, description = "会话无效", body = crate::management_error::ManagementErrorBody),
        (status = 404, description = "工单不存在", body = TicketErrorBody),
        (status = 409, description = "工单已关闭", body = TicketErrorBody),
        (status = 500, description = "服务内部错误", body = TicketErrorBody)
    ),
    security(("bearerAuth" = []))
)]
#[allow(dead_code)]
fn reply_contract() {}

#[utoipa::path(
    put, path = "/api/account/support-tickets/{id}/status", operation_id = "setUserSupportTicketStatus", summary = "关闭或重新打开我的工单", tag = "工单",
    request_body = StatusRequest,
    params(("id" = i64, Path)),
    responses(
        (status = 200, description = "操作成功", body = TicketResponse),
        (status = 400, description = "请求或关联对象无效", body = TicketErrorBody),
        (status = 401, description = "会话无效", body = crate::management_error::ManagementErrorBody),
        (status = 404, description = "工单不存在", body = TicketErrorBody),
        (status = 500, description = "服务内部错误", body = TicketErrorBody)
    ),
    security(("bearerAuth" = []))
)]
#[allow(dead_code)]
fn set_status_contract() {}

#[utoipa::path(
    get, path = "/api/admin/support-tickets", operation_id = "listAdminSupportTickets", summary = "列出全站工单", tag = "工单",
    params(("status" = Option<Status>, Query), ("before_id" = Option<i64>, Query), ("limit" = Option<u64>, Query)),
    responses(
        (status = 200, description = "操作成功", body = ListResponse),
        (status = 400, description = "请求或关联对象无效", body = TicketErrorBody),
        (status = 401, description = "会话无效", body = crate::management_error::ManagementErrorBody),
        (status = 403, description = "权限不足", body = crate::management_error::ManagementErrorBody),
        (status = 500, description = "服务内部错误", body = TicketErrorBody)
    ),
    security(("bearerAuth" = []))
)]
#[allow(dead_code)]
fn list_admin_contract() {}

#[utoipa::path(
    get, path = "/api/admin/support-tickets/{id}", operation_id = "getAdminSupportTicket", summary = "查看待处理工单", tag = "工单",
    params(("id" = i64, Path), ("after_id" = Option<i64>, Query), ("limit" = Option<u64>, Query)),
    responses(
        (status = 200, description = "操作成功", body = DetailResponse),
        (status = 400, description = "请求或关联对象无效", body = TicketErrorBody),
        (status = 401, description = "会话无效", body = crate::management_error::ManagementErrorBody),
        (status = 403, description = "权限不足", body = crate::management_error::ManagementErrorBody),
        (status = 404, description = "工单不存在", body = TicketErrorBody),
        (status = 500, description = "服务内部错误", body = TicketErrorBody)
    ),
    security(("bearerAuth" = []))
)]
#[allow(dead_code)]
fn detail_admin_contract() {}

#[utoipa::path(
    post, path = "/api/admin/support-tickets/{id}/replies", operation_id = "replyAdminSupportTicket", summary = "以管理员身份回复工单", tag = "工单",
    request_body = ReplyRequest,
    params(("id" = i64, Path)),
    responses(
        (status = 200, description = "操作成功", body = MessageResponse),
        (status = 400, description = "请求或关联对象无效", body = TicketErrorBody),
        (status = 401, description = "会话无效", body = crate::management_error::ManagementErrorBody),
        (status = 403, description = "权限不足", body = crate::management_error::ManagementErrorBody),
        (status = 404, description = "工单不存在", body = TicketErrorBody),
        (status = 409, description = "工单已关闭", body = TicketErrorBody),
        (status = 500, description = "服务内部错误", body = TicketErrorBody)
    ),
    security(("bearerAuth" = []))
)]
#[allow(dead_code)]
fn reply_admin_contract() {}

#[utoipa::path(
    put, path = "/api/admin/support-tickets/{id}/status", operation_id = "setAdminSupportTicketStatus", summary = "关闭或重新打开工单", tag = "工单",
    request_body = StatusRequest,
    params(("id" = i64, Path)),
    responses(
        (status = 200, description = "操作成功", body = TicketResponse),
        (status = 400, description = "请求或关联对象无效", body = TicketErrorBody),
        (status = 401, description = "会话无效", body = crate::management_error::ManagementErrorBody),
        (status = 403, description = "权限不足", body = crate::management_error::ManagementErrorBody),
        (status = 404, description = "工单不存在", body = TicketErrorBody),
        (status = 500, description = "服务内部错误", body = TicketErrorBody)
    ),
    security(("bearerAuth" = []))
)]
#[allow(dead_code)]
fn set_status_admin_contract() {}

pub(crate) fn document() -> utoipa::openapi::OpenApi {
    #[derive(OpenApi)]
    #[openapi(
        paths(
            list_contract,
            create_contract,
            detail_contract,
            reply_contract,
            set_status_contract,
            list_admin_contract,
            detail_admin_contract,
            reply_admin_contract,
            set_status_admin_contract
        ),
        components(schemas(
            Kind,
            Status,
            TargetRequest,
            TargetResponse,
            CreateRequest,
            ReplyRequest,
            StatusRequest,
            TicketResponse,
            AuthorRole,
            MessageResponse,
            ListResponse,
            DetailResponse,
            TicketErrorBody
        ))
    )]
    struct Api;
    Api::openapi()
}
