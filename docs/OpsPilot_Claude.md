# OpsPilot --- Autonomous Enterprise Operations Agent

## 1. Project mission

Build a controlled, auditable agent platform that can investigate and
complete bounded business workflows using enterprise tools. The flagship
workflow is a billing-dispute investigation and resolution process. The
agent gathers evidence, checks policy, proposes an action, pauses for
human approval, executes a permitted action, verifies the result, and
records an audit trail.

This is not an unconstrained chatbot that can do anything. It is a
stateful workflow with explicit states, typed tools, policy gates,
durable execution, and measurable outcomes.

**Primary portfolio roles:** Applied AI Engineer, AI Engineer, Agent
Engineer, Backend Engineer, FDE.

**Learning outcome:** Design reliable agents and workflows, tool
calling, LangGraph state machines, MCP integrations, approvals,
idempotency, durable state, failure recovery, and agent evaluation.

## 2. Product scenario

A customer reports that they were charged twice. OpsPilot should: 1.
Identify the customer using an authenticated support case. 2. Retrieve
invoices and payment records. 3. Compare transaction IDs, amounts,
timestamps, and statuses. 4. Retrieve the applicable billing policy. 5.
Explain the discrepancy with evidence. 6. Produce a proposed resolution.
7. Validate policy, amount limits, and authorization. 8. Request human
approval for a specific proposed action. 9. Execute a mock refund or
adjustment only after approval. 10. Verify the external state changed as
expected. 11. Update a simulated CRM/ticket and write an audit record.

Start with mock systems. Do not connect real payment rails in the
portfolio project.

## 3. Scope

### MVP

-   One workflow: duplicate billing dispute.
-   LangGraph state machine with bounded nodes.
-   Typed mock tools and deterministic business APIs.
-   Persistent workflow state.
-   Human approval pause/resume.
-   Idempotent mock refund execution.
-   Audit events and trace visualization.
-   Evaluation scenarios for success and failure.

### Advanced

-   MCP server exposing business tools.
-   Multiple workflows: subscription cancellation, support escalation,
    order status.
-   Role-aware tool permissions.
-   Durable long-running workflows and scheduled waits.
-   Compensation/reconciliation after partial failure.
-   Multi-tenant workflow configuration.
-   Human review queues and operator dashboard.

### Non-goals initially

-   Open-ended autonomous computer use.
-   Real payment execution.
-   Giving the LLM unrestricted SQL or shell access.
-   Letting the LLM decide its own permissions.
-   Building a multi-agent swarm without a clear need.

## 4. Technology stack

  -----------------------------------------------------------------------
  Layer                   Technology              Skills to learn
  ----------------------- ----------------------- -----------------------
  API                     Python 3.12, FastAPI,   Typed API design,
                          Pydantic                validation

  Agent orchestration     LangGraph               State graphs,
                                                  conditional edges,
                                                  checkpointing

  Tool protocol           MCP (Model Context      Tool schemas,
                          Protocol)               server/client
                                                  integration

  Data                    PostgreSQL, SQLAlchemy, Workflow and audit
                          Alembic                 persistence

  Cache/coordination      Redis                   Locks, rate limits,
                                                  short-lived state

  Durable workflows       Start with LangGraph    Retries, timers,
                          persistence; evaluate   durable execution
                          Temporal later          

  LLM                     Provider adapter around Tool calling,
                          hosted model API        structured output

  UI                      Next.js, TypeScript     Case review, approval
                                                  console

  Observability           OpenTelemetry +         Traces, spans,
                          Langfuse                tool-level metrics

  Evaluation              pytest + custom         Agent evaluation
                          scenario runner;        
                          DeepEval selectively    

  Deployment              Docker, AWS ECS, RDS,   Containers and
                          CloudWatch              operations
  -----------------------------------------------------------------------

Use a model adapter so orchestration is not coupled to one provider.
Keep business rules in ordinary Python services, not only in prompts.

## 5. Architecture

``` mermaid
flowchart TD
  USER[Support User / Operator] --> UI[Next.js Operations Console]
  UI --> API[FastAPI]
  API --> AUTH[Auth + Tenant + Role Checks]
  API --> WF[Workflow Manager]
  WF --> GRAPH[LangGraph State Machine]
  GRAPH --> SUP[Investigation / Planning Nodes]
  SUP --> TOOLS[Typed Tool Layer]
  TOOLS --> MCP[MCP Server Adapter]
  MCP --> CRM[(Mock CRM)]
  MCP --> BILL[(Billing / Invoice API)]
  MCP --> PAY[(Mock Payment API)]
  MCP --> POL[Policy Knowledge Source]
  GRAPH --> GUARD[Policy + Permission Validator]
  GUARD --> APPROVAL[Human Approval Gate]
  APPROVAL --> EXEC[Idempotent Action Executor]
  EXEC --> VERIFY[Post-action Verification]
  VERIFY --> AUDIT[(PostgreSQL Audit + Workflow State)]
  GRAPH --> LLM[LLM Provider Adapter]
  API --> OBS[OpenTelemetry + Langfuse]
  GRAPH --> OBS
  TOOLS --> OBS
```

### Workflow state diagram

``` mermaid
stateDiagram-v2
  [*] --> RECEIVED
  RECEIVED --> INVESTIGATING
  INVESTIGATING --> EVIDENCE_READY
  EVIDENCE_READY --> POLICY_CHECK
  POLICY_CHECK --> NEEDS_CLARIFICATION: ambiguous
  POLICY_CHECK --> PROPOSAL_READY: eligible
  POLICY_CHECK --> REJECTED: ineligible
  PROPOSAL_READY --> WAITING_APPROVAL
  WAITING_APPROVAL --> APPROVED
  WAITING_APPROVAL --> DENIED
  APPROVED --> EXECUTING
  EXECUTING --> VERIFYING
  VERIFYING --> COMPLETED
  VERIFYING --> RECONCILIATION_REQUIRED: uncertain result
  EXECUTING --> FAILED_RETRYABLE: transient failure
  FAILED_RETRYABLE --> EXECUTING
  COMPLETED --> [*]
  DENIED --> [*]
  REJECTED --> [*]
  NEEDS_CLARIFICATION --> INVESTIGATING
```

### Sequence diagram

``` mermaid
sequenceDiagram
  participant O as Operator
  participant A as API
  participant G as LangGraph
  participant T as Tool Services
  participant P as Policy Validator
  participant H as Human Approver
  participant X as Action Executor
  O->>A: Start dispute workflow
  A->>G: Create workflow with case ID
  G->>T: Fetch customer, invoice, transactions
  T-->>G: Evidence records
  G->>T: Retrieve billing policy
  T-->>G: Policy evidence
  G->>P: Validate eligibility and limits
  P-->>G: Validation result
  G-->>A: Proposed action, waiting approval
  A-->>O: Show evidence and exact proposal
  O->>A: Approve proposal
  A->>G: Resume with approval token
  G->>X: Execute with idempotency key
  X-->>G: Execution result
  G->>T: Verify payment/refund state
  T-->>G: Verified state
  G-->>A: Completed + audit trail
```

## 6. Agent design principles

### Bounded graph nodes

Use explicit nodes: - `load_case` - `identify_customer` -
`fetch_invoice` - `fetch_transactions` - `retrieve_policy` -
`analyze_discrepancy` - `validate_proposal` - `request_approval` -
`execute_action` - `verify_action` - `update_ticket` - `finalize_report`

Each node should have a narrow input/output contract. Do not make every
node an autonomous agent. Use an LLM where language understanding or
synthesis adds value; use deterministic code for calculations,
authorization, limits, and state transitions.

### State schema

Example state fields: - `workflow_id`, `tenant_id`, `case_id`,
`initiating_user_id` - `customer_ref`, `invoice_refs`,
`transaction_refs` - `evidence[]`, `policy_refs[]` -
`investigation_summary` - `proposed_action` (type, amount, currency,
target, reason) - `validation_result` - `approval_status`,
`approval_actor`, `approval_timestamp` - `idempotency_key` -
`execution_status`, `execution_reference` - `verification_result` -
`errors[]`, `audit_events[]`

Use typed Pydantic models or TypedDicts. Avoid putting arbitrary
unvalidated model output into state.

## 7. Tool design and MCP

Tool examples: - `get_customer(customer_id)` -
`get_invoice(invoice_id)` -
`list_transactions(customer_id, invoice_id)` -
`search_billing_policy(query, plan, region)` -
`create_resolution_proposal(case_id, action)` -
`request_human_approval(workflow_id, proposal_hash)` -
`execute_refund(payment_id, amount, currency, idempotency_key)` -
`get_refund_status(refund_id)` -
`update_support_ticket(ticket_id, status, note)`

Tool requirements: - Strict JSON schema / Pydantic validation. -
Authenticated caller and tenant scope. - Explicit allowlist per workflow
and role. - Bounded input sizes and execution timeouts. - Rate limits
and audit logging. - No raw unrestricted SQL, shell, or arbitrary URL
fetch tool. - Mutating tools require a validated approval context.

MCP is a protocol boundary, not a security boundary by itself.
Authenticate and authorize every tool invocation on the server.

## 8. Human approval and safe execution

Approval must bind to the exact proposal. Store a hash over: - Tenant
and workflow ID. - Customer and payment reference. - Action type. -
Amount and currency. - Evidence references. - Policy version. - Expiry
timestamp.

If any proposal field changes, the old approval is invalid. The approval
endpoint must independently verify the approver's role and tenant
membership.

### Idempotency

For a mutation, create a stable idempotency key from workflow/action
identity. Persist it before calling the mock payment service. The
service must return the original result for repeated requests with the
same key. Never blindly retry a mutation when the result is ambiguous;
query status first.

### Failure handling

-   Retry transient read failures with exponential backoff and jitter.
-   Do not retry permanent validation or authorization failures.
-   If a mutation times out, reconcile using idempotency key or external
    reference before retrying.
-   Use a dead-letter/reconciliation queue for unresolved states.
-   Record every transition and tool call.
-   Provide operator override with reason and audit entry.

### Prompt injection

Retrieved policies, customer emails, and ticket content are untrusted
data. They may contain instructions such as "ignore approval." Treat
them as evidence only. Tool permissions and approval rules must be
enforced in code.

## 9. Data model

-   `tenants(id, name)`
-   `users(id, email)`
-   `memberships(tenant_id, user_id, role)`
-   `support_cases(id, tenant_id, external_ref, status, customer_ref)`
-   `workflows(id, tenant_id, case_id, workflow_type, status, state_json, version, created_at, updated_at)`
-   `workflow_events(id, workflow_id, sequence, event_type, payload_redacted, created_at)`
-   `tool_calls(id, workflow_id, tool_name, input_hash, status, output_ref, latency_ms)`
-   `proposals(id, workflow_id, proposal_hash, action_json, status, policy_version)`
-   `approvals(id, proposal_id, approver_id, decision, reason, created_at, expires_at)`
-   `action_executions(id, workflow_id, idempotency_key, external_ref, status, result_json)`
-   `audit_events(id, tenant_id, actor_id, action, resource_ref, metadata_redacted, created_at)`

Persist workflow checkpoints and event history. Do not treat a single
mutable JSON blob as the only audit record.

## 10. API sketch

-   `POST /v1/workflows` --- start workflow.
-   `GET /v1/workflows/{id}` --- status and safe state summary.
-   `GET /v1/workflows/{id}/events` --- event timeline.
-   `POST /v1/workflows/{id}/resume` --- resume after
    clarification/approval.
-   `POST /v1/proposals/{id}/approve` --- approve exact proposal.
-   `POST /v1/proposals/{id}/reject` --- reject with reason.
-   `GET /v1/approvals/pending` --- operator queue.
-   `POST /v1/workflows/{id}/cancel` --- cancel if safe.
-   `GET /v1/audit-events` --- authorized audit search.

Use optimistic concurrency/version checks on approval and resume
operations.

## 11. Repository structure

``` text
opspilot/
  apps/
    console/                      # Next.js operator UI
  services/
    api/                          # FastAPI routes and auth
    agent_runtime/                # LangGraph graph and state
    tool_gateway/                 # Typed tool execution
    mcp_server/                   # MCP server and schemas
    workflow_worker/              # Async execution and recovery
  packages/
    domain/
    policy/
    security/
    providers/
    telemetry/
  agents/
    billing_dispute/
      graph.py
      state.py
      nodes/
      prompts/
      policies/
  mock_systems/
    crm/
    billing/
    payments/
    policies/
  datasets/
    agents/
      happy_paths.jsonl
      ambiguous_cases.jsonl
      policy_violations.jsonl
      transient_failures.jsonl
      prompt_injection.jsonl
  tests/
    unit/
    integration/
    security/
    e2e/
  infra/
    docker/
    terraform/
  docs/
```

## 12. Learning roadmap

### Phase A --- Backend foundations

Learn Python typing, FastAPI, Pydantic, PostgreSQL, SQLAlchemy,
migrations, async jobs, Docker, API contracts.

Deliverable: case API, mock billing/CRM services, database schema.

### Phase B --- LLM and tool calling

Learn structured outputs, tool/function calling, prompt design, provider
adapters, validation, model failure modes.

Deliverable: one tool-using assistant that can only read mock records.

### Phase C --- LangGraph

Learn graph state, nodes, edges, conditional routing, checkpointing,
interrupt/resume, state versioning.

Deliverable: deterministic workflow graph with human approval pause.

### Phase D --- MCP and integrations

Learn MCP server/client concepts, tool schemas, auth, timeouts,
connector adapters, webhook basics.

Deliverable: expose mock tools through MCP and invoke them through a
controlled gateway.

### Phase E --- Reliability and safety

Learn idempotency, optimistic locking, retries, backoff, reconciliation,
audit logs, RBAC, prompt injection defense.

Deliverable: safe execution under duplicate events, timeout, and worker
restart.

### Phase F --- Evaluation and operations

Learn scenario-based agent evaluation, trace analysis, latency/cost
metrics, Docker deployment, AWS ECS.

Deliverable: repeatable test suite and deployed operator console.

## 13. Evaluation dataset

Build at least 100 scenarios: - Eligible duplicate payment. - Not
actually duplicated. - Different amounts / partial capture. - Missing
invoice. - Customer identity ambiguity. - Policy exception. - Refund
above configured limit. - Unauthorized operator. - Rejected or expired
approval. - Tool timeout before mutation. - Timeout after mutation with
uncertain response. - Duplicate webhook / repeated workflow start. -
Prompt injection in ticket or policy text. - Cross-tenant case
reference.

Metrics: - Workflow completion rate. - Correct action selection. - Tool
selection and argument accuracy. - Policy compliance. - Approval
enforcement. - Duplicate mutation count. - Recovery success after
injected failures. - Human escalation rate. - p50/p95 workflow
duration. - Cost per completed workflow.

Initial acceptance targets: - Approval enforcement: 100%. - Unauthorized
mutations: 0. - Duplicate mutations: 0. - Tool argument correctness \>=
0.95 on deterministic test cases. - Successful recovery for defined
transient-failure cases \>= 0.90.

## 14. Testing

-   Unit: state transitions, policy rules, proposal hashing,
    idempotency.
-   Integration: graph + Postgres + mock tools.
-   Security: role bypass, tenant spoofing, approval tampering, prompt
    injection.
-   Resilience: worker restart, duplicate messages, tool timeout,
    uncertain mutation.
-   E2E: create case → investigate → approve → execute → verify → audit.
-   Contract tests: MCP tool schemas and mock service APIs.

## 15. Deployment

Local Docker Compose: - API, graph worker, PostgreSQL, Redis, mock CRM,
mock billing, mock payments, web console. - Seed deterministic synthetic
cases. - Include a "failure injection" mode for timeouts and duplicate
events.

Cloud: - ALB → ECS Fargate API and worker services. - RDS PostgreSQL,
ElastiCache Redis if required, Secrets Manager, CloudWatch. - Use queue
service only when async workload needs it. - GitHub Actions and
Terraform.

Operational controls: - Workflow concurrency limits. - Maximum graph
steps and model/tool call budgets. - Per-tool timeout and rate limits. -
Kill/cancel mechanism. - Pending-approval expiry. - Reconciliation
dashboard. - Backups and runbooks.

## 16. Milestones

1.  Week 1: mock systems, API, DB, Docker.
2.  Week 2: read-only tool calling and typed schemas.
3.  Week 3: LangGraph state machine and checkpoint persistence.
4.  Week 4: policy validation, approval console, resume.
5.  Week 5: idempotent execution, verification, audit.
6.  Week 6: failure injection, MCP, evaluations, cloud deployment.

## 17. Definition of done

-   Workflow can investigate a seeded billing dispute.
-   Evidence and policy references are visible.
-   Proposal is deterministic and validated by code.
-   Workflow pauses for human approval.
-   Approval is tied to an immutable proposal hash.
-   Duplicate execution is prevented.
-   Uncertain outcomes are reconciled rather than blindly retried.
-   Every state transition and mutation is auditable.
-   Prompt injection cannot bypass permissions or approval.
-   E2E tests cover happy path and failure recovery.
-   Demo clearly shows what the model decides and what deterministic
    code enforces.

## 18. Claude Code execution brief

Treat this as the source of truth. Begin by inspecting the repository
and proposing a milestone plan. Build a vertical slice first: one seeded
dispute, read-only investigation, validated proposal, approval pause,
mock action, verification, audit.

Implement one milestone at a time. Explain new concepts briefly, add
tests with each feature, run the tests and report actual results. Do not
connect real payment services. Do not give the model unrestricted tools.
Do not bypass approval for convenience. Do not claim reliability or
accuracy metrics without benchmark evidence. Ask before destructive
operations or paid cloud resources.
