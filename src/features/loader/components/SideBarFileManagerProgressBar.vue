<template>
    <div class="progress1" :class="{ done: percent > 99 }">
        <div class="progress-head">
            <span>{{ percent < 100 ? "Loading" : complete }}</span>
            <span v-if="percent < 100" class="pct"
                >{{ percent.toFixed(1) }}%</span
            >
        </div>
        <div
            class="ui-bar"
            role="progressbar"
            :aria-valuenow="percent"
            aria-valuemin="0"
            aria-valuemax="100"
        >
            <i :style="{ width: percent + '%' }"></i>
        </div>
    </div>
</template>

<script>
export default {
    name: "Progress",
    props: {
        percent: { type: Number, required: true },
        complete: { type: String, default: "" },
    },
};
</script>

<style scoped>
.progress1 {
    padding: 12px 14px;
    border: 1px solid var(--line);
    border-radius: var(--radius-ctl);
    background: var(--fill);
}

.progress-head {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 8px;
    color: var(--text);
    font-weight: 600;
}

.pct {
    color: var(--muted);
    font: 12px var(--mono);
}

/* the finished bar stays a few seconds, then fades away */
.done {
    animation: fade-out 5s ease-in 5s forwards;
}

@keyframes fade-out {
    to {
        opacity: 0;
        overflow: hidden;
    }
}
</style>
