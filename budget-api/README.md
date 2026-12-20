# Budget Tracker API

Express 5 + Prisma 6 (SQLite) + JWT. Tüm yanıtlar `{ success, data, message?, meta? }`, hatalar `{ success:false, error }` formatındadır.

## Kurulum

```bash
cd budget-api
npm install
cp .env.example .env        # JWT_SECRET'ı doldurun (min 16 karakter)
npm run prisma:deploy       # migration'ları uygular (geliştirmede: npm run prisma:migrate)
npm run prisma:generate
npm run dev                 # http://localhost:5000
npm test                    # birim + uçtan uca testler (ayrı prisma/test.db kullanır)
```

| Değişken | Zorunlu | Açıklama |
|---|---|---|
| `DATABASE_URL` | evet | SQLite, `prisma/` klasörüne göre: `file:./dev.db` |
| `JWT_SECRET` | evet | En az 16 karakter. Yoksa uygulama başlamaz (fallback yok) |
| `PORT` | hayır | Varsayılan 5000 |
| `CORS_ORIGIN` | hayır | Virgülle ayrılmış origin listesi (varsayılan `http://localhost:3000`) |

Scriptler: `start`, `dev` (node --watch), `prisma:generate`, `prisma:migrate`, `prisma:deploy`, `test`.

## Endpoint'ler

`/auth` dışındaki her şey `Authorization: Bearer <token>` ister.

| Method | Yol | Açıklama |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | Kayıt (varsayılan kategoriler eklenir) / giriş → `{token,user}` |
| GET/POST | `/api/categories` | Kullanıcıya özel kategoriler |
| PUT/DELETE | `/api/categories/:id` | Bağlı kayıt varsa silme 409 |
| GET | `/api/records` | Filtre: `year, month, type, categoryId, walletId, limit, offset` |
| POST | `/api/records` | `{type, amount, date, categoryId, walletId?, note?}` |
| GET/PUT/DELETE | `/api/records/:id` | Güncelleme kısmidir (partial) |
| GET/POST | `/api/wallets` | `{name, type: cash\|bank_account\|credit_card, balance?}` |
| GET/PUT/DELETE | `/api/wallets/:id` | |
| GET/POST | `/api/debts` | `loan` için `termMonths`, `credit_card` için `minPaymentRate` zorunlu |
| GET/DELETE | `/api/debts/:id` | GET ödeme geçmişini de döner |
| POST | `/api/debts/:id/payments` | `{amount, walletId?, paidAt?}` |
| POST | `/api/debts/:id/simulate` | `{monthlyPayment?}` |
| GET | `/api/summary/monthly?year=&month=` | Gelir, gider, net, kategori dağılımı, cüzdan/borç toplamları |

## İş kuralları

- **Bakiye:** `income` cüzdana `+tutar`, `expense` `−tutar`. Ekleme/güncelleme/silme tek `prisma.$transaction` içinde; güncellemede eski etki geri alınır, yenisi uygulanır (cüzdan, tip, tutar değişimi dahil). Hata olursa hiçbir şey değişmez.
- **Borç ödemesi:** tutar `> 0` ve `≤ kalan borç` olmalı (aksi 400); borç kapanınca yeni ödeme 400. Cüzdan = istekteki `walletId` ya da borca bağlı `walletId`; varsa bakiyesi düşer. `DebtPayment` + `Debt.currentBalance` + `Wallet.balance` atomiktir. `currentBalance` ödemeyle tutar kadar azalır (faiz tahakkuku yalnızca simülasyonda modellenir).
- **Simülasyon:** aylık faiz `bakiye × interestRate` (kuruşa yuvarlı). Kredi: annüite `P·r/(1−(1+r)^−n)` (`r=0` → `P/n`), son taksit yuvarlama farkını kapatır. Kredi kartı: ödeme `max(bakiye×asgariOran, faiz+0,01)`. Ödeme faizi karşılamıyorsa `payoffPossible:false`; her durumda en çok 600 ay.
- **Aylık özet:** aylar UTC'ye göre `[ay başı, sonraki ay başı)` aralığıdır; tarihler `YYYY-MM-DD` olarak UTC gece yarısı saklanır.
- **Doğrulama:** geçersiz ID/tutar/tip/tarih → 400, başkasının/olmayan kaynak → 404, token yok/geçersiz → 401, çakışma → 409.
