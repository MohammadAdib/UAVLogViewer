// The flight's totals under the file name (FlightStats.vue): time in the air, distance flown and the
// farthest from home. Counted as TitanPlanner counts them (CurrentState and FlightRecord), so that
// both say about the same for a flight; over the whole log, all its flights together.

// in the air: armed, with more throttle or ground speed than this
const FLYING_THROTTLE = 12; // %
const FLYING_SPEED = 3; // m/s
// slower than this is standing still: GPS noise, not distance (ArduPilot's OSD uses the same)
const STANDING_STILL_SPEED = 0.178; // m/s
// a longer gap in the log is not counted as flown at the speed before it
const MAX_GAP_MS = 10000;
// a position this far from home is a glitch
const MAX_HOME_DISTANCE = 500000; // m
const EARTH_RADIUS = 6371008.8; // m

// Reads a series ({ times, values }, times in order) forwards: its last value at or before each
// time asked for, 0 before the first and once that value is older than MAX_GAP_MS
function reader({ times, values }) {
    let i = -1;
    return (time) => {
        while (i + 1 < times.length && times[i + 1] <= time) {
            i++;
        }
        return i >= 0 && time - times[i] <= MAX_GAP_MS ? values[i] : 0;
    };
}

// Which arming a time belongs to (times asked for in order): its number, or -1 while disarmed.
// A log that doesn't say (no changes) is one flight from start to end.
function armingReader(changes) {
    let i = -1;
    return (time) => {
        if (changes.length === 0) {
            return 0;
        }
        while (i + 1 < changes.length && changes[i + 1][0] <= time) {
            i++;
        }
        return i >= 0 && changes[i][1] ? i : -1;
    };
}

// metres between two [longitude, latitude] points in degrees, along the ground
export function groundDistance(a, b) {
    const radians = Math.PI / 180;
    const dLat = (b[1] - a[1]) * radians;
    const dLon = (b[0] - a[0]) * radians;
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(a[1] * radians) *
            Math.cos(b[1] * radians) *
            Math.sin(dLon / 2) ** 2;
    return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)));
}

function timeAndDistance(armed, speed, throttle) {
    const series = [speed, ...throttle].filter((s) => s?.times.length > 0);
    if (series.length === 0) {
        return { airTime: null, distance: null };
    }
    const times = Float64Array.from(
        series.flatMap((s) => Array.from(s.times)),
    ).sort();
    const arming = armingReader(armed);
    const readSpeed = speed ? reader(speed) : () => 0;
    const readThrottle = throttle.map(reader);

    let airTime = 0;
    let distance = 0;
    for (let i = 0; i + 1 < times.length; i++) {
        const time = times[i];
        const metresPerSecond = readSpeed(time);
        const percent = Math.max(0, ...readThrottle.map((read) => read(time)));
        if (arming(time) < 0) {
            continue;
        }
        const seconds = Math.min(times[i + 1] - time, MAX_GAP_MS) / 1000;
        if (percent > FLYING_THROTTLE || metresPerSecond > FLYING_SPEED) {
            airTime += seconds;
        }
        if (metresPerSecond >= STANDING_STILL_SPEED) {
            distance += metresPerSecond * seconds;
        }
    }
    return { airTime, distance: speed?.times.length > 0 ? distance : null };
}

// home is where the vehicle was armed, where ArduPilot sets it
function farthestFromHome(armed, trajectory) {
    if (trajectory.length === 0) {
        return null;
    }
    const arming = armingReader(armed);
    let flight = -1;
    let home = null;
    let farthest = 0;
    for (const point of trajectory) {
        const current = arming(point[3]);
        if (current < 0) {
            continue;
        }
        if (current !== flight) {
            flight = current;
            home = point;
        }
        const away = groundDistance(home, point);
        if (away < MAX_HOME_DISTANCE) {
            farthest = Math.max(farthest, away);
        }
    }
    return farthest;
}

// series: an extractor's extractFlightSeries(). trajectory: its [longitude, latitude, altitude, time]
// points. airTime in seconds, the distances in metres; null where the log has nothing to tell it.
export function flightStats({ armed, speed, throttle }, trajectory) {
    return {
        ...timeAndDistance(armed, speed, throttle),
        maxFromHome: farthestFromHome(armed, trajectory),
    };
}

// 12:41, or 1:02:41 from an hour up
export function formatDuration(seconds) {
    const total = Math.round(seconds);
    const pad = (value) => String(value).padStart(2, "0");
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    return hours > 0
        ? `${hours}:${pad(minutes)}:${pad(total % 60)}`
        : `${minutes}:${pad(total % 60)}`;
}

// 850 m, 18.4 km, 124 km
export function formatDistance(metres) {
    if (metres < 999.5) {
        return `${Math.round(metres)} m`;
    }
    const km = metres / 1000;
    return `${km.toFixed(km < 99.95 ? 1 : 0)} km`;
}
