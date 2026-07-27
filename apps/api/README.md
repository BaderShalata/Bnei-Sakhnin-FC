# apps/api — NestJS backend

**Phase 1.** Not yet implemented.

Modular monolith: one deployable, strict internal modules with published interfaces.
NestJS + TypeScript strict + Prisma + PostgreSQL + Redis + BullMQ.
See `docs/ARCHITECTURE.md` §3 for the module map and why this is not microservices.

The three areas carrying real correctness risk — seat concurrency, payment integrity, ticket
authenticity — are designed in §7. Read that before touching ticketing.
