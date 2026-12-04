---
source_sha: "052dbd8c22ad"
---

# Sandboxes auf einer eigenen Maschine betreiben { #run-sandboxes-on-their-own-machine }

Die Befehle der Agents laufen in Containern, die `sandboxd` startet. Standardmäßig
läuft er auf demselben Host wie die API, und jede Session kann beim Bauen bis zu
2 GB Speicher belegen. Ein Host, auf dem auch die Datenbank, die API und andere
Anwendungen laufen, hält nur wenige Sessions gleichzeitig.

Diese Arbeit lässt sich auf eine eigene Maschine verlagern. API und Datenbank
bleiben, wo sie sind, und die neue Maschine führt nur Code aus. Die lokale Sandbox
kann bleiben: Jeder Agent wählt seine Verbindung.

## Was Sie brauchen { #what-you-need }

- Eine Linux-Maschine mit Docker und Docker Compose. Für mehrere Projekte, die
  gleichzeitig bauen, sind 4 Kerne und 8 GB Speicher ein sinnvoller Anfang.
- Einen DNS-Namen, der auf sie zeigt, zum Beispiel `sandbox.example.com`.
- Die Ports 80 und 443 zum Internet geöffnet, damit das Zertifikat ausgestellt
  werden kann.
- Die öffentliche API-Adresse des Deployments, von dieser Maschine erreichbar.

## Die Maschine einrichten { #set-up-the-machine }

1. Kopieren Sie `docker-compose.sandbox-host.yml`, `sandbox-host.env.example` und
   das Verzeichnis `docker/browser-egress/` aus dem Repository auf die Maschine.
2. Legen Sie das Workspace-Verzeichnis an:

    ```bash
    sudo mkdir -p /var/lib/agenticos/sandbox-workspaces
    ```

3. Kopieren Sie `sandbox-host.env.example` nach `.env` und füllen Sie es aus:
    - `SANDBOX_DOMAIN`: der DNS-Name der Maschine.
    - `API_URL`: die öffentliche API-Adresse des Deployments.
    - `SANDBOXD_TOKEN`: ein neuer Wert aus `openssl rand -hex 32`. Verwenden Sie
      nicht den Token einer anderen Sandbox.
    - `DOCKER_GID`: die Ausgabe von `stat -c %g /var/run/docker.sock`.
    - `SANDBOX_MAX_SESSIONS`: etwa eine Session je 2 GB freiem Speicher.
4. Starten Sie sie:

    ```bash
    docker compose -f docker-compose.sandbox-host.yml up -d
    ```

    Der erste Start baut die Umgebungen, was einige Minuten dauern kann.

`sandboxd` veröffentlicht keinen eigenen Port. Nur Caddy lauscht, auf 80 und 443,
und bezieht das Zertifikat für `SANDBOX_DOMAIN`.

!!! warning
    Der Token führt Befehle auf dieser Maschine aus. Bewahren Sie ihn im Vault des
    Deployments und in der `.env`-Datei der Maschine auf, sonst nirgends.

## Die Verbindung registrieren { #register-the-connection }

1. Öffnen Sie in der Konsole **Connections → Sandboxes** und fügen Sie eine
   Verbindung hinzu.
2. Wählen Sie `docker`, geben Sie `https://` gefolgt von `SANDBOX_DOMAIN` ein und
   speichern Sie `SANDBOXD_TOKEN` als Zugangsdaten.
3. Das Formular prüft den Host vor dem Speichern. Es meldet einen unerreichbaren
   Host, einen abgelehnten Token oder einen Host, der keine Umgebung erlaubt.

## Festlegen, wo jeder Agent läuft { #choose-where-each-agent-runs }

Die lokale Sandbox und die neue Maschine können nebeneinander laufen:

- **Ein Agent auf der neuen Maschine:** Wählen Sie in der Sandbox-Capability des
  Agents unter **Sandbox connection** die neue Verbindung und veröffentlichen Sie.
- **Jeder Agent ohne eigene Wahl:** Machen Sie die neue Verbindung zur Standardverbindung
  der Organisation. Agents, die eine Verbindung nennen, behalten sie.
- **Beide behalten:** Lassen Sie die lokale Verbindung als Standard und verlagern
  Sie nur die Agents, die große Projekte bauen.

Der bestehende Workspace einer Unterhaltung bleibt auf dem Host, auf dem er
geöffnet wurde. Starten Sie eine neue Unterhaltung, um den anderen Host zu nutzen.
Die alten Dateien bleiben, wo sie waren.

## Live-Projektdateien { #live-project-files }

`docker-compose.sandbox-host.yml` aktiviert Live-Projektdateien. Die Maschine
erreicht die API des Deployments unter `API_URL`, wie jeder andere Client. Eine
Projektunterhaltung auf dieser Verbindung hat ihr Projekt unter `$PROJECT_DIR`.

## Siehe auch { #see-also }

- [Die Sandbox](../sandbox.md) erklärt Sessions, Umgebungen und Isolation.
- [Konfiguration](../configuration.md#running-the-service-on-another-host)
  nennt, was ein entfernter Host braucht.
- [Skalierung](../scaling.md) behandelt die anderen Dienste, die sich verlagern
  lassen.
