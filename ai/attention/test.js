// node ai/attention/test.js
const fs = require("fs");
const path = require("path");
const createAttention = require("./attention.js");

let failed = 0;
const check = (name, ok, extra = "") => { if (!ok) failed++; console.log((ok ? "ok    " : "FAIL  ") + name + "  " + extra); };

createAttention().then(m => {
    const dim = 16, count = 6;
    const bytes = new Uint8Array(Float32Array.from({ length: dim * count }, (_, i) => Math.sin(i * 3.1)).buffer);
    const events = JSON.parse(m.ccall("att_run", "string", ["array", "number", "number"], [bytes, count, dim])).events;
    const soft = events.filter(e => e.k === "softmax");
    check("one weight row per token", soft.length === count);
    check("no looking at the future", soft.every((e, i) => e.w.length === i + 1));
    check("weights add up to 1", soft.every(e => Math.abs(e.w.reduce((a, b) => a + b, 0) - 1) < 0.01));
    const v = events[0].v, mix = events.filter(e => e.k === "mix");
    check("output is the weighted sum of values", mix.every((e, i) => e.out.every((x, d) =>
        Math.abs(x - soft[i].w.reduce((s, w, j) => s + w * v[j][d], 0)) < 0.01)));

    const corpus = fs.readFileSync(path.join(__dirname, "sentences.txt"), "utf8");
    const examples = ["kedi bugün bahçede miyavlar", "köpek sabah sessizce yine havlar", "aslan evde akşam uzakta kükrer",
                      "the cow outside today says moo", "the bird now here again says tweet", "the sheep there often says baa"].join("\n");
    const t = Date.now();
    const out = JSON.parse(m.ccall("att_train", "string", ["string", "string"], [corpus, examples])).events;
    console.log("training", Date.now() - t, "ms");
    for (const snap of [out[0], out[3], out.at(-1)])
        console.log(snap.step, snap.rows.map(r => `${r.guess}(${r.p.toFixed(2)}) on-animal=${r.w[r.words[0] === "the" ? 1 : 0].toFixed(2)}`).join("  "));
    const last = out.at(-1).rows;
    check("every example is finished correctly", last.every(r => r.guess === r.answer));
    check("the model looks at the animal", last.every(r => r.w[r.words[0] === "the" ? 1 : 0] > 0.6));
    process.exitCode = failed ? 1 : 0;
});
