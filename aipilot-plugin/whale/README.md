# Whale animation assets

These fourteen SVGs are vendored from
[`Win-Hao/seek-on-dsh`](https://github.com/Win-Hao/seek-on-dsh) (MIT, see
`LICENSE`). The whale is the pixelated DeepSeek mascot from that project.

- `attention.svg` — `seek-attention.svg`
- `thinking.svg` — `seek-thinking.svg`
- `working.svg` — `seek-working-typing.svg`
- `working-terminal.svg` — `seek-working-terminal.svg`
- `idle-chart.svg` — `seek-idle-chart.svg`
- `done.svg` — `seek-notification.svg`
- `error.svg` — `seek-error.svg`
- `idle.svg` — `seek-idle-follow.svg`
- `idle-read.svg` — `seek-idle-read.svg`
- `idle-coffee.svg` — `seek-idle-coffee.svg`
- `yawning.svg` — `seek-yawning.svg`
- `spouting.svg` — `seek-spouting.svg`
- `sleeping.svg` — `seek-sleeping.svg`
- `carrying.svg` — `seek-carrying.svg`

`npm run sync:whale` gzip-compresses each file and embeds it into `client.js`
as `WHALE_ASSETS`; the browser decompresses the active state with
`DecompressionStream`. The permanent overlay sits left of the composer, cycles
idle flourishes, alternates two work tiers and is hidden in the web build. The
user can switch it off in AI Pilot settings (on by default). Edit the SVGs here,
then run the sync script.
