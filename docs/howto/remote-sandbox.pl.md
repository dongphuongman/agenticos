---
source_sha: "052dbd8c22ad"
---

# Uruchamianie sandboxów na osobnej maszynie { #run-sandboxes-on-their-own-machine }

Polecenia agentów działają w kontenerach, które uruchamia `sandboxd`. Domyślnie
działa on na tym samym hoście co API, a każda sesja może podczas budowania zużyć
do 2 GB pamięci. Host, na którym działa też baza danych, API i inne aplikacje,
utrzyma naraz tylko kilka sesji.

Tę pracę można przenieść na osobną maszynę. API i baza danych zostają na miejscu,
a nowa maszyna tylko uruchamia kod. Lokalny sandbox może zostać: każdy agent
wybiera swoje połączenie.

## Czego potrzebujesz { #what-you-need }

- Maszyny z Linuksem, Dockerem i Docker Compose. Dla kilku projektów budowanych
  jednocześnie rozsądnym początkiem są 4 rdzenie i 8 GB pamięci.
- Nazwy DNS wskazującej na nią, na przykład `sandbox.example.com`.
- Portów 80 i 443 otwartych na internet, aby można było wystawić certyfikat.
- Publicznego adresu API wdrożenia, osiągalnego z tej maszyny.

## Przygotowanie maszyny { #set-up-the-machine }

1. Skopiuj z repozytorium na maszynę `docker-compose.sandbox-host.yml`,
   `sandbox-host.env.example` i katalog `docker/browser-egress/`.
2. Utwórz katalog na workspace'y:

    ```bash
    sudo mkdir -p /var/lib/agenticos/sandbox-workspaces
    ```

3. Skopiuj `sandbox-host.env.example` do `.env` i uzupełnij:
    - `SANDBOX_DOMAIN`: nazwa DNS maszyny.
    - `API_URL`: publiczny adres API wdrożenia.
    - `SANDBOXD_TOKEN`: nowa wartość z `openssl rand -hex 32`. Nie używaj tokenu
      innego sandboxa.
    - `DOCKER_GID`: wynik `stat -c %g /var/run/docker.sock`.
    - `SANDBOX_MAX_SESSIONS`: mniej więcej jedna sesja na każde 2 GB wolnej pamięci.
4. Uruchom:

    ```bash
    docker compose -f docker-compose.sandbox-host.yml up -d
    ```

    Pierwsze uruchomienie buduje środowiska, co może potrwać kilka minut.

`sandboxd` nie publikuje własnego portu. Nasłuchuje tylko Caddy, na portach 80 i
443, i to on uzyskuje certyfikat dla `SANDBOX_DOMAIN`.

!!! warning
    Token uruchamia polecenia na tej maszynie. Trzymaj go w vaulcie wdrożenia i w
    pliku `.env` maszyny, i nigdzie więcej.

## Rejestracja połączenia { #register-the-connection }

1. W konsoli otwórz **Connections → Sandboxes** i dodaj połączenie.
2. Wybierz `docker`, wpisz `https://` i `SANDBOX_DOMAIN`, a jako poświadczenie
   zapisz `SANDBOXD_TOKEN`.
3. Formularz sprawdza host przed zapisaniem. Zgłasza host nieosiągalny, odrzucony
   token albo host, który nie dopuszcza żadnego środowiska.

## Gdzie działa każdy agent { #choose-where-each-agent-runs }

Lokalny sandbox i nowa maszyna mogą działać obok siebie:

- **Jeden agent na nowej maszynie:** w capability Sandbox agenta wybierz nowe
  połączenie w polu **Sandbox connection** i opublikuj.
- **Każdy agent bez wyboru:** ustaw nowe połączenie jako domyślne dla organizacji.
  Agenci, którzy wskazują połączenie, zachowują je.
- **Oba naraz:** zostaw lokalne połączenie jako domyślne i przenieś tylko agentów
  budujących duże projekty.

Istniejący workspace rozmowy zostaje na hoście, na którym go otwarto. Aby użyć
drugiego hosta, zacznij nową rozmowę. Stare pliki zostają tam, gdzie były.

## Pliki projektu na żywo { #live-project-files }

`docker-compose.sandbox-host.yml` włącza pliki projektu na żywo. Maszyna łączy się
z API wdrożenia pod `API_URL`, tak jak każdy klient. Rozmowa w projekcie na tym
połączeniu ma swój projekt w `$PROJECT_DIR`.

## Zobacz też { #see-also }

- [Sandbox](../sandbox.md) opisuje sesje, środowiska i izolację.
- [Konfiguracja](../configuration.md#running-the-service-on-another-host)
  wymienia, czego potrzebuje zdalny host.
- [Skalowanie](../scaling.md) opisuje inne usługi, które można przenieść.
