# 创建管理员与绑定域名

## 在本机浏览器完成初始化

桌面安装直接打开 `http://127.0.0.1:8080`。服务器安装则在**自己的电脑**开一个终端，用实际 SSH 用户名和服务器地址替换 `user@server`。

```bash
ssh -N -L 18080:127.0.0.1:8080 user@server
```

保持这个窗口打开，浏览器访问 `http://127.0.0.1:18080`，进入控制台，设置首个管理员的账号和密码。这个账号用于管理站点，上游模型凭据稍后在渠道里填写。

## 让其他人通过 HTTPS 访问

将业务域名解析到运行 AnyFlows 的服务器，放行 80、443 端口。在同机运行反向代理，将 HTTPS 请求转给 `127.0.0.1:8080`。下面是 Caddy 配置，域名换成自己的。

```text
api.example.com {
    reverse_proxy 127.0.0.1:8080 {
        flush_interval -1
    }
}
```

安装 [Caddy](https://caddyserver.com/docs/install) 后，将这段站点配置加入 `/etc/caddy/Caddyfile`，保留现有站点配置，再执行：

```bash
sudo caddy validate --config /etc/caddy/Caddyfile &&
  sudo systemctl reload caddy
curl --fail https://api.example.com/readyz
```

在浏览器用业务域名登录，把同一 HTTPS 地址填入站点设置的公开地址。OAuth 和支付回调依赖这个地址。用 Nginx 时关闭上游响应缓冲，避免流式消息集中在最后显示。

文档域名只提供阅读。客户端的 Base URL、OAuth 回调和支付回调都使用运行 AnyFlows 的业务域名。

[下一步：添加第一个渠道](../admin/channel)
