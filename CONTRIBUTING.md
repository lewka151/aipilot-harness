# Contributing

Thanks for improving AI Pilot.

## Development setup

```bash
git clone https://github.com/lewka151/aipilot-harness.git
cd aipilot-harness/aipilot-plugin
node --check client.js
node --check index.js
node scripts/test-orchestrator.mjs
```

Node.js 24+ is required because the plugin uses `node:sqlite` in tests and the
optional history server.

## Pull requests

- Keep changes focused; describe the user-visible result and verification.
- Update `docs/` and `CHANGELOG.md` when behavior or UI changes.
- Do not commit `node_modules/`, `.aipilot/`, databases, logs, `.env`, tokens, or
  generated archives.
- Run the checks above before opening a pull request; CI runs the same commands.
- New strings must be added to both `ui-locale/` dictionaries (`en.json` and
  `ru.json`) via `npm run sync:locales`; the generated block in `client.js` is
  checked by `npm run check:locales`.
- Whale art lives in `whale/`; after changing an SVG run `npm run sync:whale`.

## Manual verification

The UI is a DeepSeek Harness client plugin. After changing `client.js`, refresh
the DSH Web GUI (or rely on client HMR when it is active) and check the affected
window. After changing `index.js`, restart DSH or reload the plugin so the host
half is re-registered.

## Security

Never report vulnerabilities in a public issue; follow [SECURITY.md](SECURITY.md).
