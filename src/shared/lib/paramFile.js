// Parameter files as TitanPlanner and Mission Planner save them: one NAME,value per line, sorted by
// name, with Windows line ends and nothing else.

// the planners' order: ARSPD_TYPE before ARSPD2_TYPE
const byName = new Intl.Collator("en").compare;

// Parameters are 32-bit floats, 0.1 is 0.10000000149011612 in the log: 7 digits are the ones that
// count. Whole numbers (device ids, bitmasks) keep all of theirs.
function formatValue(value) {
    const number = Number(value);
    return String(
        Number.isInteger(number) ? number : Number(number.toPrecision(7)),
    );
}

// values: { NAME: value }
export function paramFileContent(values) {
    return Object.keys(values)
        .sort(byName)
        .map((name) => `${name},${formatValue(values[name])}\r\n`)
        .join("");
}

// 00000012.bin: 00000012.params
export function paramFileName(logName) {
    return `${logName.replace(/\.(bin|tlog)$/i, "")}.params`;
}
