# Agariss Bill Deskoriginal UI baseline and lock

**Reference files inspected:** `public/reference/VyaparFlow_Reference.html`, `public/legacy/markup.html`, `src/app/globals.css`, and `public/legacy/scripts/00.js` through `16.js`. The requested `reference/VyaparFlow_Reference.html` path is absent in this checkout; the public reference is available. Root `/` renders `LegacyVyaparFlow`, which inserts the legacy markup and loads the classic scripts sequentially. The original style rules are consolidated in `src/app/globals.css`; there is no standalone original CSS file in `public/legacy/`.

## Layout measurements encoded in CSS

| Element | Baseline dimensions/styles |
|---|---|
| App | `min-height:100vh`; utility bar above the main layout; flex-column shell. |
| Utility bar | Height `34px`; white background, bottom border, horizontal padding `18px`. |
| Sidebar | Width/flex basis `258px`; dark green; collapsed width `76px`; scrollable navigation. |
| Main toolbar | Height `64px`; white, bottom border, horizontal padding `22px`; business name and sale/purchase/quick action controls. |
| Main/dashboard | Dashboard grid `minmax(0,2.05fr) minmax(280px,.95fr)`, `10px` gap, `12px` padding; KPI cards in two columns. |
| Dashboard cards | KPI `min-height:142px`; sales chart `min-height:390px`; compact `6px` card radius; `8–12px` local grid spacing. |
| Detail workspaces | Page-specific styles retain their original sizing: party split pane `345px + flexible detail`; item editor is an overlay; transaction billing grid minimum width `1000px`; reports have `240px` menu and separate scrolling report view. |
| Modals | Source-defined fixed overlays, center aligned, page-specific widths and scroll behavior. Do not normalize or restyle across modules. |

## CSS tokens

| Token | Value |
|---|---|
| `--sidebar` | `#14211f` |
| `--sidebar2` | `#104b3d` |
| `--primary` | `#176b55` |
| `--mint` | `#ddf3e9` |
| `--canvas` | `#f5f7f6` |
| `--white` | `#fff` |
| `--border` | `#dce7e1` |
| `--text` | `#18332b` |
| `--muted` | `#74857e` |
| `--blue` | `#2478e8` |
| `--red` | `#e94356` |
| `--shadow` | `0 12px 35px rgba(19,45,35,.14)` |
| Billing submodule tokens | `--bw-blue:#1a73e8`, `--bw-text:#1f2933`, `--bw-muted:#7a828a`, `--bw-line:#dcdcdc`, `--bw-bg:#f3f3f3`, `--bw-alt:#f6f7f9`, `--bw-danger:#e53935`, `--bw-toggle:#4b7bec`. |

## Typography, controls and responsive rules

- Base body uses `14px/1.4 Inter, Segoe UI, Arial, sans-serif`; no external font import is present in the consolidated stylesheet. Individual modules may override local typography.
- Sidebar uses Unicode glyph icons; some billing controls use inline SVG symbols. Preserve the source glyphs and icon dimensions.
- Primary dashboard actions are pill buttons: Sale red `#e9274b`, Purchase blue `#0875df`; module-specific buttons, borders and active states are bespoke.
- Responsive/media rules exist at `1050px`, `1050px` (module-specific), `900px`, `850px`, `760px`, `700px`, `650px`, `600px`, `560px`, plus print and reduced-motion rules. Keep each original module breakpoint; do not consolidate them without a parity review.
- Report page uses a horizontal sidebar/view above `600px`; it stacks with a `185px` menu at `600px` and below. Print CSS hides report navigation/actions.

## UI-lock rules for follow-on batches

1. Keep original markup, selector/class names, colors, typography, spacing, dimensions, responsive breakpoints, navigation order, controls and behavior as the visual reference.
2. Backend work must attach data/actions to existing controls. Do not replace the root UI with `AppShell`/`RecordWorkspace` or a generic CRUD page.
3. Do not remove legacy scripts or change the local presentation while changing persistence. Feature flags/adapters may redirect storage after parity and migration are explicitly verified.
4. Compare screenshots at agreed desktop/mobile viewport sizes for each affected page before accepting a change.

## Screenshot baseline

No screenshot was captured in this audit. The available Windows browser automation could not determine the open browser URL and stopped before a screenshot was returned. The source markup and CSS measurements above are the baseline until a browser capture is available. No application UI was modified in Batch 1.
