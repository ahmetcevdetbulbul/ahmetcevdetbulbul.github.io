// node ai/transformer/test.js
const createTransformer = require("./transformer.js");

let failed = 0;
const check = (name, ok, extra = "") => { if (!ok) failed++; console.log((ok ? "ok    " : "FAIL  ") + name + "  " + extra); };

createTransformer().then(m => {
    const dim = 16, count = 5;
    const bytes = new Uint8Array(Float32Array.from({ length: dim * count }, (_, i) => Math.sin(i * 2.7)).buffer);
    const events = JSON.parse(m.ccall("tr_run", "string", ["array", "number", "number", "number"], [bytes, count, dim, 3])).events;
    const of = k => events.filter(e => e.k === k);
    check("three blocks, four heads each", of("head").length === 12 && of("add2").length === 3);
    check("shape stays tokens x dim", events.filter(e => e.x).every(e => e.x.length === count && e.x[0].length === dim));
    check("layer norm: mean 0, variance 1", of("norm1").every(e => e.x.every(r => {
        const mean = r.reduce((a, b) => a + b, 0) / dim;
        return Math.abs(mean) < 0.01 && Math.abs(r.reduce((a, b) => a + (b - mean) ** 2, 0) / dim - 1) < 0.01;
    })));
    check("residual: output = input + change", of("add1")[0].x.every((r, i) =>
        r.every((v, d) => Math.abs(v - of("input")[0].x[i][d] - of("join")[0].x[i][d]) < 0.01)));
    check("numbers stay finite", events.every(e => (e.x || e.w).every(r => r.every(Number.isFinite))));

    const size = (...a) => JSON.parse(m.ccall("tr_count", "string", ["number", "number", "number", "number"], a)).events[0].total;
    check("GPT-2 small has 124,439,808 parameters", size(50257, 1024, 768, 12) === 124439808, size(50257, 1024, 768, 12));
    const gpt3 = size(50257, 2048, 12288, 96);
    check("GPT-3 is about 175 billion", gpt3 > 1.7e11 && gpt3 < 1.77e11, gpt3);
    process.exitCode = failed ? 1 : 0;
});
