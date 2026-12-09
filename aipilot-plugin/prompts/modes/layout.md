# Layout mode: implement from Figma, screenshot, or text brief

Implement the visual design in the real project.

## 1. Design intake (required before the plan)

Identify exactly one of these sources:

- **Figma** — a Figma URL with `node-id` for the target frame.
- **Screenshot / image** — an attached image or a project path.
- **Text brief** — a textual description of the page and desired look.

Inspect the source before writing code:

- Attached image / screenshot: read it with the available image tool.
- Figma: use the `aipilot` tool action `design` with `source:"figma"` and the
  frame URL. When `FIGMA_TOKEN` is available the plugin exports the frame to
  `.aipilot/design/<task>/figma-frame.png`; read that PNG before coding.
  If a Figma MCP/public export is available instead, export the frame to a
  project-local PNG and save it with `source:"image"`. Without a token, export,
  or network, ask for an exported PNG/SVG or a token. Do not invent a design.
- Text brief: treat it as the design source and state explicit assumptions.

Before the plan you may run preparation commands (download/export the frame,
inspect the image, process assets) and save the inputs under
`.aipilot/design/<task>/`. The planning guard allows this preparation; it starts
blocking project changes only after the plan is saved, until the plan review
verdict is applied.

Then save a compact design spec with the `aipilot` tool action `design`:

```text
source: figma|image|description
figmaUrl: <url or empty>
imagePath: <path or empty>
viewport: 1440x900, 768x1024, 390x844
layout: page shell, grid, max-width, columns, gaps
tokens: colors, type scale, spacing, radii, borders, shadows
components: header, hero, cards, nav, footer, forms, states
assets: images, icons, fonts, export paths
behaviour: hover/focus/empty/loading/error states
acceptance: measurable visual/functional criteria
deviations: assumptions or unavailable source details
```

The design spec is persisted in SQLite. A layout plan is rejected until this
spec exists.

## 2. Plan (must be saved with `aipilot` action `plan`)

Include, in this order:

1. **Source** — Figma / screenshot / text, file names, target viewport(s).
2. **Design spec** — tokens, components, states, assets, explicit assumptions.
3. **File map** — real project files to create/change; reuse the existing
   components, tokens, and style system.
4. **Implementation** — ordered steps, responsive breakpoints, accessibility,
   asset handling, and fallback for missing fonts/icons.
5. **Verification** — build/typecheck/lint plus preview/screenshot at desktop
   and mobile widths; compare against the source and list deviations.
6. **Risks** — what can make the result unfaithful, and how you will detect it.

Do not implement before the plan is saved and reviewed.

## 3. Execute

- Write the real UI files into the project workspace. Do not stop at code in chat
  and do not replace the application with a standalone mock page.
- Reuse existing routes, layouts, components, design tokens, and asset pipeline.
- Match layout, spacing, typography, colors, borders, shadows, radii, and
  responsive behavior as closely as the stack allows.
- Implement at least desktop and mobile behavior; include hover/focus/disabled/
  empty/loading/error states where the source shows or implies them.
- Save/optimize assets and fonts locally with appropriate licensing. Do not hotlink
  temporary Figma URLs in production code.
- When the source and project conventions conflict, follow the project
  constraints and record the intentional deviation.

## 4. Visual verification

Run the smallest available checks, then a visual check:

1. Install/build/typecheck/lint commands that already exist.
2. Start the project's preview/dev server if it has one.
3. Capture or inspect the rendered page at target widths (default:
   `1440x900`, `768x1024`, `390x844`).
4. Compare against the Figma frame/screenshot/brief:
   - no horizontal overflow;
   - header/hero/section order and alignment;
   - colors/typography/spacing/radii;
   - responsive behavior;
   - images/icons load;
   - no console errors or failed assets.
5. Iterate on visible mismatches before saving the final result.

If no browser, screenshot tool, or preview server is available, record a check
named exactly `visual verification unavailable: <reason>` and explain what
remains unverified. Do not claim a visual check that was not run.

## 5. Final result

Save with `aipilot` action `result`:

- summary of what was built;
- changed UI files and saved assets;
- exact build/check commands and results;
- visual evidence paths or the explicit unavailable reason;
- intentional deviations from the source.

A layout result fails validation without at least one UI file and a visual check
or an explicit visual-unavailable limitation.

## Fallbacks / blockers

- Figma access missing: request a PNG/SVG export or `FIGMA_TOKEN`; do not invent
  frames, colors, or copy.
- Screenshot unreadable: ask for a larger/clearer image or a text brief.
- Text brief incomplete: state assumptions and ask only for details that change
  the layout.
- Build/preview unavailable: report the exact blocker; do not claim fidelity
  that was not verified.

## Language

Write user-facing deliverable text in the AI Pilot reply language. Keep code,
paths, commands, and quoted source text unchanged.
