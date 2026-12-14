import { Color } from "cesium";

// Colours the track by a plotted expression (its values in state.plotCache): red at its lowest in
// the part of the flight shown (setRange), green at its highest, yellow between.
export default class ColorCoderPlot {
    requiredMessages = [];
    lastindex = 0; // lets track this so we are more efficient
    stats = null;
    range = null;
    constructor(state, key) {
        this.state = state;
        this.key = key;
    }

    // The lowest and highest values from start to end (log ms), so that the colours spread over the
    // time range on the timeline rather than the whole log (where a cruise at one speed was all
    // one colour)
    setRange(start, end) {
        if (this.range?.[0] === start && this.range?.[1] === end) {
            return;
        }
        this.range = [start, end];
        const { x, y } = this.state.plotCache[this.key];
        let min = Infinity;
        let max = -Infinity;
        for (let i = 0; i < x.length; i++) {
            const value = y[i];
            if (x[i] >= start && x[i] <= end && Number.isFinite(value)) {
                min = Math.min(min, value);
                max = Math.max(max, value);
            }
        }
        this.stats = min <= max ? { min, max } : null;
    }

    getLegend() {
        const value = (v) =>
            this.stats ? String(Number(v.toPrecision(4))) : "";
        return [
            {
                name: "High",
                value: value(this.stats?.max),
                color: "rgb(0, 255, 0)",
            },
            {
                name: "Low",
                value: value(this.stats?.min),
                color: "rgb(255, 0, 0)",
            },
        ];
    }

    getColor(time) {
        if (!this.range) {
            this.setRange(-Infinity, Infinity);
        }
        const data = this.state.plotCache[this.key];
        if (!this.timeRange) {
            this.timeRange = [data.x[0], data.x[data.x.length - 1]];
        }
        if (time < this.timeRange[0] || time > this.timeRange[1]) {
            return new Color(0, 0, 0);
        }
        if (time < data.x[this.lastindex] - 1000) {
            this.lastindex = 0;
        }
        while (
            data.x[this.lastindex] < time &&
            this.lastindex < data.x.length - 1
        ) {
            this.lastindex++;
        }
        const value = data.y[this.lastindex];
        if (value === null || !this.stats) {
            return new Color(0, 0, 0);
        }
        // 0 at the minimum to 1 at the maximum: low is red, high is green, as in the legend,
        // through yellow (a straight red-green mix is a dull brown halfway)
        const span = this.stats.max - this.stats.min;
        const color =
            span > 0
                ? Math.min(Math.max((value - this.stats.min) / span, 0), 1)
                : 0;
        return new Color(Math.min(1, 2 - 2 * color), Math.min(1, 2 * color), 0);
    }
}
