import {
    flightStats,
    formatDistance,
    formatDuration,
    groundDistance,
} from "@/shared/lib/flightStats.js";
import { DataflashDataExtractor } from "@/features/loader/extractors/dataflashDataExtractor.js";
import { DjiDataExtractor } from "@/features/loader/extractors/djiDataExtractor.js";
import { MavlinkDataExtractor } from "@/features/loader/extractors/mavlinkDataExtractor.js";

// a value every second, from second `from` up to and including `to`
function perSecond(from, to, value) {
    const times = [];
    for (let second = from; second <= to; second++) {
        times.push(second * 1000);
    }
    return { times, values: times.map(() => value) };
}

describe("flightStats", () => {
    test("counts the time in the air and the distance while armed", () => {
        const stats = flightStats(
            {
                armed: [
                    [20000, true],
                    [80000, false],
                ],
                speed: perSecond(0, 100, 10),
                throttle: [],
            },
            [],
        );
        expect(stats.airTime).toBeCloseTo(60);
        expect(stats.distance).toBeCloseTo(600);
        expect(stats.maxFromHome).toBeNull();
    });

    test("a hover is in the air, but goes nowhere", () => {
        const stats = flightStats(
            {
                armed: [],
                speed: perSecond(0, 60, 0.1),
                throttle: [perSecond(0, 60, 0), perSecond(0, 60, 40)],
            },
            [],
        );
        expect(stats.airTime).toBeCloseTo(60);
        expect(stats.distance).toBe(0);
    });

    test("standing on the ground armed is neither", () => {
        const stats = flightStats(
            {
                armed: [[0, true]],
                speed: perSecond(0, 60, 0.1),
                throttle: [perSecond(0, 60, 5)],
            },
            [],
        );
        expect(stats.airTime).toBe(0);
        expect(stats.distance).toBe(0);
    });

    test("does not count a long gap as flown", () => {
        const stats = flightStats(
            {
                armed: [],
                speed: { times: [0, 1000, 601000], values: [20, 20, 20] },
                throttle: [],
            },
            [],
        );
        // 1 s, and 10 s of the 10 minutes
        expect(stats.airTime).toBeCloseTo(11);
        expect(stats.distance).toBeCloseTo(220);
    });

    test("measures from where each flight was armed, not between flights", () => {
        // 0.01 degrees of latitude are about 1112 m
        const trajectory = [
            [10, 50, 0, 0],
            [10, 50.01, 0, 1000],
            // carried away while disarmed
            [10, 51, 0, 5000],
            [10, 51, 0, 8000],
            [10, 51.02, 0, 9000],
            // a glitch
            [80, 0, 0, 9500],
        ];
        const armed = [
            [0, true],
            [4000, false],
            [7000, true],
        ];
        const stats = flightStats(
            { armed, speed: null, throttle: [] },
            trajectory,
        );
        expect(stats.maxFromHome).toBeCloseTo(
            groundDistance([10, 51], [10, 51.02]),
        );
        expect(stats.maxFromHome / 2223.9).toBeCloseTo(1, 3);
    });

    test("a log without speed, throttle or positions has nothing to tell", () => {
        expect(
            flightStats({ armed: [], speed: null, throttle: [] }, []),
        ).toEqual({ airTime: null, distance: null, maxFromHome: null });
    });
});

describe("extractFlightSeries", () => {
    test("DataFlash: events, the GPS with a fix and throttle in percent", () => {
        const series = DataflashDataExtractor.extractFlightSeries({
            EV: { time_boot_ms: [5, 8, 9], Id: [11, 25, 10] },
            "GPS[0]": { time_boot_ms: [1], Spd: [3], Status: [1] },
            "GPS[1]": { time_boot_ms: [1, 2], Spd: [0, 7], Status: [1, 3] },
            CTUN: { time_boot_ms: [1, 2], ThO: [0, 0.5] },
        });
        // disarmed first: it was armed from the start
        expect(series.armed).toEqual([
            [-Infinity, true],
            [5, false],
            [9, true],
        ]);
        expect(series.speed).toEqual({ times: [2], values: [7] });
        expect(series.throttle).toEqual([{ times: [1, 2], values: [0, 50] }]);
    });

    test("DataFlash: Plane's STAT, and a log that was never armed", () => {
        expect(
            DataflashDataExtractor.extractFlightSeries({
                STAT: { time_boot_ms: [1, 2, 3, 4], Armed: [0, 1, 1, 0] },
                CTUN: { time_boot_ms: [1], ThO: [35] },
            }),
        ).toEqual({
            armed: [
                [1, false],
                [2, true],
                [4, false],
            ],
            speed: null,
            throttle: [{ times: [1], values: [35] }],
        });
        const parameter = (value) => ({
            PARM: { Name: ["LOG_DISARMED"], Value: [value] },
        });
        const armedWith = (value) =>
            DataflashDataExtractor.extractFlightSeries(parameter(value)).armed;
        expect(armedWith(1)).toEqual([[-Infinity, false]]);
        expect(armedWith(0)).toEqual([]);
    });

    test("MAVLink: heartbeats and VFR_HUD", () => {
        expect(
            MavlinkDataExtractor.extractFlightSeries({
                HEARTBEAT: {
                    time_boot_ms: [0, 1000, 2000],
                    type: [2, 2, 2],
                    base_mode: [81, 209, 209],
                },
                VFR_HUD: {
                    time_boot_ms: [10],
                    groundspeed: [4],
                    throttle: [30],
                },
            }),
        ).toEqual({
            armed: [
                [0, false],
                [1000, true],
            ],
            speed: { times: [10], values: [4] },
            throttle: [{ times: [10], values: [30] }],
        });
    });

    test("DJI: its own motor and ground flags", () => {
        expect(
            DjiDataExtractor.extractFlightSeries({
                OSD: {
                    time_boot_ms: [0, 100, 200],
                    isMotorOn: [false, true, true],
                    isOnGround: [true, true, false],
                    xSpeed: [0, 0, 3],
                    ySpeed: [0, 0, 4],
                },
            }),
        ).toEqual({
            armed: [
                [0, false],
                [100, true],
            ],
            speed: { times: [0, 100, 200], values: [0, 0, 5] },
            throttle: [{ times: [0, 100, 200], values: [0, 0, 100] }],
        });
    });
});

describe("formatting", () => {
    test("durations", () => {
        expect(formatDuration(0)).toBe("0:00");
        expect(formatDuration(761.4)).toBe("12:41");
        expect(formatDuration(3599.7)).toBe("1:00:00");
        expect(formatDuration(3723)).toBe("1:02:03");
    });

    test("distances", () => {
        expect(formatDistance(0)).toBe("0 m");
        expect(formatDistance(850.4)).toBe("850 m");
        expect(formatDistance(999.7)).toBe("1.0 km");
        expect(formatDistance(18437)).toBe("18.4 km");
        expect(formatDistance(99960)).toBe("100 km");
    });
});
