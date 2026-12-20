# Budget Tracker API

Express 5, Prisma 6 (SQLite) ve JWT ile yazılmış REST API. Başarılı yanıtlar doğrudan JSON nesnesi veya dizisi döner; hatalar `{ "error": "mesaj", "details"?: ... }` biçimindedir.

## Kurulum

```bash
cd budget-api
npm install                 # postinstall: prisma generate
cp .env.example .env        # JWT_SECRET'ı doldurun (en az 16 karakter)
npm run prisma:deploy       # migration'ları uygular
npm run seed                # kategoriler + demo hesabı
npm run dev                 # http://localhost:5000
```

| Değişken | Zorunlu | Açıklama |
|---|---|---|
| `DATABASE_URL` | evet | SQLite yolu, `prisma/` klasörüne göredir: `file:./dev.db` |
| `JWT_SECRET` | evet | En az 16 karakter. Tanımlı değilse uygulama başlamaz |
| `PORT` | hayır | Varsayılan `5000` |
| `CORS_ORIGIN` | hayır | Virgülle ayrılmış izinli origin listesi. Varsayılan `http://localhost:3000` |

| Script | Ne yapar |
|---|---|
| `npm run dev` | `node --watch` ile geliştirme sunucusu |
| `npm start` | Üretim sunucusu |
| `npm test` | Birim testleri ve uçtan uca API testleri (ayrı `prisma/test.db` kullanır) |
| `npm run seed` | Varsayılan kategorileri ekler, demo hesabını sıfırdan kurar |
| `npm run prisma:deploy` / `prisma:migrate` | Migration uygular / yeni migration oluşturur |

## Demo hesabı

`npm run seed` her çalıştırıldığında `demo@budgettracker.app` / `demo12345` hesabını silip yeniden oluşturur: bugünden geriye 6 aylık yaklaşık 140 işlem, 3 cüzdan ve biri kapanmış 3 borç. Veri sabit tohumlu bir rastgele üreteçle üretildiği için her kurulumda aynıdır; tarihler çalıştırıldığı güne göre kayar. Cüzdan bakiyeleri ve borç ödemelerinin faiz/anapara dağılımı uygulamanın kendi kurallarıyla hesaplanır.

## Endpoint'ler

`/auth` dışındaki tüm yollar `Authorization: Bearer <token>` başlığı ister.

| Method | Yol | Açıklama |
|---|---|---|
| POST | `/auth/register` | `{ email, password }` → `201 { id, email }`. Şifre en az 8 karakter |
| POST | `/auth/login` | `{ email, password }` → `{ token, user }`. Token 7 gün geçerli |
| GET | `/api/categories` | Ortak kategori listesi (ada göre sıralı) |
| POST | `/api/categories` | `{ name }`. Ad büyük/küçük harf duyarsız benzersizdir (aksi `409`) |
| PUT / DELETE | `/api/categories/:id` | Bağlı işlem varsa silme `409` döner |
| GET | `/api/records` | Filtreler: `year`, `month`, `type`, `categoryId`, `walletId`, `q` (notta arama), `limit` |
| POST | `/api/records` | `{ type: income\|expense, amount, date: YYYY-MM-DD, categoryId, walletId?, note? }` |
| GET / PUT / DELETE | `/api/records/:id` | Güncelleme kısmidir (yalnızca gönderilen alanlar değişir) |
| GET / POST | `/api/wallets` | `{ name, type: cash\|bank_account\|credit_card, balance? }` |
| PUT / DELETE | `/api/wallets/:id` | Silinen cüzdanın işlem ve borç bağlantısı `null` olur |
| GET / POST | `/api/debts` | `loan` için `termMonths` zorunlu; `credit_card` için `minPaymentRate` isteğe bağlı |
| GET / DELETE | `/api/debts/:id` | `GET` ödeme geçmişini de döner; `DELETE` ödemeleriyle birlikte siler |
| POST | `/api/debts/:id/payments` | `{ amount, walletId? }` → `201 { payment, debt, newBalance, capped }` |
| POST | `/api/debts/:id/simulate` | `{ monthlyPayment? }` → aylık ödeme planı |
| GET | `/api/summary/monthly` | `?year=&month=` → `{ totalIncome, totalExpense, balance, recordCount, byCategory[] }` |

Oranlar kesir olarak gönderilir: `interestRate: 0.0349` aylık %3,49, `minPaymentRate: 0.2` %20 demektir.

## İş kuralları

- **Cüzdan bakiyesi:** Gelir cüzdana `+tutar`, gider `−tutar` olarak yansır. İşlem ekleme, güncelleme ve silme bakiye değişikliğiyle birlikte tek bir `prisma.$transaction` içinde yapılır; güncellemede eski etki geri alınıp yenisi uygulanır (tutar, tür veya cüzdan değişse de). Herhangi bir adım başarısız olursa hiçbir şey değişmez.
- **Borç ödemesi:** Kredide ödeme önce o ayın faizini, kalanı anaparayı karşılar; kredi kartında doğrudan bakiyeden düşer. Kalan borçtan büyük ödeme kalan tutarla sınırlanır ve yanıtta `capped: true` döner. Kapanmış borca ödeme `409` verir. Ödeme, istekteki `walletId` ya da borca bağlı cüzdandan düşülür; ödeme kaydı, borç bakiyesi ve cüzdan bakiyesi atomik olarak güncellenir.
- **Simülasyon:** Her ay `bakiye × aylık oran` kadar faiz işler (kuruşa yuvarlanır). Kredide `monthlyPayment` verilmezse kalan vade için annüite taksiti kullanılır (kuruşa yukarı yuvarlanır, böylece vade içinde kapanır). Kredi kartında verilmezse asgari ödeme oranı (yoksa %20) kullanılır. Ödeme faizi karşılamıyorsa `payoffPossible: false` ve `minimumRequiredPayment` döner. Simülasyon en fazla 600 ay sürer.
- **Tarihler:** `YYYY-MM-DD` olarak alınır, UTC gece yarısı saklanır. Takvimde olmayan günler (ör. `2026-02-30`) reddedilir. Aylık filtreler UTC'ye göre `[ay başı, sonraki ay başı)` aralığıdır.
- **Durum kodları:** Geçersiz girdi `400`, oturum yok veya geçersiz `401`, kayıt yok ya da başka kullanıcıya ait `404`, çakışma `409`. Başka kullanıcının kaynaklarına erişim her zaman `404` döner; kaynağın varlığı sızdırılmaz.
