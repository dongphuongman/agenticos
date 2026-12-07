# The Coolify host: what the stack file cannot do

`docker-compose.coolify.yml` runs on a host shared with Coolify and other
applications. These settings live outside the repository: on the host, in
Coolify's proxy, and at Cloudflare. Do them in this order; each says how to
check it and how to undo it.

## 1. Keep sandbox sessions off the host

Workbench and desktop sessions run on Docker's default bridge to reach the
internet, and can otherwise reach the host's published ports, other
applications' containers and the metadata service.

```bash
scp scripts/deployment/coolify-sandbox-firewall.sh root@<host>:/root/
ssh root@<host>
./coolify-sandbox-firewall.sh check             # read it: containers listed lose the host too
./coolify-sandbox-firewall.sh apply --persist
./coolify-sandbox-firewall.sh verify            # internet open, metadata and host closed
```

Undo: `./coolify-sandbox-firewall.sh remove`.

## 2. Let Traefik trust Cloudflare, so limits count visitors

Coolify's Traefik trusts no forwarded headers, so it replaces `X-Forwarded-For`
with Cloudflare's edge address and every visitor behind one edge shares a
rate-limit bucket. In Coolify, Servers, the server, Proxy, add to the Traefik
`command:` list, then Save and Restart Proxy (every application on the host
drops its connections for a few seconds):

```yaml
- '--entrypoints.http.forwardedHeaders.trustedIPs=<ranges>'
- '--entrypoints.https.forwardedHeaders.trustedIPs=<ranges>'
```

`<ranges>` is the comma-separated list from https://www.cloudflare.com/ips-v4/
and https://www.cloudflare.com/ips-v6/. The stack already sets
`RATE_LIMIT_TRUSTED_PROXY_HOPS=2`. Undo: remove the two lines and restart.

## 3. HSTS and HTTPS only, at Cloudflare

Both domains are proxied by Cloudflare, which terminates TLS for visitors. In
the zone's SSL/TLS, Edge Certificates: turn on Always Use HTTPS, and enable
HSTS with a max-age of 6 months (start with a shorter one if unsure;
`includeSubDomains` only when every subdomain serves https). Check with
`curl -sI https://<site> | grep -i strict-transport`.

## 4. Keep other applications off the stack's network

A container of another application attached to this stack's Coolify network
reaches `db`, `redis`, `sandboxd` and the browsers' DevTools directly. List
who is on it:

```bash
docker network inspect <stack-uuid> -f '{{range .Containers}}{{.Name}} {{end}}'
```

An application this stack calls (the model gateway) should instead join a
network of its own that only `app` and `worker` share, or be reached through
its public address. In Coolify, turn off "Connect to Predefined Network" on the
other application, or remove the network from its compose file.

## 5. Coolify itself

Coolify's dashboard holds every secret of this stack, the vault key included.
Reach it only through its domain (no published 8000, 6001, 6002 on the public
interface), turn on two-factor sign-in for every Coolify user, and keep the
vault key's offline copy away from the database backups.
