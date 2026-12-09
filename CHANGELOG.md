# Changelog

All notable changes are recorded here. Versions follow semantic versioning and
are tagged `vMAJOR.MINOR.PATCH`.

## 1.7.0

- Unified Markdown rendering across the details, plan, report, digest and `.md`
  windows: one 14px typography scale (headings 24/20/17/15, code and tables 12).
- Icon-only vertical task-card actions for plan, report, summary and details,
  with hover tooltips.
- Russian titles for standard workflow steps in `dsh-aipilot-trace-steps`;
  custom titles are preserved.
- Security hardening of the optional history server: constant-time bearer-token
  comparison, field/URL limits, HTTP timeouts and `nosniff`.
- Git-based update check/apply from AI Pilot settings, with semver comparison and
  `git pull --ff-only` guarded by repository and clean-worktree checks.
- Public repository files: root README with per-user installation, MIT license,
  security policy, contributing guide, CI workflow and editor/git attributes.

## 1.6.2

- Bottom inset in all AI Pilot dialogs.
- Scrolling Markdown in plan/report viewers and the digest preview.
- Red force-mode “!” button; auto mode keeps the plan confirmation interactive.
- Summary of plans, reports and interactive questions stored as Markdown.

## 1.6.0

- Details window refactor: full-height text blocks, prompt frames.
- `autoApprove`/`autoAll` state (`stateVersion` 8), `force on|off` command.
- `summary.list`/`summary.read` API for `.aipilot` Markdown files.
