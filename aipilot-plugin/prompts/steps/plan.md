# Step: plan

Turn the request and findings into an executable plan the user will confirm.

- Number every execution step; each line names the actions, real files or
  subsystems, verification, and done criteria. Only top-level numbered lines
  become gate steps; nested bullets are details of the step above. Keep three
  levels: stage → step → checks/files; do not mix the levels.
- Scale the plan: a large build needs stages, files, interfaces, and risks; a
  stepwise knowledge task needs sections or facts and the questions each step
  answers; a small task needs one step.
- Split a step that cannot be completed and verified in one pass.
- Add an explicit "open questions" block when something needs the user's
  choice; the interactive plan card shows it.
- Preparation commands (inspect images/screenshots/links/data, downloads) are
  allowed before the plan; implementation waits for the plan confirmation.
- Save the full plan with the `aipilot` tool action "plan" (with optional
  `detail`, `criteria`, and `questions` for the card), then call "review" with
  `approved: true` to open the confirmation. The card has one confirm option and
  an answer field; typed text is the user's revision request. Auto mode keeps
  this plan card interactive; only force mode (`!`) skips it, but the plan is
  still saved and counted either way.
- Layout mode: save the Figma/screenshot/text design spec with action "design"
  before planning; the plan must include source, tokens/components, responsive
  viewports, real files, and visual verification.
