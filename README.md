# eSIM Mobile

Интернет-магазин туристических eSIM.

Монорепо: Next.js 15 (frontend) + Fastify (API) + Prisma/PostgreSQL.

## Запуск

```bash
pnpm install
# скопируйте .env.example в .env и заполните
pnpm --filter api dev
pnpm --filter web dev
```

## Черновой режим

Интерфейс помечает сайт как черновик, юридические страницы и контакты — как
неподтверждённые, а действия покупки отключены. Для поисковых роботов включён
запрет индексации; `robots.txt` не является контролем доступа.

Парольная защита на уровне приложения не включена. Next.js проксирует `/api/*`
к отдельному Fastify API; текущий `apps/api/src/index.ts` по умолчанию привязывает
его к `127.0.0.1`. В репозитории нет полной конфигурации reverse proxy или
deployment, подтверждающей, что страницы и служебные endpoints корректно
ограничены в production. Не считайте этот черновик закрытым. Перед публикацией
проверьте сетевые правила и reverse proxy, сохранив необходимые служебные и
health endpoints.

Интеграционный код каталога, Pally checkout/postback и FoxReload fulfillment
присутствует в репозитории, но пользовательский checkout и серверное создание
счетов отключены флагами `NEXT_PUBLIC_CHECKOUT_ENABLED=false` и
`PALLY_CHECKOUT_ENABLED=false`. Не включайте их и не вызывайте внутренний
fulfillment endpoint до отдельной проверки merchant approval, callback URL,
секретов, ключа шифрования, миграций и безопасного расписания worker: обработка
оплаченного заказа может списать средства с баланса FoxReload.

Восстановление пароля требует действующих SMTP-настроек (`SMTP_HOST`,
`SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`). В `.env.example` секреты намеренно
оставлены пустыми; реальные ключи и пароли нельзя коммитить.

Не вводите реальные персональные данные в прототип регистрации, пока данные
продавца и юридические документы не подтверждены и не опубликованы. Указанный
в проекте email также необходимо проверить до публичного запуска.

## Перед запуском в production

Проверяйте обязательные условия и безопасные ограничения по чек-листу
[`docs/production-readiness.md`](docs/production-readiness.md). Он не является
разрешением на развёртывание или включение платежей.

## Prisma Client

API build and tests generate Prisma Client from the root `prisma/schema.prisma`.
The generator takes an exclusive `apps/api/.tmp-prisma.lock`; it does not
automatically remove an existing lock. Each run uses its own
`apps/api/.tmp-prisma-<pid>-<token>` directory and removes only the directory
it created.

If generation was interrupted and the lock remains, first make sure no
generation is running. On Windows, from `apps/api`, inspect matching Node
processes:

```powershell
Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
  Where-Object { $_.CommandLine -and $_.CommandLine -match 'generate-prisma-client\.js|prisma[/\\].*generate' } |
  Select-Object ProcessId, CommandLine
```

On Linux, from `apps/api`, inspect matching processes:

```bash
ps -eo pid=,args= | grep -E '[g]enerate-prisma-client\.js|[p]risma[^ ]* .*generate'
```

If either command shows a matching process, wait for it to finish; do not
remove the lock. Only when no generation process is running, remove the exact
lock file manually:

```powershell
Remove-Item -LiteralPath .\.tmp-prisma.lock
```

```bash
rm -- ./.tmp-prisma.lock
```

An interrupted run may also leave a `.tmp-prisma-<pid>-<token>` directory.
After confirming no generation process is running, inspect a specific leftover
directory before removing it. Do not use a wildcard for deletion, and do not
remove it if it contains unexpected files.


## Admin panel

The read-only admin control center is available at `/admin` for server-allowlisted accounts. See [docs/admin-panel.md](docs/admin-panel.md) for access setup, visible data, and the safety boundary.

## SMTP and password recovery

Configure `APP_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and
`SMTP_FROM` only in the server-side environment. `APP_URL` must be the public
site URL used in reset links. Port `465` uses implicit TLS; other ports use
Nodemailer's non-implicit-TLS mode (typically STARTTLS on `587`). Keep all
credentials out of Git, logs, issue reports, and client-side variables.

Before enabling password recovery for users, configure the sending domain with
the provider's exact SPF and DKIM records, then publish a DMARC policy and
verify that the provider reports SPF/DKIM alignment for the `From` domain.
Send a test only to a controlled mailbox owned by the team. Confirm delivery,
the visible sender, link domain, one-hour expiration, single-use behavior, and
session revocation after reset. Do not test with customer addresses or real
production accounts; use a staging account and mailbox when validating the full
flow.
