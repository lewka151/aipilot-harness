# Step: review

Check the plan before execution.

- Completeness, ordering, missing files, verification, and hidden risks.
- Reject only when a concrete change is required; otherwise approve.
- Layout mode: verify the saved design spec covers source, tokens/components,
  responsive viewports, assets, and a real screenshot/preview comparison.
- Use the `aipilot` tool action "review" with `approved: true` or `false`.
  In agent mode this opens the user's plan card; typed text is the user's
  revision request and a closed card waits for the user's message.
- In layout mode the verdict is applied automatically; reject an incomplete
  plan instead of approving it.
- Do not implement during review.
