# Installing AI Pilot on another computer

AI Pilot (formerly orchestrator) is a ready-to-copy DeepSeek Harness plugin
(`@local/aipilot`). It has no build step and no npm dependencies. Copy the whole
`aipilot-plugin` folder.

## Requirements

- DeepSeek Harness `0.2.2-rc.5` or a compatible version in
  `>=0.2.2-rc.5 <0.3.0`.
- Node.js 24 for CLI/server use (the Desktop app embeds a compatible runtime).
- Write access to `%USERPROFILE%\.dsh` (or `$DSH_HOME`).
- One reachable AI Pilot server computer for shared history (optional).

## Copy and install

1. Copy the whole `aipilot-plugin` folder, for example to
   `C:\AI\aipilot-plugin`.
2. In Harness open **Plugins → Add plugin** and select that folder.
3. Confirm that `@local/aipilot` is enabled.
4. Refresh the page or restart Harness.

CLI alternative (installs the package in the profile; verify activation in
Plugin Manager):

```powershell
dsh plugin --profile desktop add C:\AI\aipilot-plugin
```

The web delivery is temporarily turned off and removed from `main`; its files
and documentation are preserved in the `web-interface` Git branch. Install the
Desktop profile.

## First run

- Open a chat session and click the AI Pilot button in the composer.
- Choose a mode and send a message; it becomes the first task.
- The gear on the right opens **AI Pilot settings**.
- The clock button in the left sidebar opens **AI Pilot history**.
- Settings → Plugins → AI Pilot contains language, server, host, port, token,
  and device name.

## Shared history server (optional)

On one server computer, run:

```bash
node server.js --host 0.0.0.0 --port 8787 --token <secret> --data /data/aipilot-server
```

Allow TCP port 8787 in the firewall. Verify from another computer:

```bash
curl http://<server-ip>:8787/v1/health
```

On every Harness computer, open **Settings → Plugins → AI Pilot**:

- enable shared history;
- host: server IP (not `localhost` from another machine);
- port: `8787`;
- token: the same token;
- device name: unique per computer;
- click **Test connection**, then **Sync now**.

Each installation must keep its own local `device_id`. Do **not** copy
`%USERPROFILE%\.dsh\aipilot\aipilot.db` between computers. History entries are
idempotent by `request_id`; short leases prevent the same `dedupe_key` from
running on two devices at once.

## Data locations

| Data | Path |
|---|---|
| Instructions/settings/history | `%USERPROFILE%\.dsh\aipilot\aipilot.db` |
| Project memory | `<project>\.aipilot\memory.db` |
| Server history | `<data>\server.db` (set with `-Data`/`--data`) |
| Profile config | `%USERPROFILE%\.dsh\profiles\<profile>\package.json` |

Back up these files before upgrades. Keep the local database when updating.

## Verify

- `@local/aipilot` is active in Plugin Manager.
- AI Pilot button, gear, and history button are visible.
- Settings shows modes, language, 10 workflow steps, final result.
- Server `Test connection` succeeds and Sync pulls shared history.
- The local DB has `workflowVersion=2` and 10 steps per mode.

## Update

Back up the local database and server database, replace the plugin folder,
restart/refresh Harness, and refresh the page. Database migrations run at plugin
startup. Do not delete the existing AI Pilot database.

## Troubleshooting

- **Plugin missing** — select the folder containing `package.json` and
  `cordis.patch.yml`; check the DSH version; refresh/restart.
- **`node:sqlite` error** — use Node 24 / a compatible DSH build.
- **Gear does not open** — refresh with `Ctrl+R`, check the browser console,
  ensure the old `@local/dsh-orchestrator` is not installed.
- **Server unreachable** — check process, firewall, IP, port, token, and
  `/v1/health`.
- **Duplicate runs** — unique device names, one server/token, do not clone the
  local DB; wait for the lease TTL or restart the server.

## Uninstall

Disable/remove the plugin in Plugin Manager. Optionally remove
`%USERPROFILE%\.dsh\aipilot\`, `<project>\.aipilot\`, and the server data
directory, then restart Harness.
