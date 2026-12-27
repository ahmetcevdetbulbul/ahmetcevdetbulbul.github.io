// node ai/position/test.js
const createPosition = require("./position.js");

let failed = 0;
const check = (name, ok) => { if (!ok) failed++; console.log((ok ? "ok    " : "FAIL  ") + name); };
const near = (a, b, tol = 1e-3) => Math.abs(a - b) < tol;

createPosition().then(m => {
    const dim = 16, count = 5;
    const values = Float32Array.from({ length: dim * count }, (_, i) => Math.sin(i * 7.3));
    const bytes = new Uint8Array(values.buffer);
    const call = name => JSON.parse(m.ccall(name, "string", ["array", "number", "number"], [bytes, count, dim])).events;

    const add = call("pos_add");
    const adds = add.filter(e => e.k === "add");
    check("one addition per token", adds.length === count);
    check("sinusoid matches the formula", adds.every(e => e.p.every((v, d) => {
        const angle = e.pos / Math.pow(10000, 2 * Math.floor(d / 2) / dim);
        return near(v, d % 2 ? Math.cos(angle) : Math.sin(angle));
    })));
    check("sum = token + position", adds.every(e => e.sum.every((v, d) => near(v, e.x[d] + e.p[d]))));
    const table = add.find(e => e.k === "similar").table;
    check("a position is most similar to itself", table.every((row, i) => near(row[i], 1) && Math.max(...row) <= 1.001));

    const rope = call("pos_rope");
    const turns = rope.filter(e => e.k === "rotate");
    const length = v => Math.hypot(...v);
    check("rotation keeps the length", turns.every(e => near(length(e.x), length(e.y))));
    check("position 0 is not rotated", turns[0].y.every((v, d) => near(v, turns[0].x[d])));
    const shifts = rope.filter(e => e.k === "shift");
    check("score depends only on the distance", shifts.every(s => near(s.near, shifts[0].near, 0.01) && near(s.far, shifts[0].far, 0.01)));
    console.log(failed ? failed + " failed" : "all passed");
    process.exitCode = failed ? 1 : 0;
});
