<!-- source_sha: e29d1bcf462f -->

# Nexa

<p>
  <a href="README.md">English</a> &middot;
  <b>Polski</b> &middot;
  <a href="README.de.md">Deutsch</a> &middot;
  <a href="README.es.md">Español</a> &middot;
  <a href="README.tr.md">Türkçe</a> &middot;
  <a href="README.vi.md">Tiếng Việt</a>
</p>

Nexa to samodzielnie hostowana platforma agentów AI dla firmowych współpracowników AI. Członkowie budują agentów w przeglądarce, nadają im instrukcje, modele i narzędzia, a następnie używają ich we wspólnym czacie, przez HTTP API i w kanałach komunikacyjnych. Administratorzy decydują, kto korzysta z każdego agenta, ile może wydać i które działania wymagają zatwierdzenia przez człowieka.

## Czym jest Nexa

Nexa to wdrożenie i fork [AgenticOS](https://github.com/vstorm-co/agenticos), otwartoźródłowej platformy agentów utrzymywanej przez Vstorm. Śledzi wydania upstream i jest obecnie zsynchronizowana z AgenticOS 1.118.1. Nexa zachowuje architekturę upstream, dodaje niewielki zestaw własnych funkcji, a jej konsola jest dostępna po angielsku i wietnamsku.

Nazwa i logo AgenticOS należą do ich właścicieli i nie są objęte licencją. Nexa nie jest oficjalnym wydaniem AgenticOS.

## Wdrożenie produkcyjne

| | |
|---|---|
| Konsola | [nexa.dxvn.tech](https://nexa.dxvn.tech) |
| API | [nexa-api.dxvn.tech](https://nexa-api.dxvn.tech) |

## Funkcje

### Z AgenticOS

- **Agenci jako wersjonowane specyfikacje.** Instrukcje, modele, capabilities i budżety konfiguruje się w konsoli, publikuje się wersję i eksportuje ją jako YAML.
- **Jeden agent, każda powierzchnia.** Czat webowy, HTTP API, widżet na stronę i kanały takie jak Slack, Telegram i Google Chat.
- **Wiedza i umiejętności.** Przeszukiwalne dokumenty (RAG z pgvector), pliki kontekstu i umiejętności wielokrotnego użytku.
- **Narzędzia.** Połączenia MCP, sandbox do kodu i plików, prawdziwa przeglądarka, subagenci i zespoły.
- **Nadzór.** Role, grupy i uprawnienia do zasobów, budżety, zatwierdzenia oraz ślad audytowy każdego uruchomienia.
- **Projekty, workflowy, tabele wirtualne i opublikowane strony.**

Wszystko to opisuje [dokumentacja AgenticOS](https://vstorm-co.github.io/agenticos/pl/). Jest dostępna po angielsku, polsku, niemiecku i hiszpańsku.

### Dodatki Nexa

- **Git dla GitHuba.** Capability `github_git` daje agentowi `git_clone`, `git_fetch` i `git_push` w jego sandboxie, w imieniu osoby, dla której pracuje. Agenta można ograniczyć do właścicieli GitHuba, z których może korzystać, a token nie trafia do przekierowanych remote'ów.
- **Nexa Standup.** Tablica standupu zastępuje biuro 3D. Pokazuje krok po kroku, co robi każde uruchomienie i jego delegaci, i potrafi czytać wpisy na głos głosami przeglądarki.
- **Aplikacja desktopowa.** Aplikacja desktopowa buduje się jako `Nexa.app`, otwiera tablicę standupu w pływającym oknie i powiadamia o Twoich własnych zatwierdzeniach, także gdy okno jest ukryte w zasobniku.
- **Agent startowy `@nexa`.** Agent startowy bierze swój uchwyt z nazwy wdrożenia.
- **Zatwierdzenia w czacie webowym kontynuowane na serwerze.** Po decyzji o zatwierdzeniu uruchomienie czatu webowego trwa dalej, nawet gdy karta przeglądarki jest zamknięta.
- **Szybsze listy uruchomień.** Listy uruchomień pomijają zaparkowaną historię, a indeksy obejmują klucze obce retencji i sumy budżetów.
- **Angielski i wietnamski.** Konsola jest dostępna po angielsku i wietnamsku.
- **Wbudowany przewodnik użytkownika.** W konsolę wbudowano dwujęzyczny przewodnik użytkownika.

## Przewodnik użytkownika

Wybierz **User guide** w menu konta na dole paska bocznego albo przejdź do `/help` w konsoli. Przewodnik jest po angielsku i wietnamsku i podąża za językiem konsoli.

## Rozwój lokalny

Potrzebujesz Dockera, `uv` i `bun`. W katalogu głównym repozytorium:

```bash
make install                                      # create backend/.env from backend/.env.example
make dev                                          # postgres, redis, api, worker, frontend
make platform-bootstrap BOOTSTRAP_API_KEY=sk-...  # an org, an owner, a model, an agent
```

Następnie otwórz http://localhost:3000. `make help` wypisuje pozostałe cele. Zanim zmienisz kod, przeczytaj [AGENTS.md](AGENTS.md). Instalację wyłącznie z Dockerem opisuje [przewodnik instalacji AgenticOS](https://vstorm-co.github.io/agenticos/pl/install/).

## Wdrożenie i synchronizacja z upstream

### Wdrażanie

Nexa działa na Coolify z [docker-compose.coolify.yml](docker-compose.coolify.yml). Wdrożenie buduje się z `main`. Scalenie niczego nie wdraża: operator uruchamia każde wdrożenie ręcznie przyciskiem **Redeploy** w Coolify.

### Synchronizacja z upstream

1. Utwórz gałąź z `main`.
2. Scal do niej `main` z upstream AgenticOS poleceniem `git merge`.
3. Rozwiąż każdy konflikt fragment po fragmencie. W katalogach komunikatów frontendu zachowaj klucze z obu stron.
4. Jeśli Alembic ma potem dwie głowy, dodaj migrację scalającą.
5. Scal pull request jako prawdziwy commit scalający, nie squash: `gh pr merge --merge --admin`.

## Współtworzenie

Pull requesty z funkcjami trafiają do `main` i są scalane metodą squash. Poprawkę przydatną każdemu wdrożeniu AgenticOS warto wysłać także do upstream, `vstorm-co/agenticos`. Konwencje opisuje [CONTRIBUTING.md](CONTRIBUTING.pl.md).

## Licencja

[Apache License 2.0](LICENSE), tak jak AgenticOS. Atrybucje i dołączone komponenty opisują [NOTICE](NOTICE) oraz [informacje o komponentach zewnętrznych](THIRD_PARTY_NOTICES.md).
