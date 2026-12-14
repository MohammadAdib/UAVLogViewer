# UI standard

One dark theme, the same as 3DViewer's and VidBandit's: glass panels floating over a dark stage,
one cyan → violet → pink accent, the system font. The values live once, as CSS variables in
`src/app/theme.css`; components use the variables, not colour literals. Change the standard
here, then change the code.

## Layout

The sidebar (`Sidebar.vue`), the plot and the 3D view (`Layout.vue`) are glass panels with
`--gap` (12px) around and between them, on the stage's radial gradient. Below 992px the
sidebar is a bar across the top whose menu opens from its button. In the installed app the
title bar strip (`env(titlebar-area-height)`) stays free and drags the window.

## Colours

| Variable                       | Value                       | Use                                |
| ------------------------------ | --------------------------- | ---------------------------------- |
| `--bg`                         | #0a0b10                     | page, `theme_color`                |
| `--bg-a` → `--bg-b`            | #2a2f3d → #0b0c11           | the stage's radial gradient        |
| `--glass` / `--glass-strong`   | rgb(18 20 28 / 72%) / 90%   | panels / menus, popovers, widgets  |
| `--line` / `--line-2`          | white 8% / 14%              | borders / hovered borders          |
| `--fill` / `--fill-hover`      | white 4% / 9%               | buttons                            |
| `--well`                       | black 25%                   | inputs, selects                    |
| `--text` / `--muted` / `--dim` | #e8ebf2 / #8d94a6 / #5c6375 | text / labels / hints and headings |
| `--accent`                     | #5ee7ff                     | focus, selection, active state     |
| `--accent-2` / `--accent-3`    | #8b5cf6 / #ec4899           | switches on / danger and recording |
| `--grad`                       | cyan → violet → pink        | primary buttons, progress, logo    |

Glass panels: `background: var(--glass)`, `border: 1px solid var(--line)`, `border-radius:
var(--radius)` (14px), `backdrop-filter: blur(18px) saturate(1.4)` and a soft drop shadow. The
`.glass` class gives all of it.

Plots (`Plotly.vue`): transparent paper over the pane's glass, white 6% grid lines, the series
palette in `store.allColors` (bright on dark), the flight-mode bands at 9% opacity with their
labels lightened.

## Controls

Shared classes in `theme.css`:

| Class                     | What                                                            |
| ------------------------- | --------------------------------------------------------------- |
| `.ui-btn`                 | 34px, radius 10px, `--fill` on `--line`; `.sm` 28px, `.lg` 44px |
| `.ui-btn.icon`            | square                                                          |
| `.ui-btn.primary`         | the gradient, for the one main action of a view                 |
| `.ui-btn.ghost`           | no fill until hovered                                           |
| `.ui-btn.on`              | toggled on: accent fill, dark ink                               |
| `.ui-input`, `.ui-select` | 32px, radius 8px, `--well` on `--line`, accent border on focus  |
| `.ui-range`               | thin track filled with the accent up to the thumb (`--p`)       |
| `.ui-switch`              | on/off switch around a checkbox                                 |
| `.ui-heading`             | 10.5px uppercase section heading in `--dim`                     |
| `.ui-bar`                 | progress bar filled with the gradient                           |

Widgets (`features/widgets/core/widget.css`) use the same look at 26px: buttons, text inputs
and selects are styled there once. Per-widget `<style scoped>` blocks must not override height,
padding, radius, background, colour or focus.

Don't name classes after Bootstrap's (`.row`, `.col`, `.btn`, `.badge`, …): Bootstrap is still
loaded and styles them.

## States

| State    | Treatment                                                        |
| -------- | ---------------------------------------------------------------- |
| Hover    | `--fill-hover` background, `--line-2` border                     |
| Active   | `transform: scale(0.97)`                                         |
| Focus    | accent border (`rgb(94 231 255 / 60%)`), no outline              |
| Disabled | `opacity: 0.4`, no pointer events                                |
| On       | accent fill (`.on`), or an accent border and tint (tiles, items) |

Transitions: 0.15s for interactive state, about 0.2s for panels that open.

## Carets / collapse indicators

Two icons, no rotation:

    <i class="expand--closed fa-solid fa-caret-right"></i>
    <i class="expand--open fa-solid fa-caret-down"></i>

    .expand--open { display: none; }
    .is-open .expand--closed { display: none; }
    .is-open .expand--open { display: inline; }

Rotating a filled fa-caret-down shifts its visual center. Two static glyphs are centered by
construction. The wrapper element receives .is-open from v-collapse-toggle (see
collapseToggle.js); aria-expanded goes on the inner focusable child.

## Cesium

Cesium's own widgets are restyled in `CesiumViewer.vue`'s global style block: the toolbar is
one glass bar holding only recenter, the map provider picker and the settings gear; the clock
dial reads its colours from the `.cesium-animation-theme*` rules; the timeline is dark, tinted by
the flight modes.
