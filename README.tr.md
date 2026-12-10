<!-- source_sha: e29d1bcf462f -->

# Nexa

<p>
  <a href="README.md">English</a> &middot;
  <a href="README.pl.md">Polski</a> &middot;
  <a href="README.de.md">Deutsch</a> &middot;
  <a href="README.es.md">Español</a> &middot;
  <b>Türkçe</b> &middot;
  <a href="README.vi.md">Tiếng Việt</a>
</p>

Nexa, bir şirketin yapay zekâ ekip arkadaşları için kendi sunucunuzda barındırılan bir yapay zekâ ajan platformudur. Üyeler ajanları tarayıcıda oluşturur, onlara talimatlar, modeller ve araçlar verir; ardından onları paylaşılan sohbette, HTTP API üzerinden ve mesajlaşma kanallarında kullanır. Yöneticiler her ajanı kimin kullanacağını, ne kadar harcayabileceğini ve hangi işlemlerin bir kişinin onayını gerektirdiğini belirler.

## Nexa nedir

Nexa, Vstorm tarafından sürdürülen açık kaynaklı ajan platformu [AgenticOS](https://github.com/vstorm-co/agenticos)'un bir dağıtımı ve fork'udur. Upstream sürümlerini izler ve şu anda AgenticOS 1.118.1 ile eşitlenmiştir. Nexa upstream mimarisini korur, kendine ait küçük bir özellik kümesi ekler ve konsolunu İngilizce ve Vietnamca sunar.

AgenticOS adı ve logosu sahiplerine aittir ve lisans kapsamında değildir. Nexa resmî bir AgenticOS sürümü değildir.

## Canlı dağıtım

| | |
|---|---|
| Konsol | [nexa.dxvn.tech](https://nexa.dxvn.tech) |
| API | [nexa-api.dxvn.tech](https://nexa-api.dxvn.tech) |

## Özellikler

### AgenticOS'tan gelenler

- **Sürümlü spec olarak ajanlar.** Talimatlar, modeller, capability'ler ve bütçeler konsolda yapılandırılır; bir sürüm yayımlanır ve YAML olarak dışa aktarılır.
- **Tek ajan, her yüzey.** Web sohbeti, HTTP API, web sitesi widget'ı ve Slack, Telegram ve Google Chat gibi kanallar.
- **Bilgi ve skill'ler.** Aranabilir belgeler (pgvector ile RAG), bağlam dosyaları ve yeniden kullanılabilir skill'ler.
- **Araçlar.** MCP bağlantıları, kod ve dosyalar için bir sandbox, gerçek bir tarayıcı, alt ajanlar ve ekipler.
- **Yönetişim.** Roller, gruplar ve kaynak yetkileri, bütçeler, onaylar ve her çalıştırmanın denetim kaydı.
- **Projeler, workflow'lar, sanal tablolar ve yayımlanmış sayfalar.**

Bunların tamamını [AgenticOS belgeleri](https://vstorm-co.github.io/agenticos/) anlatır. Belgeler İngilizce, Lehçe, Almanca ve İspanyolca'dır; Türkçe sürümü olmadığından bu README'deki belge bağlantıları İngilizce kalır.

### Nexa eklemeleri

- **GitHub için Git.** `github_git` capability'si bir ajana, adına çalıştığı kişi olarak sandbox'ında `git_clone`, `git_fetch` ve `git_push` verir. Bir ajan kullanabileceği GitHub sahipleriyle sınırlandırılabilir ve token yönlendirilmiş remote'lara verilmez.
- **Nexa Standup.** 3D ofisin yerini bir standup panosu alır. Her çalıştırmanın ve delegelerinin ne yaptığını adım adım gösterir ve satırları tarayıcının sesleriyle sesli okuyabilir.
- **Masaüstü uygulaması.** Masaüstü uygulaması `Nexa.app` olarak derlenir, standup panosunu yüzen bir pencerede açar ve pencere tepside gizliyken bile yalnızca sizin onaylarınız için bildirim gönderir.
- **Başlangıç ajanı `@nexa`.** Başlangıç ajanı kullanıcı adını dağıtımın adından alır.
- **Web sohbeti onayları sunucuda devam eder.** Bir onay kararından sonra web sohbeti çalıştırması, tarayıcı sekmesi kapalı olsa bile devam eder.
- **Daha hızlı çalıştırma listeleri.** Çalıştırma listeleri park edilmiş geçmişi atlar; dizinler saklama yabancı anahtarlarını ve bütçe toplamlarını kapsar.
- **İngilizce ve Vietnamca.** Konsol İngilizce ve Vietnamca sunulur.
- **Uygulama içi kullanıcı kılavuzu.** Konsola iki dilli bir kullanıcı kılavuzu yerleşiktir.

## Kullanıcı kılavuzu

Kenar çubuğunun altındaki hesap menüsünden **User guide** öğesini seçin ya da konsolda `/help` adresine gidin. Kılavuz İngilizce ve Vietnamca'dır ve konsolun dilini izler.

## Yerel geliştirme

Docker, `uv` ve `bun` gerekir. Deponun kök dizininde:

```bash
make install                                      # create backend/.env from backend/.env.example
make dev                                          # postgres, redis, api, worker, frontend
make platform-bootstrap BOOTSTRAP_API_KEY=sk-...  # an org, an owner, a model, an agent
```

Ardından http://localhost:3000 adresini açın. `make help` diğer hedefleri listeler. Kodu değiştirmeden önce [AGENTS.md](AGENTS.md) dosyasını okuyun. Yalnızca Docker ile kurulum için [AgenticOS kurulum kılavuzuna](https://vstorm-co.github.io/agenticos/install/) bakın.

## Dağıtım ve upstream eşitleme

### Dağıtma

Nexa, [docker-compose.coolify.yml](docker-compose.coolify.yml) ile Coolify üzerinde çalışır. Dağıtım `main` dalından derlenir. Bir merge dağıtım yapmaz: bir operatör her dağıtımı Coolify'da **Redeploy** ile elle başlatır.

### Upstream'i eşitleme

1. `main` dalından bir dal oluşturun.
2. Upstream AgenticOS `main` dalını `git merge` ile bu dala birleştirin.
3. Her çakışmayı parça parça çözün. Frontend mesaj kataloglarında iki tarafın anahtarlarını da koruyun.
4. Alembic'te ardından iki head kalırsa bir birleştirme migration'ı ekleyin.
5. Pull request'i squash ile değil, gerçek bir merge commit'i olarak birleştirin: `gh pr merge --merge --admin`.

## Katkıda bulunma

Özellik pull request'leri `main` dalını hedefler ve squash ile birleştirilir. Her AgenticOS dağıtımına yarayan bir düzeltme upstream'e, `vstorm-co/agenticos` deposuna da gönderilmelidir. Kurallar için [CONTRIBUTING.md](CONTRIBUTING.md) dosyasına bakın.

## Lisans

AgenticOS gibi [Apache License 2.0](LICENSE). Atıf ve paketlenmiş bileşenler için [NOTICE](NOTICE) ve [üçüncü taraf bildirimlerine](THIRD_PARTY_NOTICES.md) bakın.
