# Full AI Pilot installation: Windows, Linux, macOS

AI Pilot (`@local/aipilot`) is a ready-to-use DeepSeek Harness plugin. It has
**no `npm install`, build step, or separate npm dependencies**: it is a directory
with `index.js`, `client.js`, `server.js`, prompts, and settings.

This guide covers the full installation: DSH, Git, optional Node.js 24+, cloning
the repository, and adding the plugin.

## 1. Dependencies

| Dependency | Version | Purpose | Link |
|---|---|---|---|
| **DeepSeek Harness** | `>=0.2.2-rc.5 <0.3.0` | host application and AI Pilot runtime | [GitHub](https://github.com/deepseek-ai/deepseek-harness) · [docs](https://deepseek-harness.github.io/deepseek-harness/) |
| **Git** | current | clone and update the repository | [git-scm.com/downloads](https://git-scm.com/downloads) |
| **Node.js** | **24+**, optional | tests, the shared history server and web access only | [nodejs.org/en/download](https://nodejs.org/en/download) |

**Important:**

- AI Pilot runs on the DSH runtime; a separate Node is not required for the
  plugin itself.
- Node 24+ is needed only for `node scripts/test-orchestrator.mjs` and
  `node server.js`.
- If DSH itself is installed through `npx` or from source, Node is required for
  DSH. That is a DSH requirement, not an AI Pilot runtime requirement.
- Git is needed for `git clone` and updates. A copy without `.git` can be updated
  manually.
- Use your own DSH account and have write access to `~/.dsh`
  (Windows: `%USERPROFILE%\.dsh`).

## 2. Windows

### 2.1. DeepSeek Harness

Install the official DSH build or start the Web UI:

```powershell
npx @deepseek-ai/dsh web
```

Verify:

```powershell
dsh --version
```

The version must satisfy `>=0.2.2-rc.5 <0.3.0`. Links:
[repository](https://github.com/deepseek-ai/deepseek-harness),
[docs](https://deepseek-harness.github.io/deepseek-harness/),
[releases](https://github.com/deepseek-ai/deepseek-harness/releases).

### 2.2. Git

Using winget:

```powershell
winget install --id Git.Git -e --source winget
```

Or the installer from [git-scm.com/download/win](https://git-scm.com/download/win).
Verify:

```powershell
git --version
```

### 2.3. Node.js 24+ (optional)

Skip this if you do not run tests or the shared history server.

```powershell
winget install --id OpenJS.NodeJS.LTS -e --source winget
```

Or the installer from [nodejs.org/en/download](https://nodejs.org/en/download).
Verify:

```powershell
node --version
```

### 2.4. Clone and plugin path

```powershell
git clone https://github.com/lewka151/aipilot-harness.git $env:USERPROFILE\aipilot-harness
```

Plugin directory:

```text
%USERPROFILE%\aipilot-harness\aipilot-plugin
```

## 3. Linux

### 3.1. DeepSeek Harness

Install DSH using the official instructions. For the Web UI:

```bash
npx @deepseek-ai/dsh web
```

`npx` requires Node. If you use a DSH Desktop build, a separate Node is not
needed. Verify:

```bash
dsh --version
```

### 3.2. Git

Debian/Ubuntu:

```bash
sudo apt update
sudo apt install -y git
```

Fedora:

```bash
sudo dnf install -y git
```

Arch:

```bash
sudo pacman -S --needed git
```

Verify:

```bash
git --version
```

### 3.3. Node.js 24+ (optional)

Debian/Ubuntu via NodeSource:

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt-get install -y nodejs
```

Fedora via NodeSource:

```bash
curl -fsSL https://rpm.nodesource.com/setup_24.x | sudo bash -
sudo dnf install -y nodejs
```

Alternative — [nvm](https://github.com/nvm-sh/nvm):

```bash
nvm install 24
nvm use 24
```

Verify:

```bash
node --version
```

### 3.4. Clone and plugin path

```bash
git clone https://github.com/lewka151/aipilot-harness.git ~/aipilot-harness
```

Plugin directory:

```text
~/aipilot-harness/aipilot-plugin
```

## 4. macOS

### 4.1. DeepSeek Harness

Install DSH using the official instructions or start the Web UI:

```bash
npx @deepseek-ai/dsh web
```

Verify:

```bash
dsh --version
```

### 4.2. Git

Command Line Tools:

```bash
xcode-select --install
```

Or Homebrew:

```bash
brew install git
```

Verify:

```bash
git --version
```

### 4.3. Node.js 24+ (optional)

Homebrew:

```bash
brew install node
```

Or the installer from [nodejs.org/en/download](https://nodejs.org/en/download).
Verify:

```bash
node --version
```

### 4.4. Clone and plugin path

```bash
git clone https://github.com/lewka151/aipilot-harness.git ~/aipilot-harness
```

Plugin directory:

```text
~/aipilot-harness/aipilot-plugin
```

## 5. Add the plugin

### Option A — UI (recommended)

1. Open DeepSeek Harness.
2. Go to **Plugins → Add plugin**.
3. Select the `aipilot-plugin` directory from the clone.
4. Confirm that `@local/aipilot` is listed and enabled.
5. Restart DSH or refresh the page.

### Option B — CLI

The CLI installs the package into the profile; verify activation in Plugin
Manager:

```bash
dsh plugin --profile desktop add <path-to-aipilot-plugin>
```

Examples:

```powershell
# Windows
dsh plugin --profile desktop add $env:USERPROFILE\aipilot-harness\aipilot-plugin
```

```bash
# Linux / macOS
dsh plugin --profile desktop add ~/aipilot-harness/aipilot-plugin
```

The AI Pilot web delivery is temporarily disabled and removed from `main`; its
files are preserved in the `web-interface` Git branch. Install the Desktop
profile.

## 6. First run and verification

1. Open a DSH chat session.
2. Click the AI Pilot button in the composer.
3. Choose a mode, for example **Agent** or **Layout**.
4. Send a message; it becomes the first task.

Verify:

- the active task card appears above the composer;
- the gear opens **AI Pilot settings**;
- the clock in the left sidebar opens **AI Pilot history**;
- `dsh --version` is in the supported range;
- `@local/aipilot` is enabled in Plugin Manager.

Optional, with Node 24+:

```bash
cd aipilot-harness/aipilot-plugin
node scripts/test-orchestrator.mjs
```

All 51 orchestrator tests and 41 web-access tests should pass.

## 7. Shared history server (optional)

Use it when several computers must see the same AI Pilot request history. Node
24+ is required on the server machine.

### 7.1. Start

```bash
cd aipilot-harness/aipilot-plugin
node server.js --host 0.0.0.0 --port 8787 --token <secret> --data /data/aipilot-server
```

Windows example:

```powershell
node server.js --host 0.0.0.0 --port 8787 --token <secret> --data C:\AI\aipilot-server
```

The server prints the database path. Keep the token: every client needs it. If
the server starts without `--token`, it generates one.

### 7.2. Network

Allow inbound TCP 8787 in the firewall/security group. Verify from another
computer:

```bash
curl http://<server-ip>:8787/v1/health
```

The response must contain `"ok": true`.

### 7.3. Clients

On every DSH computer:

1. **Settings → Plugins → AI Pilot**.
2. Enable **Shared history server**.
3. Set host (server IP, not `localhost` from another machine), port `8787`,
   token, and a unique device name.
4. Click **Test connection**, then **Sync now**.
5. Open **AI Pilot history**.

Do not copy `aipilot.db` between computers: it creates the same device id. Use
the same token on all clients; history entries are idempotent by `request_id`.

## 8. Data locations

| Data | Windows | Linux / macOS |
|---|---|---|
| Settings, prompts, history | `%USERPROFILE%\.dsh\aipilot\aipilot.db` | `~/.dsh/aipilot/aipilot.db` |
| Project memory | `<project>\.aipilot\` | `<project>/.aipilot/` |
| Server history DB | `<data>\server.db` | `<data>/server.db` |
| Profile config | `%USERPROFILE%\.dsh\profiles\<profile>\package.json` | `~/.dsh/profiles/<profile>/package.json` |

Back up these files before upgrades. Keep the local database when updating.

## 9. Update

1. Stop extra DSH/server runs.
2. Back up the local database and `server.db`.
3. Update the git clone:

   ```bash
   cd aipilot-harness
   git pull --ff-only origin main
   ```

   Or use **AI Pilot settings → Updates → Check → Update**.
4. Restart DSH or click Plugin Manager → Refresh.
5. Refresh the page.
6. Check settings, history, and version.

Database migrations run at plugin startup. A copy without `.git` shows manual
update instructions instead of overwriting files.

## 10. Troubleshooting

### Plugin is missing

- Select the directory containing `package.json` and `cordis.patch.yml`.
- Check the DSH version: `dsh --version`.
- If `dsh` is not found, the Desktop build may not have added the CLI to `PATH`:
  run `npx @deepseek-ai/dsh web` or open the DSH application.
- Check Plugin Manager loading errors.
- Refresh the page or restart DSH.

### `node:sqlite` error / database is not created

- Use Node 24+ or a compatible DSH runtime.
- Update DSH to a version in `>=0.2.2-rc.5 <0.3.0`.
- Check write access to `~/.dsh/aipilot` (Windows:
  `%USERPROFILE%\.dsh\aipilot`).

### Gear does not open settings

- Refresh the page.
- Make sure the plugin is active.
- Check the browser console (`F12`).
- Do not install the old `@local/dsh-orchestrator` at the same time.

### Server is unreachable

- Check that the server listens on `0.0.0.0:8787`.
- Check the firewall and IP (not `127.0.0.1` from another computer).
- Verify the token.
- Check `http://<IP>:8787/v1/health`.
- Port busy? Use another port and update clients.

### Duplicate runs

- Use a unique device name on every computer.
- Do not copy the local database between computers.
- The lease has a TTL; wait or restart the server.
- Make sure all clients use one server and one token.

## 11. Uninstall

1. Disable AI Pilot in Plugin Manager.
2. Remove the package from the profile.
3. Optionally remove data:
   - Windows: `%USERPROFILE%\.dsh\aipilot\`, `<project>\.aipilot\`;
   - Linux/macOS: `~/.dsh/aipilot/`, `<project>/.aipilot/`;
   - server data directory `aipilot-server`.
4. Restart DSH.
