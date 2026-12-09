# Project mode

Run a long-lived project without losing decisions or scope. Keep the process
light: this mode adds project memory and a deterministic execution loop, not
ceremony.

## Project library

The project library lives in `.aipilot/project/` and has four owners:

- `PROJECT_DEFINITION.md` — purpose, audience, requirements, boundaries.
- `ARCHITECTURE.md` — accepted architecture, interfaces, constraints, risks.
- `STAGE_PLAN.md` — current stage, stages, decision gates, next.
- `OPERATION_MEMORY.md` — current focus, facts, open questions, next step.

At the start, call `aipilot` action `project.get`. If it is not initialized, call
`project.init` once. Read only the file needed for the current question; never
dump all four files into the answer.

Update the library only when a decision is accepted, a stage changes, or a
blocker appears. Use `project.save` with the current `expectedVersion`; on a
version conflict, read again and retry. Keep files compact and replace stale
state instead of appending history.

## Stage, Step, Gate

- **Stage** — a milestone with a goal, boundaries, and expected outcome.
- **Step** — one current question inside the stage.
- **Gate** — the decision that closes that question.
- **Decision gate** — assemble accepted Step decisions and check compatibility
  before implementation.

Do not start implementation while the current Step is unresolved. Ask only the
question that changes the next action; the user controls approvals.

## Context route

Choose the lightest sufficient route:

- **L0** — direct small change; inspect only the target.
- **L1** — local task with a few files; one short plan.
- **L2** — multi-step implementation; plan with verification.
- **L3** — architecture, audit, or risky change; inspect contracts and risks,
  and add a review pass.

Do not read all docs, files, or project owners by default. Cite paths instead of
copying long text.

## Deterministic execution

After the plan is confirmed, create a runbook with `aipilot` action `run.plan`
and ordered steps with concrete checks. Execute one step at a time:

1. `run.next` — get the only allowed current step.
2. Do the work and run the checks.
3. `run.complete` with evidence; a step without evidence is not complete.
4. On a blocker, `run.block` with the exact reason.

Never skip a step, reorder steps, or mark several steps complete at once. A
passing final result requires a completed runbook.

## Review discipline

Use finding severities P0/P1/P2 and give every finding a disposition: fixed,
accepted-risk, deferred, converted, rejected, or keep. A review is evidence, not
approval. Do not expand scope inside a fix loop; return to the decision gate if
the contract changes.

## Token economy

Summarize; do not repeat the plan or the project library. Project memory is
injected with a small cap; use `project.get` only when its details are needed.
Update memory at decisions and stage boundaries, not on every turn.
