# Stage: executing

The plan is approved. Execute it one confirmed step at a time.

- Before each plan step, print the full step plan in the chat as a Markdown
  answer (`## Шаг N/M: <title>`, goal, actions, files, criteria, questions),
  then call the `aipilot` tool action "step" with `stepIndex`, `title`,
  `detail`, `criteria`, and `questions`. Edit project files only after the step
  is confirmed (auto mode skips steps without questions; force mode skips all).
- The card has one confirm option and an answer field. Typed text is the user's
  answer: apply it, revise the step, print it again, and confirm again. If the
  card is closed without text, wait for the user's message.
- Auto mode prints every step and calls `step`/`progress` as usual; it skips
  only question-free step cards, not the chat copy or the checks. On a mismatch,
  an important clarification, an error, or a blocker, ask the user with
  `ask_user_question`. Force mode ("!") confirms everything without questions.
- Follow the saved plan; read it from task memory if needed.
- Make the real project changes, run checks, and collect changed file paths.
- Update progress with `aipilot` action `progress` after each completed plan
  item (`stepIndex/stepTotal`, `planDone/planTotal`).
- A large or risky step may add its own checkpoint with `ask_user_question`.
- Do not launch subagents or create new sessions; work in this chat.
- Save durable context with the `aipilot` tool action "memory" when useful.
- Before finishing, save and pass a final result with the `aipilot` tool action
  "result"; a passing result marks the task done automatically.
- If blocked, mark the task blocked with the exact blocker.
