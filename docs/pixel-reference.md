# Pixel reference

The implementation was measured against a signed-in ChatGPT session at a
1920×957 CSS-pixel viewport with device pixel ratio 1.

Observed reference geometry:

- Expanded navigation: 260 px wide.
- Top banner: 52 px high.
- Main message and composer column: 768 px.
- Composer: 52 px high, 28 px radius, `rgb(33, 33, 33)`.
- User bubble: 10×16 px padding, 22 px radius, `rgb(236, 236, 236)`.
- Assistant body: 16 px type with 26 px line height.
- Model popover: 16 px radius and `rgb(53, 53, 53)`.
- Search dialog: 720×462 px at the measured desktop viewport, centered over a
  dimmed backdrop.
- Project-create dialog: 512×264 px with a 16 px radius.
- Scheduled outer content: 848 px including 40 px horizontal padding, leaving a
  768 px working column.
- Profile inner content: capped at 1120 px with compact 72 px identity avatar,
  26 px name, and a 100 px token-summary row.

CheapLCL mirrors the reference navigation density for New chat, Library,
Projects, Scheduled, Plugins, More, recents, collapse, and profile while
retaining its own CheapLCL name, local model controls, disclaimer, and local
identity. The product name has no leading logo, and assistant replies have no
leading assistant logo.

Pixel comparison includes more than static rectangles. Search/result selection,
sidebar and card hover states, focus rings, open menus, dialog backdrops,
loading-dot animation, token-activity tooltips, collapsed navigation, scroll
edges, and responsive states are all comparison targets. Measurements are
reference checkpoints; new reference captures should be recorded when the live
source interface changes.
