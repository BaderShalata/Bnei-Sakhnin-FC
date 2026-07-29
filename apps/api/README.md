# apps/api — NestJS backend

**Built.** Phases 1 and 2 are running; ticketing, commerce and community are not started.

Modular monolith: one deployable, strict internal modules with published interfaces.
NestJS + TypeScript strict + Prisma + PostgreSQL + Redis. See `docs/ARCHITECTURE.md` §3 for
the module map and why this is not microservices.

BullMQ is in the architecture and **not in use yet** — the transactional outbox relay, the
scheduled-article publisher and the abandoned-upload sweeper are in-process polling loops.

## Running it

```bash
docker compose -f ../../infrastructure/docker/docker-compose.yml up -d
cp .env.example .env          # then fill in JWT_SECRET
npm run prisma:deploy -w @sakhnin/api
npm run db:verify -w @sakhnin/api      # asserts the objects Prisma cannot see
npm run db:seed -w @sakhnin/api        # roles and permissions; creates no users
npm run dev -w @sakhnin/api
```

`db:seed` deliberately creates no accounts. Make one:

```bash
ADMIN_PASSWORD="$(openssl rand -base64 24)" \
  npm run create-admin -w @sakhnin/api -- --email you@club.test --role super_admin
```

API docs are at `/api/docs` in every environment except production, where they are not
served — the schema is a map of the attack surface.

## Before touching ticketing

The three areas carrying real correctness risk — seat concurrency, payment integrity,
ticket authenticity — are designed in `docs/ARCHITECTURE.md` §7. Read that first.
