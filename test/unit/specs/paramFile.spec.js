import { paramFileContent, paramFileName } from "@/shared/lib/paramFile.js";

describe("parameter file", () => {
    test("one NAME,value per line, with Windows line ends and nothing else", () => {
        expect(paramFileContent({ ACRO_LOCKING: 2, ADSB_TYPE: 0 })).toBe(
            "ACRO_LOCKING,2\r\nADSB_TYPE,0\r\n",
        );
        expect(paramFileContent({})).toBe("");
    });

    test("is sorted as the planners sort it", () => {
        const values = { ARSPD2_TYPE: 0, ARSPD_USE: 1, ARSPD_TYPE: 8 };
        expect(paramFileContent(values)).toBe(
            "ARSPD_TYPE,8\r\nARSPD_USE,1\r\nARSPD2_TYPE,0\r\n",
        );
    });

    test("writes the digits of a 32-bit float, and whole numbers in full", () => {
        const value = (v) => paramFileContent({ A: Math.fround(v) }).trim();
        expect(value(0.1)).toBe("A,0.1");
        expect(value(0.03256627)).toBe("A,0.03256627");
        expect(value(-154.3277)).toBe("A,-154.3277");
        expect(value(101899.9)).toBe("A,101899.9");
        expect(value(16777216)).toBe("A,16777216");
        expect(value(-1)).toBe("A,-1");
    });

    test("is named after the log", () => {
        expect(paramFileName("00000012.BIN")).toBe("00000012.params");
        expect(paramFileName("flight 5.2.tlog")).toBe("flight 5.2.params");
        expect(paramFileName("sample")).toBe("sample.params");
    });
});
