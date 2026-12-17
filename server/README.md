# Серверная часть (ЮKassa)

Кладётся на Beget вручную, файловым менеджером.

| файл | куда |
|---|---|
| `private/bootstrap.php` | `/home/o/opal6mai/opal6mai.beget.tech/private/` |
| `private/config.php` (из config.example.php) | туда же |
| `public/api/create.php` | `public_html/api/` |
| `public/api/status.php` | `public_html/api/` |
| `public/api/webhook.php` | `public_html/api/` |
| `public/api/gift.php` | `public_html/api/` |

`private/` лежит ВЫШЕ `public_html` — из браузера недоступна.
База `orders.sqlite` создаётся сама в `private/`.
Вебхук в кабинете ЮKassa: `https://storygift.ru/api/webhook.php` (события payment.succeeded, payment.canceled).
