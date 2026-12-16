<!-- The log's totals, under its name: they are about the whole log, also while only a part of it is
     shown on the timeline. A dash where the log has nothing to tell one (no GPS). -->
<template>
    <dl class="flight-stats">
        <div v-for="stat in stats" :key="stat.label" :title="stat.title">
            <dt>{{ stat.label }}</dt>
            <dd>{{ stat.value }}</dd>
        </div>
    </dl>
</template>

<script>
import { store } from "@/shared/stores/index.js";
import { formatDistance, formatDuration } from "@/shared/lib/flightStats.js";

// vehicles that drive or dive: the same count is the time they moved
const NOT_FLYING = new Set(["rover", "boat", "submarine"]);

const show = (value, format) => (value === null ? "–" : format(value));

export default {
    name: "FlightStats",
    data() {
        return { state: store };
    },
    computed: {
        stats() {
            const { airTime, distance, maxFromHome } = this.state.flightStats;
            return [
                {
                    label: NOT_FLYING.has(this.state.vehicle)
                        ? "Time moving"
                        : "Time in air",
                    value: show(airTime, formatDuration),
                    title: "Armed, with more than 12% throttle or 3 m/s of ground speed",
                },
                {
                    label: "Distance",
                    value: show(distance, formatDistance),
                    title: "Distance over the ground while armed",
                },
                {
                    label: "Max from home",
                    value: show(maxFromHome, formatDistance),
                    title: "Farthest over the ground from where the vehicle was armed",
                },
            ];
        },
    },
};
</script>

<style scoped>
.flight-stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    margin: 8px 10px 0;
    padding: 8px 0;
    border: 1px solid var(--line);
    border-radius: var(--radius-ctl);
    text-align: center;
}

/* the value over its label, which comes first for screen readers */
.flight-stats div {
    display: flex;
    flex-direction: column-reverse;
    min-width: 0;
}

.flight-stats div + div {
    border-left: 1px solid var(--line);
}

dd {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.01em;
}

dt {
    color: var(--dim);
    font-size: 10.5px;
    font-weight: 500;
    white-space: nowrap;
}
</style>
