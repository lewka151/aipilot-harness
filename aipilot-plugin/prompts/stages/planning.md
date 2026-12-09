# Stage: planning

Preparation and planning come before implementation.

- Decide what you need before writing the plan: inspect screenshots/images,
  links, and data; inspect the workspace; run the preparation commands you need
  (downloads, exports, local scripts, asset processing).
- Save the inputs the plan depends on before planning; in layout mode save the
  design spec with the `aipilot` tool action "design".
- Do not implement the project result yet: implementation waits for the saved
  plan to be reviewed and approved.
- Ask at most three questions with `ask_user_question` only when the answer
  changes the plan; do not block on details the workspace already answers.
- Produce a concrete plan: ordered steps, files/subsystems, verification, risks.
  Each top-level numbered line is one gate step; nested bullets are details.
- Save the full plan with the `aipilot` tool action "plan" and the `text` field.
- Do not modify the project after the plan is saved until the review approves
  it. After the plan the stage changes automatically to review (agent/layout)
  or awaiting-approval (plan).
- In agent mode the plan card is the user's gate and stays interactive in auto
  mode; force mode (`!`) skips it but never the saved plan or the per-step work.
  In layout mode the review verdict is applied automatically.
- Keep the plan text concise enough for execution but complete enough to avoid
  re-planning. Large plans are compressed in context and stored in SQLite.
