# UI standard

One dark theme, TitanPlanner's "Titan Dynamics" theme (`TitanDynamics.mpsystheme` in the
TitanPlanner repository): warm grey panels, orange buttons with brown text, the system font. The
values live once, as CSS variables in `src/app/theme.css`; components use the variables, not colour
literals. Change the standard here, then change the code.

## Layout

The sidebar (`Sidebar.vue`), the plot and the 3D view (`Layout.vue`) are glass panels with
`--gap` (12px) around and between them, on the stage's radial gradient. Below 992px the
sidebar is a bar across the top whose menu opens from its button. In the installed app the
title bar strip (`env(titlebar-area-height)`) stays free and drags the window.

## Colours

| Variable                               | Value                    | Name in the mpsystheme                           | Use                                       |
| -------------------------------------- | ------------------------ | ------------------------------------------------ | ----------------------------------------- |
| `--bg`                                 | #121314                  |                                                  | page, `theme_color`                       |
| `--bg-a` → `--bg-b`                    | #1a1b1c → #0c0c0d        |                                                  | the stage's radial gradient               |
| `--glass` / `--glass-strong`           | #1e1f20 at 90% / 97%     | BGColor                                          | panels / menus, popovers, widgets         |
| `--line` / `--line-2`                  | white 10% / 20%          |                                                  | borders / hovered borders                 |
| `--fill` / `--fill-hover`              | #38393a / #4b4c4d        | ControlBGColor                                   | grey buttons, chips, selected tab         |
| `--well`                               | #434445                  | BGColorTextBox                                   | inputs, selects                           |
| `--plot-pane`                          | #373738                  | ZedGraphPaneFill                                 | around the plots                          |
| `--text` / `--muted` / `--dim`         | #fff / #c4c3c2 / #a09f9e | TextColor                                        | text / labels / hints and headings        |
| `--accent`                             | #ff911b                  | ButBG                                            | focus, selection, active state            |
| `--accent-rgb`                         | 255 145 27               |                                                  | its tints: `rgb(var(--accent-rgb) / 12%)` |
| `--accent-2` / `--accent-3`            | #e47516 / #ffb868        | ProgressBarColorTop / ButBGBot                   | switches on / spinner                     |
| `--accent-ink`                         | #522507                  | ButtonTextColor                                  | text on orange                            |
| `--btn`, `--btn-hover`, `--btn-active` | #ff911b → #ffb868        | ButBG → ButBGBot, ColorMouseOver, ColorMouseDown | buttons                                   |
| `--banner`                             | #834514 → #ff911b        | BannerColor1 → BannerColor2                      | the frame while a log is dragged in       |
| `--danger`                             | #ff7a6e                  |                                                  | remove, recording, errors                 |

Glass panels: `background: var(--glass)`, `border: 1px solid var(--line)`, `border-radius:
var(--radius)` (14px), `backdrop-filter: blur(18px) saturate(1.4)` and a soft drop shadow. The
`.glass` class gives all of it.

Plots (`Plotly.vue`): transparent paper over `--plot-pane`, a #1f1f20 chart (ZedGraphChartFill), white 8% grid lines, the series
palette in `store.allColors` (bright on dark), the flight-mode bands at 9% opacity with their
labels lightened.

## Controls

Shared classes in `theme.css`:

| Class                     | What                                                                   |
| ------------------------- | ---------------------------------------------------------------------- |
| `.ui-btn`                 | 34px, radius 10px, `--btn` with `--accent-ink`; `.sm` 28px, `.lg` 44px |
| `.ui-btn.icon`            | square, grey (`--fill` on `--line`)                                    |
| `.ui-btn.quiet`           | grey, for the lesser one of two buttons (Cancel)                       |
| `.ui-btn.ghost`           | no fill until hovered                                                  |
| `.ui-btn.on`              | toggled on: accent fill, dark ink                                      |
| `.ui-input`, `.ui-select` | 32px, radius 8px, `--well` on `--line`, accent border on focus         |
| `.ui-range`               | thin track filled with the accent up to the thumb (`--p`)              |
| `.ui-switch`              | on/off switch around a checkbox                                        |
| `.ui-heading`             | 10.5px uppercase section heading in `--dim`                            |
| `.ui-bar`                 | progress bar, `--accent-2` to `--accent`                               |

Widgets (`features/widgets/core/widget.css`) use the same look at 26px: buttons, text inputs
and selects are styled there once. Per-widget `<style scoped>` blocks must not override height,
padding, radius, background, colour or focus.

Don't name classes after Bootstrap's (`.row`, `.col`, `.btn`, `.badge`, …): Bootstrap is still
loaded and styles them.

## States

| State    | Treatment                                                                  |
| -------- | -------------------------------------------------------------------------- |
| Hover    | `--btn-hover`; grey controls: `--fill-hover` background, `--line-2` border |
| Active   | `transform: scale(0.97)`                                                   |
| Focus    | accent border or ring, no outline                                          |
| Disabled | `opacity: 0.4`, no pointer events                                          |
| On       | accent fill (`.on`), or an accent border and tint (tiles, items)           |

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
one glass bar holding only the camera lock (`.on` while locked to the vehicle), reset view (the
whole mission), the map provider picker and the settings gear; the clock
dial reads its colours from the `.cesium-animation-theme*` rules; the timeline is dark, tinted by
the flight modes.
