# Nexa

<p>
  <b>English</b> &middot;
  <a href="README.pl.md">Polski</a> &middot;
  <a href="README.de.md">Deutsch</a> &middot;
  <a href="README.es.md">Español</a> &middot;
  <a href="README.tr.md">Türkçe</a> &middot;
  <a href="README.vi.md">Tiếng Việt</a>
</p>

Nexa is a self-hosted AI agent platform for a company's AI teammates. Members build agents in the browser, give them instructions, models and tools, and use them in shared chat, through the HTTP API and in messaging channels. Administrators control who uses each agent, what it may spend and which actions need a person's approval.

## What Nexa is

Nexa is a deployment and fork of [AgenticOS](https://github.com/vstorm-co/agenticos), the open-source agent platform maintained by Vstorm. It follows upstream releases and is currently synced to AgenticOS 1.118.1. Nexa keeps the upstream architecture, adds a small set of its own features and ships its console in English and Vietnamese.

The AgenticOS name and logo belong to their owners and are not covered by the licence. Nexa is not an official AgenticOS release.

## Live deployment

| | |
|---|---|
| Console | [nexa.dxvn.tech](https://nexa.dxvn.tech) |
| API | [nexa-api.dxvn.tech](https://nexa-api.dxvn.tech) |

## Features

### From AgenticOS

- **Agents as versioned specs.** Configure instructions, models, capabilities and budgets in the console, publish a version and export it as YAML.
- **One agent, every surface.** Web chat, the HTTP API, a website widget and channels such as Slack, Telegram and Google Chat.
- **Knowledge and skills.** Searchable documents (RAG with pgvector), context files and reusable skills.
- **Tools.** MCP connections, a sandbox for code and files, a real browser, subagents and teams.
- **Governance.** Roles, groups and resource grants, budgets, approvals and an audit trail of every run.
- **Projects, workflows, virtual tables and published pages.**

The [AgenticOS documentation](https://vstorm-co.github.io/agenticos/) describes all of it. It is in English, Polish, German and Spanish.

### Nexa additions

- **Git for GitHub.** The `github_git` capability gives an agent `git_clone`, `git_fetch` and `git_push` in its sandbox, as the person it works for. An agent can be limited to the GitHub owners it may use, and the token is withheld from redirected remotes.
- **Nexa Standup.** A standup board replaces the 3D office. It shows what each run and its delegates are doing, step by step, and can read lines aloud with the browser's voices.
- **Desktop app.** The desktop app builds as `Nexa.app`, opens the standup board in a floating window and notifies you of your own approvals, also when the window is hidden in the tray.
- **Starter agent `@nexa`.** The starter agent takes its handle from the deployment's name.
- **Web chat approvals continue on the server.** After an approval decision, a web chat run continues even when the browser tab is closed.
- **Faster run listings.** Run listings skip parked history, and indexes cover retention foreign keys and budget sums.
- **English and Vietnamese.** The console offers English and Vietnamese.
- **In-app user guide.** A bilingual user guide is built into the console.

## User guide

Choose **User guide** in the account menu at the foot of the sidebar, or go to `/help` in the console. The guide is in English and Vietnamese and follows the console's language.

## Local development

You need Docker, `uv` and `bun`. From the repository root:

```bash
make install                                      # create backend/.env from backend/.env.example
make dev                                          # postgres, redis, api, worker, frontend
make platform-bootstrap BOOTSTRAP_API_KEY=sk-...  # an org, an owner, a model, an agent
```

Then open http://localhost:3000. `make help` lists the other targets. Before you change code, read [AGENTS.md](AGENTS.md). For a Docker-only installation, see the [AgenticOS installation guide](https://vstorm-co.github.io/agenticos/install/).

## Deploy and upstream sync

### Deploying

Nexa runs on Coolify with [docker-compose.coolify.yml](docker-compose.coolify.yml). The deployment builds from `main`. A merge does not deploy: an operator starts each deployment manually with **Redeploy** in Coolify.

### Syncing upstream

1. Make a branch from `main`.
2. Merge the upstream AgenticOS `main` into it with `git merge`.
3. Resolve each conflict hunk by hunk. In the frontend message catalogs, keep the keys from both sides.
4. If Alembic then has two heads, add a merge migration.
5. Merge the pull request as a real merge commit, not a squash: `gh pr merge --merge --admin`.

## Contributing

Feature pull requests target `main` and are squash-merged. A fix that is useful to every AgenticOS deployment should also go upstream to `vstorm-co/agenticos`. See [CONTRIBUTING.md](CONTRIBUTING.md) for the conventions.

## License

[Apache License 2.0](LICENSE), as for AgenticOS. See [NOTICE](NOTICE) and the [third-party notices](THIRD_PARTY_NOTICES.md) for attribution and bundled components.
