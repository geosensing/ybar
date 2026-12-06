# Run ybar

ybar serves the React app and its API from one address. A single Node process stores accounts, jobs, reviews, and payment records in SQLite. Uploaded field media lives on the same persistent volume. Administrators record payments manually.

## Start a deployment

From the repository root, build the image and generate a signing key. Keep the key in the deployment's secret store across restarts. Changing it signs everyone out.

```sh
docker build -t ybar:local ybar-web
export JWT_SECRET="$(openssl rand -hex 32)"
docker volume create ybar-data
docker run -d --name ybar --restart unless-stopped \
  -p 127.0.0.1:3001:3001 -e JWT_SECRET \
  -v ybar-data:/var/lib/ybar ybar:local
curl --fail http://127.0.0.1:3001/api/health
```

The database initializes on startup. Use one app instance per volume. Back up SQLite and the upload directory together while the app is stopped. Before reusing an existing deployment, back it up, retire any seeded demo accounts, review administrator assignments, and rotate the signing key. This release migrates the web app's SQLite database. The historical MySQL dump belongs to the original Cordova app.

Create each account on the server. The command reads its password from standard input and refuses a duplicate email. For example, in Bash:

```bash
read -rsp 'New admin password: ' password && echo
printf '%s' "$password" | docker exec -i ybar node dist/db/create-user.js admin admin@example.org 'Field Supervisor'
unset password
```

Use `worker` as the first argument for a fieldworker. The public registration API also creates worker accounts. Existing user roles, passwords, and records persist across image upgrades.

## HTTPS and Android installation

Point a domain you control at the server and terminate HTTPS at a reverse proxy. For a Caddy instance running on that host, this Caddyfile serves both the site and API. Substitute your domain and allow inbound ports 80 and 443.

```caddyfile
field.example.org {
    reverse_proxy 127.0.0.1:3001
}
```

Keep port 3001 bound to loopback. Login throttling uses the connecting IP. Behind a reverse proxy, set `TRUST_PROXY` to its exact address or trusted subnet after confirming clients cannot connect directly or supply their own forwarded addresses.

1. Open the HTTPS address in Chrome on Android.
2. From Chrome's menu, choose **Add to home screen**, then **Install**. The wording varies by Chrome version.
3. Open **ybar** from the launcher and sign in. Use the navigation menu to browse jobs, accept a task, and submit its notes or media.

Fieldwork requires connectivity. Offline launch shows a reconnect page. Workers should wait for the submission confirmation before closing the app. Field records and photos are excluded from the offline cache.

## Delivery

GitHub Actions tests pull requests, branch pushes, and version tags. A successful `v*` tag publishes the tested Linux x86-64 container to `ghcr.io/geosensing/ybar:<tag>`. A server operator can deploy that image with the same volume and secret. Building the Dockerfile locally also supports ARM64 hosts.

[Development setup](LOCAL_DEVELOPMENT.md) · [Test coverage and release checks](TESTING.md)
