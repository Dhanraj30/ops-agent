# ops-agent — Autonomous Operations Agent

An LLM agent that runs bounded operational workflows across real APIs (GitHub, Slack): it plans, calls typed tools,
pauses for human approval before risky actions, retries transient failures, resumes after a crash, and keeps a full
audit log of every step.

> Built milestone by milestone. Every number in this README was measured on the stated setup; nothing is estimated.

**Status:** Milestone 1 (skeleton) ✅ · 2026-12-23

## Stack

TypeScript (Node 26, ESM) · Fastify 5 · PostgreSQL 17 + Drizzle ORM · Redis 7 + BullMQ 6 · zod · pino · Vitest ·
Docker Compose · GitHub Actions

## Architecture (Milestone 1)

```mermaid
flowchart LR
    client["Client<br/>curl · dashboard (M7)"]

    subgraph api["API process · Fastify (src/server.ts)"]
        direction TB
        cfg["zod config · request ids<br/>pino logs"] --> routes["/health · /ready<br/>POST /jobs/ping · GET /jobs/:id"]
    end

    subgraph stores["State"]
        direction TB
        pg[("PostgreSQL 17<br/>runs · __drizzle_migrations")]
        redis[("Redis 7<br/>BullMQ queue · job state")]
    end

    subgraph worker["Worker process (src/worker.ts)"]
        direction TB
        w["BullMQ Worker<br/>heartbeat · concurrency 5<br/>attempts 3 · exp. backoff"]
    end

    migrate["migrate (one-shot)<br/>drizzle/*.sql"] -. "runs before api + worker" .-> pg

    client -- "HTTP" --> routes
    routes -- "select 1 (readiness)" --> pg
    routes -- "add job · PING · getJob" --> redis
    redis -- "blocked wait → pickup" --> w
    w -- "return value" --> redis
```

Two processes, two stores. The API never does the work: it enqueues and answers `202`. The worker is its own process so
it can scale, fail and (from Milestone 4) be killed and resumed independently.

## Run locally

```bash
cp .env.example .env            # host ports 5433 / 6380 / 3000 (no clash with a default Postgres/Redis)
docker compose up -d --build    # db, redis, one-shot migrate, api, worker
curl localhost:3000/ready       # {"status":"ready","checks":{"db":{...},"redis":{...}}}
curl -X POST localhost:3000/jobs/ping          # 202 {"id":"1",...}
curl localhost:3000/jobs/1                     # {"state":"completed","result":{"pong":true,...}}
```

Develop on the host with containers only for the stores:

```bash
docker compose up -d db redis
npm install
npm run db:migrate              # apply ./drizzle to DATABASE_URL
npm run dev                     # API with reload       (tsx watch src/server.ts)
npm run dev:worker              # worker with reload    (tsx watch src/worker.ts)
npm run check                   # typecheck + lint + tests (tests create ops_agent_test themselves)
```

## Layout

```
src/
  config.ts          zod-validated environment, native .env loading
  app.ts             buildApp(config): Fastify instance with db / redis / queue decorators
  server.ts          API process entry (graceful shutdown)
  worker.ts          BullMQ worker process entry
  db/schema.ts       Drizzle schema (source of truth for migrations)
  db/client.ts       postgres.js pool + Drizzle
  db/migrate.ts      applies ./drizzle (boot-safe, idempotent)
  queue/             Redis connection factory, heartbeat queue + worker
  routes/            /health, /ready, /jobs
drizzle/             generated SQL migrations + snapshots (committed)
tests/               Vitest against real Postgres + Redis
```

## Milestones

1. ✅ Skeleton: API + Postgres + Redis in Compose, migrations, durable ping job through a worker, tests, CI.
2. Tool layer: typed GitHub + Slack tools with zod schemas, timeouts, idempotency keys.
3. Agent loop: plan → tool call → observe → repeat; step limits; cost tracking per run.
4. Workflow engine: durable BullMQ jobs, retries with backoff, resume after crash.
5. Human-in-the-loop: risky actions pause as pending approval bound to a proposal hash; approve/reject.
6. Audit + observability: every step, tool call, input/output and approval stored and viewable; metrics.
7. Dashboard, eval of 2–3 real workflows (success rate, steps, latency, cost), deploy, recorded demo.

## Measured so far (Milestone 1, Apple Silicon laptop, Docker Desktop)

| What | Result |
|---|---|
| Test suite (4 files, 11 tests, real Postgres + Redis) | 1.4 s |
| Runtime image (`node:26-slim`, prod deps only) | 451 MB |
| API container start → listening | 167 ms |
| Heartbeat job: enqueue → worker pickup (20 jobs) | p50 2 ms, max 6 ms |
| `GET /ready` (Postgres `select 1` + Redis `PING`), 50 requests via curl | p50 1.5 ms, p95 3.1 ms |
