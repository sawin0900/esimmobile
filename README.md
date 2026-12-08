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
