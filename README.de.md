<!-- source_sha: e29d1bcf462f -->

# Nexa

<p>
  <a href="README.md">English</a> &middot;
  <a href="README.pl.md">Polski</a> &middot;
  <b>Deutsch</b> &middot;
  <a href="README.es.md">Español</a> &middot;
  <a href="README.tr.md">Türkçe</a> &middot;
  <a href="README.vi.md">Tiếng Việt</a>
</p>

Nexa ist eine selbst gehostete KI-Agentenplattform für die KI-Teammitglieder eines Unternehmens. Mitglieder bauen Agenten im Browser, geben ihnen Anweisungen, Modelle und Werkzeuge und nutzen sie im gemeinsamen Chat, über die HTTP-API und in Messaging-Kanälen. Administratoren legen fest, wer jeden Agenten nutzt, was er ausgeben darf und welche Aktionen die Freigabe durch einen Menschen brauchen.

## Was Nexa ist

Nexa ist ein Deployment und Fork von [AgenticOS](https://github.com/vstorm-co/agenticos), der von Vstorm gepflegten Open-Source-Agentenplattform. Es folgt den Upstream-Releases und ist derzeit auf AgenticOS 1.118.1 synchronisiert. Nexa behält die Upstream-Architektur bei, ergänzt einige eigene Funktionen und liefert seine Konsole auf Englisch und Vietnamesisch aus.

Name und Logo von AgenticOS gehören ihren Inhabern und fallen nicht unter die Lizenz. Nexa ist kein offizielles AgenticOS-Release.

## Live-Deployment

| | |
|---|---|
| Konsole | [nexa.dxvn.tech](https://nexa.dxvn.tech) |
| API | [nexa-api.dxvn.tech](https://nexa-api.dxvn.tech) |

## Funktionen

### Aus AgenticOS

- **Agenten als versionierte Specs.** Anweisungen, Modelle, Capabilities und Budgets werden in der Konsole konfiguriert, eine Version wird veröffentlicht und als YAML exportiert.
- **Ein Agent, jede Oberfläche.** Web-Chat, die HTTP-API, ein Website-Widget und Kanäle wie Slack, Telegram und Google Chat.
- **Wissen und Skills.** Durchsuchbare Dokumente (RAG mit pgvector), Kontextdateien und wiederverwendbare Skills.
- **Werkzeuge.** MCP-Verbindungen, eine Sandbox für Code und Dateien, ein echter Browser, Subagenten und Teams.
- **Governance.** Rollen, Gruppen und Ressourcenfreigaben, Budgets, Freigaben und ein Audit-Trail jedes Laufs.
- **Projekte, Workflows, virtuelle Tabellen und veröffentlichte Seiten.**

Die [AgenticOS-Dokumentation](https://vstorm-co.github.io/agenticos/de/) beschreibt all das. Sie gibt es auf Englisch, Polnisch, Deutsch und Spanisch.

### Ergänzungen in Nexa

- **Git für GitHub.** Die Capability `github_git` gibt einem Agenten `git_clone`, `git_fetch` und `git_push` in seiner Sandbox, im Namen der Person, für die er arbeitet. Ein Agent lässt sich auf die GitHub-Owner beschränken, die er nutzen darf, und umgeleitete Remotes erhalten das Token nicht.
- **Nexa Standup.** Ein Standup-Board ersetzt das 3D-Büro. Es zeigt Schritt für Schritt, was jeder Lauf und seine Delegierten tun, und kann Einträge mit den Stimmen des Browsers vorlesen.
- **Desktop-App.** Die Desktop-App wird als `Nexa.app` gebaut, öffnet das Standup-Board in einem schwebenden Fenster und benachrichtigt Sie über Ihre eigenen Freigaben, auch wenn das Fenster im Tray verborgen ist.
- **Starter-Agent `@nexa`.** Der Starter-Agent übernimmt sein Handle aus dem Namen des Deployments.
- **Freigaben im Web-Chat laufen auf dem Server weiter.** Nach einer Freigabeentscheidung läuft ein Web-Chat-Lauf weiter, auch wenn der Browser-Tab geschlossen ist.
- **Schnellere Laufübersichten.** Laufübersichten überspringen geparkten Verlauf, und Indizes decken Retention-Fremdschlüssel und Budgetsummen ab.
- **Englisch und Vietnamesisch.** Die Konsole wird auf Englisch und Vietnamesisch angeboten.
- **Benutzerhandbuch in der App.** Ein zweisprachiges Benutzerhandbuch ist in die Konsole eingebaut.

## Benutzerhandbuch

Wählen Sie **User guide** im Kontomenü unten in der Seitenleiste, oder öffnen Sie `/help` in der Konsole. Das Handbuch ist auf Englisch und Vietnamesisch und folgt der Sprache der Konsole.

## Lokale Entwicklung

Sie brauchen Docker, `uv` und `bun`. Im Wurzelverzeichnis des Repositorys:

```bash
make install                                      # create backend/.env from backend/.env.example
make dev                                          # postgres, redis, api, worker, frontend
make platform-bootstrap BOOTSTRAP_API_KEY=sk-...  # an org, an owner, a model, an agent
```

Öffnen Sie dann http://localhost:3000. `make help` listet die übrigen Targets. Lesen Sie [AGENTS.md](AGENTS.md), bevor Sie Code ändern. Für eine reine Docker-Installation siehe den [AgenticOS-Installationsleitfaden](https://vstorm-co.github.io/agenticos/de/install/).

## Deployment und Upstream-Synchronisierung

### Deployen

Nexa läuft auf Coolify mit [docker-compose.coolify.yml](docker-compose.coolify.yml). Das Deployment baut aus `main`. Ein Merge deployt nicht: Ein Operator startet jedes Deployment manuell mit **Redeploy** in Coolify.

### Upstream synchronisieren

1. Erstellen Sie einen Branch von `main`.
2. Mergen Sie das Upstream-`main` von AgenticOS mit `git merge` hinein.
3. Lösen Sie jeden Konflikt Hunk für Hunk. Behalten Sie in den Message-Katalogen des Frontends die Schlüssel beider Seiten.
4. Hat Alembic danach zwei Heads, fügen Sie eine Merge-Migration hinzu.
5. Mergen Sie den Pull Request als echten Merge-Commit, nicht als Squash: `gh pr merge --merge --admin`.

## Mitwirken

Feature-Pull-Requests zielen auf `main` und werden per Squash gemergt. Ein Fix, der jedem AgenticOS-Deployment nützt, sollte auch upstream an `vstorm-co/agenticos` gehen. Die Konventionen stehen in [CONTRIBUTING.md](CONTRIBUTING.de.md).

## Lizenz

[Apache License 2.0](LICENSE), wie AgenticOS. Namensnennung und mitgelieferte Komponenten beschreiben [NOTICE](NOTICE) und die [Hinweise zu Drittkomponenten](THIRD_PARTY_NOTICES.md).
