# Nexa – User Guide

## 1. Introduction and screen layout

Nexa is the organization's AI agent platform at https://nexa.dxvn.tech. Each agent is an assistant with its own instructions, model, tools and budget. You chat with agents, hand them work, approve important actions and let them run on a schedule.

**Signing in**

1. Open https://nexa.dxvn.tech in a browser (or the Nexa app on a Mac).
2. Sign in with the account the administrator invited to the organization.
3. After signing in you land on Chat. The left sidebar leads to every feature.

**The left sidebar** is grouped as follows:

| Group | Items | Used for |
| --- | --- | --- |
| Top | Organization switcher (e.g. OPC), **New chat**, search | Switching organization, starting a chat, quick search |
| Daily work | Overview, Chat, Inbox | Summary, conversations, items waiting for you |
| Projects | Your projects, All projects | Files, instructions and chats grouped by project |
| Build & manage | Agents, Workflows, Routines, Event sources, Datasets, Apps | Building and running agents, flows and schedules |
| Knowledge | Knowledge bases, Tables, Skills, Context, Documents | Documents, data tables and skills for agents |
| Monitoring | Activity, Standup, Background work | Runs and background work |
| Connections | Integrations, Channels, Remote agents, Vault, Sandboxes | MCP, Telegram/Slack, secret keys, machines for agents |
| Bottom | Notifications bell, version, your account | Notifications, personal settings, log out |

Tip: click the collapse icon next to the logo to hide the sidebar; type `/` in the chat box for quick commands.

![Main screen](/help/guide/02-chat-new.webp)

*Figure 1. Main screen: left sidebar, chat list and message box.*

## 2. Overview

Overview shows how many times your agents ran, the success rate, what is waiting for your review and what was spent in the period.

1. Click **Overview** in the sidebar.
2. Pick the scope with the tabs **Me**, **Organization** or **Deployment**.
3. Change the period with **Last 30 days** at the top right.
4. Read the **Your period** card: *Your runs*, *Finished* (completion rate and failed runs), *Needs your review* and *Spent*.
5. Work through **Finish setup** to complete the organization's setup: who can join, required two-step verification, monthly budget, branding.
6. Scroll down for **Briefing** (proactive suggestions from agents), **Discover Nexa** tips, **Continue where you left off**, **Projects** and **Your agents**.

**New chat** at the top right starts a conversation straight away.

![Overview](/help/guide/01-overview.webp)

*Figure 2. Overview: Your period, Finish setup and Briefing.*

## 3. Chatting with an agent

Chat is where you give an agent work in plain words. Agents can research, write, analyse files, run code in a sandbox and delegate to other agents.

### Start a conversation

1. Click **New chat** in the sidebar.
2. Pick the agent with the agent button under the message box (the default is **Nexa**, the organization's general assistant).
3. Pick a model with the model button on the right (e.g. claude-opus-5-5) if you want something other than the agent's default.
4. Type your request in the **Message** box and press Enter. Use Shift+Enter for a new line without sending.
5. Or click one of the suggestions below (Explain it in 3D, Compare then chart it, Make a calculator…).

### Attach files, work in a project, call

Click **+** to the left of the message box:

- **Attach file**: send a file (PDF, Excel, image…) for the agent to read.
- **Work in a project**: move the chat into a project to use its shared files and instructions.
- **Call …**: talk by voice, when the agent has its Voice card turned on.

The microphone button on the right lets you dictate instead of typing.

![The + menu](/help/guide/03-chat-plus.webp)

*Figure 3. The + menu: Attach file, Work in a project, Call.*

### Quick commands with /

Type `/` at the start of the message box to open the command list; use the arrow keys and Enter to run, Esc to close.

| Command | What it does |
| --- | --- |
| `/clear` | Clear the screen |
| `/regen` | Answer again |
| `/settings` | Chat settings |
| `/summarize` | Summarize this chat |
| `/explain` | Explain the last answer simply |

Type `@` to mention another agent in a message.

![Slash commands](/help/guide/04-chat-slash.webp)

*Figure 4. Type / to open the quick commands.*

### Approval mode

Click the shield icon next to the model button to choose how much control you keep in this chat:

| Mode | When to use it |
| --- | --- |
| **Follow the agent** (default) | Use the approval rules configured on the agent |
| **Ask about everything** | Approve every tool call yourself |
| **Approve everything** | Skip optional approvals; required approvals still ask |

When the agent needs approval (for example before a `git_push` to a protected branch), a card with **Approve** / **Reject** appears in the chat.

![Approval mode](/help/guide/05-chat-approval-mode.webp)

*Figure 5. The three approval modes of a conversation.*

### Reading results and history

- Answers appear as text, tables and code. The *Talked it through with …* line under an answer shows which agent it delegated to; click it for details.
- The **Chats** column lists conversations by day. Its icons: search, filter and sort, **Board** (chats by status), new chat, collapse.
- The folder icon at the top right opens the files the agent created in the conversation.

![A conversation](/help/guide/06-chat-result.webp)

*Figure 6. An agent's answer with a results table and the "Talked it through with…" line.*

## 4. Inbox: approving what agents propose

Inbox collects everything that needs your decision: approval requests, routine results and agent suggestions. The number next to Inbox in the sidebar is how many items are waiting.

1. Click **Inbox** in the sidebar.
2. Filter with the tabs **All**, **Urgent**, **Routine results**, **Suggestions** and **Done**.
3. Read the request card: the step to approve, the content the agent drafted, the source workflow, the date and the named approver.
4. Edit the content in the editor if needed. **Show changes** shows your edits; **Restore original** brings back the agent's version.
5. Choose one of three buttons:
   - **Approve**: accept; the flow continues.
   - **Reject**: refuse; the flow stops.
   - **Reject with feedback**: refuse with a note so the agent can redo it.
6. **Open approvals** opens the full list of approval requests; **Inbox preferences** chooses which notifications you get.

![Inbox](/help/guide/07-inbox.webp)

*Figure 7. An approval request in Inbox with Approve, Reject and Reject with feedback.*

## 5. Projects

A project keeps the files, instructions and conversations of a long-running piece of work. Every chat in a project reads the project's instructions and works in its files.

### Create a project

1. Click **All projects** in the sidebar, then **New project** (or the **+** next to Projects).
2. Enter the **Name**.
3. Choose the **Project sandbox**:
   - **Stored files only**: agents read and write files but cannot run code.
   - A sandbox that runs code, when the project needs to build or run programs.
4. Choose **Who works in it**: **Everyone**, **Only me** (you and whoever you share it with later) or **Some people** (departments and people you pick).
5. Open **Instructions and defaults** to write shared instructions and pick the default agent.
6. Click **Create**.

![New project](/help/guide/10-project-new.webp)

*Figure 8. The New project dialog.*

### Working in a project

| Tab | Contents |
| --- | --- |
| **Chats** | The project's conversations; **New chat** starts one |
| **Tasks** | The project's task list |
| **Resources** | Shared resources (agents, knowledge bases…) |
| **Files** | Shared files; upload, or view what agents created |
| **Apps** | Apps agents built from their answers |
| **Workflow runs** | The project's workflow runs |
| **Settings** | Name, instructions, access, sandbox |

- **Share**: invite others to the project.
- **Automate task updates**: let an agent keep task progress up to date.

Note: chats in a project cannot `git_push` to GitHub. Do work that pushes code to GitHub in an ordinary chat.

![A project](/help/guide/09-project-detail.webp)

*Figure 9. A project page with the Chats, Tasks, Resources, Files, Apps, Workflow runs and Settings tabs.*

## 6. Agents: creating and configuring agents

Each agent is a versioned configuration: instructions, model, tools and spending limits. You edit a draft, test it, then **Publish** so everyone uses the new version.

### Browse agents

1. Click **Agents** in the sidebar.
2. Search with **Search agents**; filter by **Projects**, scope (**All**) or **Filters** (tags).
3. Each card shows the name, scope (Organization), description and last edit. An orange exclamation mark means the agent needs attention (e.g. failed runs).
4. Click the pencil to edit, or **…** for more actions.

![Agents](/help/guide/11-agents.webp)

*Figure 10. The Agents page.*

### Create an agent

1. Click **New agent**.
2. Enter the **Name**. It creates the handle `@your-agent`, used in chat, Slack and the API; the handle cannot change after creation.
3. Choose **Who can find it**: Everyone, Only me or Some people.
4. Click **Create** for a draft with 21 recommended tools, or **Create with Agent Builder** to describe it in words and let Agent Builder set it up.

Alternatives: **Agent templates** (start from a template) or **Import agent** (import a YAML file exported from another Nexa).

![New agent](/help/guide/12-agent-new.webp)

*Figure 11. The New agent dialog.*

### Configure an agent

The agent page has these tabs; the **Test** panel on the right lets you chat with the draft (billed like any run).

| Tab | What to do |
| --- | --- |
| **Build** | Write the **Instructions** (variables such as `{{agent_name}}` work); choose the **Model**, provider and fallback model |
| **Toolbox** | Turn **capabilities** on or off by group (Everyday work, Knowledge and memory…); the settings icon on each card configures it and its approval |
| **MCP servers** | Attach MCP connections (GitHub, Google Drive…) to the agent |
| **Limits** | **Monthly (USD)** budget, **Max steps per run**, tool-call loop protection, **Code mode** |
| **Availability** | Where people reach the agent: **Website widget**, **Hosted page**, **Raw WebSocket**, **Public API**, and **Chat apps** (Telegram, Slack…) |
| **Evals** | Run test sets to compare quality between versions |
| **Knowledge gaps** | Questions the agent could not answer from documents |
| **History** | Published versions; restore an old one |

![Build tab](/help/guide/13-agent-build.webp)

*Figure 12. Build tab: Instructions, Model and the Test panel.*

![Toolbox tab](/help/guide/14-agent-toolbox.webp)

*Figure 13. Toolbox tab: capabilities by group.*

![Limits tab](/help/guide/15-agent-limits.webp)

*Figure 14. Limits tab: monthly budget, maximum steps, loop protection.*

![Availability tab](/help/guide/16-agent-availability.webp)

*Figure 15. Availability tab: where people reach the agent.*

### Test and publish

1. Type a question in the **Test** panel, or click a suggestion (What it is for, Something outside its job, Who it says it is).
2. When satisfied, click **Publish**. The label under the name (e.g. *Up to date with agent v23*) tells whether the draft matches the published version.
3. **Open in chat** starts a real conversation with the agent.

## 7. Workflows: automated flows

A workflow is a chain of steps drawn on a canvas: a trigger, AI steps, a step that waits for a person, a notification. Use one when the same work repeats in the same order, such as handling customer complaints.

### Build a workflow

1. Click **Workflows** in the sidebar, then **New workflow** (or **Workflow templates** to start from a template, **Import** to load a file).
2. On the canvas, click **Add step** and choose a starting step in the **START** group (13 triggers: manual, schedule, event…).
3. Click the **+** on a step's output port to add the next step. The step picker has **Search steps** and these groups:
   - **AI**: Run an agent, Models, Decision models, Knowledge.
   - **FLOW**: branching, loops, waits, sub-workflows, error handling, **Ask for approval** (waits for a person, with Approved/Rejected exits), Finish.
   - **DATA**: Tables, Data, Transform, Files, Code (Python/JS).
   - **APPS AND THE WEB**: Gmail, Google Calendar, Drive, Docs, Sheets, Outlook, OneDrive, Excel, Word, Teams…
4. Click a step to configure it in the right panel. The check line at the bottom says **No problems** when the workflow is valid.
5. Click **Test draft** to run the draft.
6. Click **Publish** to put it into use. The *Draft, not published* label disappears after publishing.

![Workflows](/help/guide/17-workflows.webp)

*Figure 16. The Workflows page.*

![Workflow editor](/help/guide/18-workflow-editor.webp)

*Figure 17. A workflow canvas with AI, approval and notification steps.*

![Step picker](/help/guide/18-workflow-palette.webp)

*Figure 18. The Add step picker with the START, AI, FLOW, DATA and APPS groups.*

The toolbar under the canvas has zoom, hand/select tools, **fit view** and a grid. On the list page each card has **Runs** (run history), **Duplicate** and a **…** menu.

An **Ask for approval** step sends a request to the approver's **Inbox** (section 4).

## 8. Routines: running agents on a schedule

A routine sends a fixed message to an agent on a schedule or when an event arrives, for example a daily 8 a.m. news digest. Results arrive in **Inbox → Routine results**.

### Create a scheduled routine

1. Click **Routines** in the sidebar, then **New routine**, and pick a kind:
   - **Run on a schedule**.
   - **Run when an event arrives**: runs when an event source (section 9) receives data.
   - **Monitor and inform**: needs an administrator to turn on *Allow read-only monitoring routines* in the organization settings.
2. Choose the **Agent** that runs.
3. Enter a **Name** (optional) and the **Message** the agent receives on each run. **Preview** shows it first.
4. Choose **How often**: Every 15 min, Hourly, Every 6 hours, Daily, Weekdays, Weekly or Custom (a cron expression).
5. Choose the **Time** and **Time zone** (e.g. Asia/Ho_Chi_Minh).
6. Open **More options** / **Advanced options** if needed: shared or per-run conversation history, and **Version policy** (always the latest agent version or a fixed one).
7. Click **Create**. Or use **Start from a template**.

![New routine](/help/guide/19-routines-new.webp)

*Figure 19. The new scheduled routine dialog.*

### Manage routines

| Button | What it does |
| --- | --- |
| **Run now** | Run once immediately |
| **Edit** | Change the message, schedule or time zone |
| **Pause** / **Resume** | Pause or start again |
| Shield icon | See what the routine may access |
| **Delete** | Delete the routine |

![Routines](/help/guide/19-routines.webp)

*Figure 20. The Routines page with Run now, Edit and Pause/Resume.*

**Background work** in the sidebar shows work running in the background (*In progress*) and finished work (*History*).

## 9. Connections: Integrations, Channels, Event sources, Remote agents

### Integrations (MCP): give agents outside tools

The **Integrations** page lists 183 connections: Google, Microsoft, Slack, GitHub, Linear, Notion, Odoo, PostgreSQL…

1. Click **Integrations** in the sidebar.
2. Find the service with **Search integrations** or **Filters**.
3. Click **Connect** on its card and sign in to that service. For GitHub, connecting your own account lets agents `git_clone`/`git_push` on your behalf.
4. Attach the connection to an agent in the agent's **MCP servers** tab (section 6).

![Integrations](/help/guide/22-integrations.webp)

*Figure 21. The Integrations page: find a service and click Connect.*

Your own MCP server: click **Add a custom server**, enter the **Name**, **Tool prefix** and **Server URL**, choose one shared account or each person's own, who may use it, and the authentication (None / API token / OAuth), then **Connect & check**.

### Channels: put an agent in a chat app

1. Click **Channels**, then **Add channel**.
2. Choose the **Platform**: Telegram, Slack, Microsoft Teams, Google Chat, Discord, Mattermost, Matrix, WhatsApp, Email, SMS (Twilio), iMessage.
3. Choose **Manual setup**, enter the platform's bot details (name, bot token, server address…), then **Register**.
4. Open the agent → **Availability** tab → **Chat apps** to let it answer on that channel.

![Add channel](/help/guide/23-channels-new.webp)

*Figure 22. The Add channel dialog: choose a chat platform.*

### Event sources: receive events from other systems

An event source is a webhook URL; another system posts JSON to it to start a routine or workflow.

1. Click **Event sources** and create a source.
2. Enter the **Name** and choose the **Provider** (Custom webhook, GitHub, Linear, HubSpot, Zendesk).
3. Choose the **Authentication** (HMAC SHA-256, Basic Auth, API Key, Standard Webhooks) and the **Secret** that verifies the sender.
4. Click **Create source** and copy the webhook URL into the sending system.
5. Create a routine of kind **Run when an event arrives** (section 8), or the matching START step in a workflow.

![New event source](/help/guide/21-event-sources-new.webp)

*Figure 23. The new event source (webhook) dialog.*

### Remote agents

Register an agent running elsewhere that speaks A2A: click **Register a remote agent**, enter the **Agent card address** (a URL serving `/.well-known/agent-card.json`), then **Register an agent**. Nexa agents can then delegate to it.

### Vault and Sandboxes (administrators)

- **Vault** keeps API keys and tokens encrypted: **Add key**, **Connect account**; each key has **Manage access**, **Rotate**, **Delete**. Key values are never shown again.
- **Sandboxes** are the machines where agents run code: the **Connections** tab (where sandboxes run) and **Running** (sandboxes running now, with the limit).

## 10. Knowledge and data for agents

| Item | Used for | How to create |
| --- | --- | --- |
| **Knowledge bases** | Agents answer from the organization's documents, with citations | **Create knowledge base**: name, who can search it, embedding provider, how documents are parsed (PyMuPDF, LlamaParse, LiteParse, Docling) → **Create**, then upload files |
| **Tables** | Typed data tables agents read and write | **New table**: name, who can see it, columns and their types, or **Start from a CSV file** → **Create table** |
| **Skills** | Your team's standard ways of working (code review, writing pages…) | **New skill**, **Skill gallery** or **Import package**; on a card, **Add to an agent** |
| **Context** | Standing knowledge bound to agents (product map, policies…) | **New context file** → **Add to an agent** |
| **Documents** | Every file agents produced, grouped by conversation | Not created by hand; search, filter, **Download**, **Open folder** |
| **Datasets** | Sample questions for testing agents (Evals) | **New dataset** → add questions (Cases) and grading, then run **Evals** on the agent page |
| **Apps** | Small apps agents build from their answers | An agent with the Apps capability publishes them; apps stay private until you share them |

**Suggested flow for an agent that answers from documents:**

1. Go to **Knowledge bases** → create a knowledge base → upload documents; **Parse** previews how Nexa splits them, **Index** makes them searchable.
2. Open the agent → **Toolbox** → turn on the knowledge search capability and pick the new knowledge base.
3. **Publish** the agent and ask it in chat.
4. Check the agent's **Knowledge gaps** tab for questions no document answered.

![New knowledge base](/help/guide/24-knowledge-new.webp)

*Figure 24. The Create knowledge base dialog.*

![New table](/help/guide/25-tables-new.webp)

*Figure 25. The New table dialog.*

![Skills](/help/guide/26-skills.webp)

*Figure 26. The Skills page with Add to an agent on each card.*

## 11. Personal settings and organization administration

### Personal settings

1. Click your name at the bottom of the sidebar. The menu has **Appearance**, **Language** (English or Vietnamese), **Profile & settings**, **Admin** (administrators only) and **Log out**.
2. Choose **Profile & settings**. Tabs: **Profile**, **Account & security**, **Subscriptions**, **Memory**, **Browser sign-ins**, **Notifications**, **Slash commands**, **API & MCP**.
3. In **Profile**, fill in **What your agents know about you**: role, time zone, what you work on, working days and hours. Agents use it to answer more precisely.
4. Change light/dark mode and the theme (Standard, Glass, Graphite, Midnight, Paper) under Appearance.
5. **Memory** shows and deletes what agents remember about you; **Account & security** changes your password and turns on two-step verification.

![Personal settings](/help/guide/37-settings-profile.webp)

*Figure 27. Profile & settings: personal info and "What your agents know about you".*

### Organization administration (owners and administrators)

1. Click the organization name at the top of the sidebar (e.g. **OPC**) → **Manage organizations**, then open the organization. You can also switch organizations or create a new one here.
2. Use the tabs:

| Tab | What to do |
| --- | --- |
| **Members** | **Invite teammate** or **Invite link**; see roles and 2FA status |
| **Roles** | Roles and their permissions |
| **Groups** / **Directory** | Departments, directory sync |
| **Budget and approvals** | Monthly budget and approval rules |
| **Security** | Require two-step verification, sign-in policy |
| **Account activity** | Audit log |
| **Data retention** | How long data is kept |
| **AI & services** | AI Architect, Daily briefing & suggestions, monitoring routines, voice, monthly spending limit, currency |

![Organization settings](/help/guide/38-org-settings.webp)

*Figure 28. Organization settings, AI & services tab.*

### Activity and spending

1. Click **Activity** in the sidebar.
2. **Runs** tab: every run with its status, agent, who asked, surface, model, cost and duration. Filter with **Filters**, choose columns with **Columns**, export with **Export CSV**.
3. **Approvals** tab: steps waiting for you and your decision history.
4. **Spend** tab: total spend, month to date, cost per run, spend over time and the breakdown by agent and model.

![Spend](/help/guide/31-activity-spend.webp)

*Figure 29. Activity → Spend: totals and spend over time.*

## 12. Standup, the desktop app and tips

### Standup

The **Standup** page shows what agents are doing in real time, like a team meeting. Switch views with **Call** (a tile per agent), **Tree** (who delegated to whom) or **Sessions**; click **Turn on sound** to listen.

![Standup](/help/guide/32-standup.webp)

*Figure 30. The Standup page.*

### The Nexa app for Mac

- Install the Nexa app and sign in with your web account.
- The app lives in the menu bar and shows macOS notifications when something needs your approval, even while its window is hidden.
- The Standup board opens in its own small floating window.
- The first time, allow Nexa to send notifications in System Settings → Notifications.

### Tips

- Be specific: state the result you want, the format and the limits ("do not push to main").
- To write several steps in one message, use Shift+Enter for new lines; Enter sends immediately.
- Multi-day work: keep it in a Project and use a Routine so the agent continues on its own every hour.
- Set **Monthly (USD)** on each agent to stay within budget; watch it in **Activity → Spend**.
- Turn on approvals (**Ask about everything**, or per-tool approval) for actions with outside effects: sending email, pushing code, writing data.
