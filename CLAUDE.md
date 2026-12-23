# Autonomous Operations Agent (Flagship 2) — ops-agent

An LLM agent that runs real operational workflows across external APIs (GitHub, Slack first): it plans, calls typed
tools, pauses for human approval on risky actions, retries failures, resumes after a crash, and keeps a full audit log.
Target roles: Backend / Forward Deployed / Founding Engineer. Built in the user's strongest stack (Node/TS).

## Stack (decided 2026-12-23)
TypeScript on Node 26 (ESM, `NodeNext`, strict), Fastify 5, PostgreSQL 17 + Drizzle ORM (postgres.js driver,
drizzle-kit migrations committed in `drizzle/`), Redis 7 + BullMQ 6, zod (env + schemas), pino logs, Vitest against
real Postgres + Redis, Docker Compose (host ports 5433/6380/3000 so it runs next to Flagship 1), GitHub Actions.
LLM: free providers (Groq / Gemini tool calling) for development; Claude only for final eval runs the user approves.
Own agent loop (no LangGraph). Dashboard server-rendered first; Next.js only if time allows.

Decision record: `docs/OpsPilot_Claude.md` is an alternative spec (Python / FastAPI / LangGraph / MCP, mock billing
dispute). We build the TypeScript stack above and borrow its engineering rigor: explicit run state machine, approvals
bound to a hash of the exact proposal, idempotency keys persisted before any mutation, reconcile-before-retry for
ambiguous results, scenario-based eval set, retrieved text is evidence only (never instructions), permissions enforced
in code not prompts.

Status: **M1 skeleton ✅ (2026-12-23)**, pushed to github.com/Dhanraj30/ops-agent, CI green (test + docker jobs). 11 tests. Image 451 MB. Container start → listening 167 ms. Heartbeat job
enqueue → pickup p50 2 ms (20 jobs). `/ready` p50 1.5 ms (50 curl requests through Docker Desktop).

## Conventions
- `buildApp(config)` is a pure function of config; resources hang off Fastify decorators (`app.db`, `app.redis`,
  `app.heartbeatQueue`), released in `onClose`. Tests build their own instance against `ops_agent_test`
  (`tests/global-setup.ts` creates it + migrates; refuses a DB name not ending in `_test`).
- Schema lives in `src/db/schema.ts`; `npm run db:generate` writes SQL to `drizzle/`; CI fails if the schema has
  drift the migrations do not cover (`db:generate && git diff --exit-code -- drizzle`).
- Every BullMQ Queue/Worker gets its own ioredis connection with `maxRetriesPerRequest: null`.
- `/health` = liveness (no dependencies). `/ready` = Postgres + Redis probes with latency, 503 when degraded.
- `.env` is read natively (`process.loadEnvFile`), never committed; `.env.example` documents every variable.
- Only measured numbers in README / notes / resume. Measure before and after any change meant to improve something.
- Ask before anything that costs money (Claude API, cloud) and before installing global tools. Never print secrets.

## Milestones (each ships something runnable with tests)
1. ✅ Skeleton: API + Postgres + Redis in Compose, migrations, durable ping job through a separate worker, CI.
2. Tool layer: typed GitHub + Slack tools (zod schemas → JSON Schema for the model), per-tool timeouts,
   idempotency keys for mutating tools, recorded fixtures for tests.
3. Agent loop: plan → tool call → observe → repeat; max steps; token/cost accounting per run; provider adapter.
4. Workflow engine: runs as durable BullMQ jobs; retries with backoff; resume from the last persisted step after a
   worker crash (kill -9 test).
5. Human-in-the-loop: risky tools return `pending_approval`; approval bound to proposal hash; approve/reject API.
6. Audit + observability: steps / tool_calls / approvals tables, redaction, metrics (success rate, steps, latency, cost).
7. Dashboard (server-rendered), eval of 2–3 workflows, deploy, recorded demo.

## Project learning notes (required, every session)
Notes live in `../learning/ai-engineering/project-learning/ops-agent/` (not in this repo).
- Claude writes all the code; the user learns from the notes, so notes are the primary teaching surface.
- Explain each new concept briefly before using it (what, why, alternatives).
- After every step that introduces something new: write/update `NN-<topic>.md` from `_TEMPLATE.md` with file:line
  links into this repo, trade-offs, bugs, measured results, interview Q&A, open questions. Then tick the checklist,
  update the resume point and add a session-log row in that folder's `README.md`.

## Resume bullet (fill in ONLY with measured numbers)
"Built an autonomous ops agent (TypeScript, LLM tool calling, BullMQ) running __ workflows across __ APIs with human
approvals, retries and full audit logs; __% run success rate."
