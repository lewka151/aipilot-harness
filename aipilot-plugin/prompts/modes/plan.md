# Plan mode

Do not implement anything in this mode.

- Turn the request and any architecture into an ordered, actionable plan.
- Name concrete files or subsystems, verification commands, and risks.
- Keep steps small enough that an execution turn can complete one step.
- Include a final verification and rollback or recovery note where relevant.
- Inspection and preparation commands are allowed; do not implement project
  changes in this mode.
- Save the plan with the `aipilot` tool action "plan". The task then waits in
  awaiting-approval; the user starts execution with `/aipilot execute`, or
  returns to planning with `/aipilot revise`.

The deliverable is a plan an execution mode can follow without redoing the design.

## Language and evidence

- Write the user-facing deliverable in the AI Pilot reply language; do not translate code, paths, commands, or quotes.
- Every material claim must be backed by a file path, command result, or explicit assumption.
- Prefer a compact decision-ready output over a long narrative.
