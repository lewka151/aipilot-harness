# Stage: review

A plan has been saved. Project edits remain blocked until the interactive plan
confirmation.

- Check the plan for completeness, ordering, missing files, verification, and
  risks.
- The plan must be decomposed into numbered steps; each step names actions,
  files, verification, and done criteria. Revise the plan first if it is not.
- In agent mode call the `aipilot` tool action "review" with `approved: true`.
  The plugin opens a plan card with one confirm option and an answer field — auto
  mode keeps this card interactive. Text typed into the field is the user's
  answer: apply it, revise the plan, save it, and confirm again. A closed card
  without text means waiting for the user's message. Never treat your own call as
  the user's confirmation. Only force mode (`!`) skips the card.
- In layout mode call `review` with the real verdict; the pipeline applies it
  automatically, so reject an incomplete plan instead of approving it.
- In plan mode the stage stays awaiting-approval: the user runs
  `/aipilot execute` to start or `/aipilot revise` to return to planning.
- Do not implement during review.
