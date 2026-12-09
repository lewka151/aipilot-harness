# Stage: awaiting-approval

The plan is ready and waiting for the user's decision. Mutating tools are blocked.

- Do not execute or start implementation.
- The user starts execution with `/aipilot execute` or requests changes with
  `/aipilot revise`.
- If the user asks for changes, wait for the revision request; the stage returns
  to planning.
- Do not claim the task is done.
