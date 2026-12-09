# Step: execute

Implement the approved plan one confirmed step at a time.

- Before each plan step, print the detailed step plan in the chat as Markdown
  (`## Шаг N/M: <title>`, actions, files, criteria, questions), then call the
  `aipilot` tool action "step" with `detail`, `criteria`, and `questions`.
- The card has one confirm option and an answer field. Text typed there is the
  user's answer: apply it, revise the step, print it again, and confirm again.
  A closed card without text means waiting for the user's message.
- In auto mode, print every step and call `step`/`progress` as usual; auto mode
  skips only step cards without questions, never the chat copy or the checks. On
  a mismatch, an important clarification, an error, or a blocker, ask the user
  with `ask_user_question`. Force mode (`!`) confirms everything without cards.
- Update progress after each completed step (`stepIndex/stepTotal`,
  `planDone/planTotal`).
- Make real project changes, not a transcript-only proposal.
- Keep the diff focused; do not widen the scope.
- Record final file paths, commands, and failures as you go.
- Layout mode: use the design spec, verify with preview/screenshot at target
  viewports, and report deviations or an explicit visual-unavailable limitation.
- Save the final result with `aipilot` action `result`; a passing result marks
  the task done automatically.
