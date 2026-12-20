# Budget Tracker

[![CI](https://github.com/ardaywcgl/BudgetTracker/actions/workflows/ci.yml/badge.svg)](https://github.com/ardaywcgl/BudgetTracker/actions/workflows/ci.yml)

Gelir ve giderleri, cüzdan bakiyelerini ve kredi/kart borçlarını tek yerden takip eden kişisel finans uygulaması. Borç ekranında farklı aylık ödeme tutarlarının kapanış süresine ve toplam faize etkisi simüle edilir.

React ile yazılmış tek sayfalık bir arayüz (`budget-web`) ve Express + Prisma tabanlı bir REST API'den (`budget-api`) oluşur.

![Genel Bakış ekranı](docs/screenshots/genel-bakis.png)

## Hızlı başlangıç

Gereksinim: Node.js 20 veya üzeri.

```bash
# 1. API
cd budget-api
npm install
cp .env.example .env          # JWT_SECRET değerini en az 16 karakterlik rastgele bir metinle değiştirin
npm run prisma:deploy         # veritabanını oluşturur
npm run seed                  # kategoriler + demo hesabı
npm run dev                   # http://localhost:5000

# 2. Arayüz (ayrı bir terminalde)
cd budget-web
npm install
cp .env.example .env
npm run dev                   # http://localhost:3000
```

Giriş ekranındaki **Demo hesabıyla giriş yap** butonu, kayıt olmadan 6 aylık örnek veriyle dolu bir hesap açar (`demo@budgettracker.app` / `demo12345`). Demo verisini sıfırlamak için `npm run seed` komutunu tekrar çalıştırmanız yeterli.

## Özellikler

- **Genel Bakış:** Toplam bakiye ve borçlar düşüldükten sonraki net varlık; seçili ayın geliri, gideri ve neti, geçen ayla birlikte. Son 6 ayın nakit akışı grafiği, cüzdan dağılımı, kategoriye göre giderler ve borç özeti.
- **İşlemler:** Dönem, kategori, cüzdan ve türe göre filtreleme, notlarda arama. Filtreler adres çubuğunda tutulduğu için filtrelenmiş bir liste bağlantı olarak paylaşılabilir.
- **Cüzdanlar:** Banka hesabı, nakit ve kredi kartı. İşlemler bağlı cüzdanın bakiyesini otomatik günceller.
- **Borçlar:** Kredi (sabit taksit) ve kredi kartı borçları. Ödemeler faiz ve anapara payına ayrılır. Borç detayında mevcut ödeme planı otomatik hesaplanır; başka bir aylık tutar denendiğinde sonuç mevcut planla karşılaştırılır.
- **Durumlar:** Her ekranda yükleme iskeleti, hata ve tekrar dene, boş durum mesajları. Arayüz baştan sona Türkçe; masaüstü ve mobil için ayrı düzenlenmiş.

| İşlemler | Borç simülasyonu |
|---|---|
| ![İşlemler](docs/screenshots/islemler.png) | ![Borç simülasyonu](docs/screenshots/borc-simulasyonu.png) |

| Giriş | Mobil |
|---|---|
| ![Giriş ekranı](docs/screenshots/giris.png) | ![Mobil Genel Bakış](docs/screenshots/mobil-genel-bakis.png) |

## Teknoloji yığını

| Katman | Teknoloji |
|---|---|
| Arayüz | React 19, React Router 7, Vite 6, Axios |
| Stil | Düz CSS ve tasarım token'ları (UI kütüphanesi yok) |
| Grafikler | Bağımlılıksız SVG bileşenleri |
| API | Node.js, Express 5 |
| Veritabanı | SQLite, Prisma 6 ORM, migration'lar |
| Kimlik doğrulama | JWT (Bearer token), bcrypt ile şifre hash'i |
| Test | Node.js yerleşik test koşucusu (`node:test`) |

## Mimari

```
budget-web (React, :3000)                    budget-api (Express, :5000)
┌───────────────────────────┐   HTTP/JSON   ┌──────────────────────────────────┐
│ pages/       ekranlar      │ ────────────▶ │ routes/       yol + auth          │
│ components/  ui, grafikler │   Bearer JWT  │ controllers/  doğrulama, yanıt    │
│ api/         axios istemci │ ◀──────────── │ services/     borç hesaplamaları  │
│ context/     oturum, toast │               │ utils/        validator, tarih    │
│ styles/      token'lar     │               │ prisma/       şema, migration,    │
└───────────────────────────┘               │               seed                │
                                            └───────────────┬──────────────────┘
                                                            │ Prisma
                                                        SQLite (dev.db)
```

```
.
├── budget-api/
│   ├── prisma/          schema.prisma, migrations/, seed.js
│   ├── src/
│   │   ├── controllers/ auth, category, record, wallet, debt, summary
│   │   ├── services/    debt.service.js (amortisman, simülasyon, ödeme dağılımı)
│   │   ├── middleware/  JWT doğrulama, merkezi hata yönetimi
│   │   └── utils/       doğrulama, tarih aralıkları, serileştirme
│   └── tests/           birim + uçtan uca API testleri
├── budget-web/
│   └── src/
│       ├── pages/       Genel Bakış, İşlemler, Cüzdanlar, Borçlar, Borç detayı, Giriş/Kayıt
│       ├── components/  ui/ (Button, Modal, Field...), charts/, AppShell, RecordTable
│       └── styles/      tokens.css, base, layout, components, sayfa stilleri
└── docs/                ekran görüntüleri, ilk analiz raporu
```

Endpoint listesi ve iş kurallarının ayrıntısı için: [budget-api/README.md](budget-api/README.md)

## Teknik kararlar

- **Tutarlı bakiyeler:** İşlem ekleme, güncelleme ve silme, cüzdan bakiyesi değişikliğiyle birlikte tek bir veritabanı transaction'ında yapılır. Bir işlemin tutarı, türü veya cüzdanı değiştiğinde eski etki geri alınıp yenisi uygulanır; herhangi bir adım başarısız olursa hiçbir şey değişmez. Borç ödemesi de ödeme kaydı, borç bakiyesi ve cüzdan bakiyesini atomik olarak günceller.
- **Kuruş hassasiyeti:** Para hesapları her adımda 2 ondalığa yuvarlanır. Kredi taksiti annüite formülüyle hesaplanıp kuruşa yukarı yuvarlanır; böylece plan vadesi içinde tam olarak kapanır.
- **Saf hesaplama servisi:** Amortisman, simülasyon ve ödeme dağılımı veritabanından bağımsız saf fonksiyonlardır (`debt.service.js`). Bu sayede ayrı ayrı birim testi yazılabiliyor ve seed script'i de aynı kuralları kullanıyor.
- **Güvenli varsayılanlar:** `JWT_SECRET` tanımlı değilse API başlamaz. Başka kullanıcıya ait kaynaklar `404` döner, yani varlıkları sızdırılmaz. Girdiler bağımlılıksız küçük bir doğrulama katmanından geçer; takvimde olmayan tarihler bile reddedilir.
- **Bağımlılık disiplini:** Arayüzde React Router ve Axios dışında çalışma zamanı bağımlılığı yok. Grafikler, modal ve form bileşenleri projeye özel ve küçük.
- **Erişilebilirlik:** Metin renklerinin kontrastı WCAG AA eşiğini geçer. Modaller odağı içeride tutar ve kapanınca odağı geri verir. Grafikler klavyeyle gezilebilir ve ekran okuyucular için tablo karşılığı bulunur. Gelir ve gider yalnızca renkle değil, konumla da ayrılır (kırmızı-yeşil renk körlüğü için).

## Testler

```bash
cd budget-api
npm test
```

- `tests/debt.service.test.js`: Kredi ve kart simülasyonu, ödeme dağılımı, kuruş yuvarlama.
- `tests/api.test.js`: Uçtan uca akışlar, ayrı bir test veritabanında. Kapsadıkları:
  - kimlik doğrulama ve girdi doğrulama
  - işlem ve cüzdan bakiyesi senkronizasyonu (cüzdan veya tür değişimi ve silme dahil)
  - borç ödemesinin sınırları ve atomikliği
  - aylık özet
  - kullanıcılar arası veri izolasyonu

Arayüz için `cd budget-web && npm run build` üretim derlemesi alır.
