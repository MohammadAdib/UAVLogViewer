import { formatHsl, hsl } from "culori";

// A lighter version of a CSS color, for the flight-mode labels drawn over a band of that color on
// the dark plots: same hue and saturation, lightness raised by `ratio` of what is left to white
// (0.2: 50% becomes 60%). culori is also the library Plotly 4 reads colors with. A missing color
// counts as black.
export function lighten(css, ratio) {
    const color = hsl(css ?? "black");
    return formatHsl({ ...color, l: color.l + (1 - color.l) * ratio });
}
