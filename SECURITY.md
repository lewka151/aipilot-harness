# Security policy

## Supported versions

Security fixes are provided for the latest `1.x` release on `main`. Older tags
may not receive fixes.

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use **GitHub Security
Advisories** in this repository:

<https://github.com/lewka151/aipilot-harness/security/advisories/new>

Include the affected version, steps to reproduce, impact, and any suggested
fix. You will get an acknowledgement as soon as possible.

## Data and credentials

- AI Pilot stores task/history data locally in `~/.dsh/aipilot/aipilot.db` and
  project memory in `<project>/.aipilot/`. These paths are ignored by Git.
- The module never ships model keys, GitHub tokens, database files, or logs.
  Each user signs in to their own DeepSeek Harness account.
- The optional shared history server (`aipilot-plugin/server.js`) is disabled by
  default. It compares bearer tokens in constant time, limits request sizes and
  timeouts, and must be placed behind HTTPS/reverse proxy on untrusted networks.
- The updater only runs `git pull --ff-only` when the plugin directory is inside
  a Git work tree whose origin is this repository and the work tree is clean. It
  never overwrites a non-Git installation.

## Hardening checklist

- Keep DSH and Node.js updated.
- Use a long random `AIPILOT_SERVER_TOKEN`; do not pass secrets on the command
  line on shared machines (prefer the environment variable).
- Do not commit `.env`, `docker/auth.env`, `*.db`, logs, or credentials.
- Review `git diff` before publishing updates.
