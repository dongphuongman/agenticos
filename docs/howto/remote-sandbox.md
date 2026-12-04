# Run sandboxes on their own machine

Agents' commands run in containers that `sandboxd` starts. By default it runs on
the same host as the API, and each session may use up to 2 GB of memory while it
builds. A host that also runs the database, the API and other applications can
only hold a few sessions at once.

You can move that work to a machine of its own. The API and database stay where
they are, and the new machine only runs code. You can keep the local sandbox as
well: each agent chooses its connection.

## What you need

- A Linux machine with Docker and Docker Compose. For several projects building
  at once, 4 cores and 8 GB of memory is a reasonable start.
- A DNS name pointing at it, for example `sandbox.example.com`.
- Ports 80 and 443 open to the internet, so the certificate can be issued.
- The deployment's public API URL, reachable from that machine.

## Set up the machine

1. Copy `docker-compose.sandbox-host.yml`, `sandbox-host.env.example` and the
   `docker/browser-egress/` directory from the repository to the machine.
2. Create the workspace directory:

    ```bash
    sudo mkdir -p /var/lib/agenticos/sandbox-workspaces
    ```

3. Copy `sandbox-host.env.example` to `.env` and fill it in:
    - `SANDBOX_DOMAIN`: the machine's DNS name.
    - `API_URL`: the deployment's public API URL.
    - `SANDBOXD_TOKEN`: a new value from `openssl rand -hex 32`. Do not reuse
      the token of another sandbox.
    - `DOCKER_GID`: the output of `stat -c %g /var/run/docker.sock`.
    - `SANDBOX_MAX_SESSIONS`: about one session for each 2 GB of free memory.
4. Start it:

    ```bash
    docker compose -f docker-compose.sandbox-host.yml up -d
    ```

    The first start builds the runtimes, which can take several minutes.

`sandboxd` publishes no port of its own. Only Caddy listens, on 80 and 443, and
it obtains the certificate for `SANDBOX_DOMAIN`.

!!! warning
    The token runs commands on this machine. Keep it in the deployment's vault
    and in the machine's `.env` file, and nowhere else.

## Register the connection

1. In the console, open **Connections → Sandboxes** and add a connection.
2. Choose `docker`, enter `https://` followed by `SANDBOX_DOMAIN`, and store
   `SANDBOXD_TOKEN` as its credential.
3. The form checks the host before it saves. It reports an unreachable host, a
   refused token or a host that allows no runtime.

## Choose where each agent runs

The local sandbox and the new machine can run side by side:

- **One agent on the new machine:** in the agent's Sandbox capability, select the
  new connection under **Sandbox connection**, then publish.
- **Every agent without a choice:** make the new connection the organization's
  default. Agents that name a connection keep it.
- **Keep both:** leave the local connection as the default and move only the
  agents that build large projects.

A conversation's existing workspace stays on the host where it was opened. Start a
new conversation to use the other host. The old files remain where they were.

## Live project files

`docker-compose.sandbox-host.yml` enables live project files. The machine reaches
the deployment's API at `API_URL`, the same way any client does. A project chat on
this connection has its project at `$PROJECT_DIR`.

## See also

- [The sandbox](../sandbox.md) explains sessions, runtimes and isolation.
- [Configuration](../configuration.md#running-the-service-on-another-host) lists
  what a remote host needs.
- [Scaling](../scaling.md) covers the other services that can move.
