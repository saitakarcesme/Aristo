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

Aristo removes reference-only product navigation and substitutes its own mark,
model names, placeholder, disclaimer, and signed-in local identity. Geometry,
spacing, typography, interaction density, and responsive behavior remain the
comparison targets.
