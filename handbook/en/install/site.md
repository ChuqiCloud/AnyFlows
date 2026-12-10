# Create the administrator and bind a domain

## Finish setup in your browser

A desktop install opens `http://127.0.0.1:8080` directly. For a server install, open a terminal on **your own computer** and replace `user@server` with the real SSH user and server address.

```bash
ssh -N -L 18080:127.0.0.1:8080 user@server
```

Keep that window open, visit `http://127.0.0.1:18080` and set the first administrator account and password in the console. This account manages the site; upstream model credentials are filled in later under channels.

## Let others reach it over HTTPS

Point your domain at the server running AnyFlows and open ports 80 and 443. Run a reverse proxy on the same machine and forward HTTPS requests to `127.0.0.1:8080`. Here is a Caddy configuration; use your own domain.

```text
api.example.com {
    reverse_proxy 127.0.0.1:8080 {
        flush_interval -1
    }
}
```

After installing [Caddy](https://caddyserver.com/docs/install), add this site block to `/etc/caddy/Caddyfile`, keep the existing ones, then run:

```bash
sudo caddy validate --config /etc/caddy/Caddyfile &&
  sudo systemctl reload caddy
curl --fail https://api.example.com/readyz
```

Sign in with the business domain in the browser and enter the same HTTPS address as the public address in site settings. OAuth and payment callbacks depend on it. With Nginx, disable upstream response buffering so streamed messages are not shown all at the end.

The documentation domain is read-only. A client's Base URL, OAuth callbacks and payment callbacks all use the business domain where AnyFlows runs.

[Next: add your first channel](../admin/channel)
