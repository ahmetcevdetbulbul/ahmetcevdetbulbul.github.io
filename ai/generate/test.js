// node ai/generate/test.js
const fs = require("fs");
const createGenerate = require("./generate.js");

let failed = 0;
const check = (name, ok, extra = "") => { if (!ok) failed++; console.log((ok ? "ok    " : "FAIL  ") + name + "  " + extra); };

createGenerate().then(m => {
    m.ccall("lm_tokenizer", "number", ["string", "number"], [fs.readFileSync(__dirname + "/bpe.txt", "utf8"), 900]);
    const weights = fs.readFileSync(__dirname + "/weights.bin");
    const at = m._malloc(weights.length);
    m.HEAPU8.set(weights, at);
    check("weights load", m._lm_load(at, weights.length) === 1);
    m._free(at);

    const run = (prompt, t, k, seed) => JSON.parse(m.ccall("lm_generate", "string",
        ["string", "number", "number", "number"], [prompt, t, k, seed])).events;
    const text = events => events.at(-1).text;
    for (const p of ["küçük kedi", "köpek", "the cat says", "my mother drinks", "kırmızı araba", "the hungry rabbit", ""])
        console.log(JSON.stringify(p), "->", text(run(p, 0.1, 1, 1)), "|", text(run(p, 1.0, 20, 2)));

    const animals = [["the cat says", "meow"], ["the dog says", "woof"], ["the cow says", "moo"]];
    check("greedy continuation knows the animal sounds or habits", animals.every(([p, s]) => text(run(p, 0.1, 1, 1)).includes(s)));
    check("same seed, same text", text(run("kedi", 1, 20, 7)) === text(run("kedi", 1, 20, 7)));
    const events = run("küçük kedi", 0.8, 5, 3);
    check("top-k keeps at most k tokens", events.filter(e => e.k === "topk").every(e => e.top.filter(x => x[1] > 0).length <= 5));

    const t = Date.now();
    const out = JSON.parse(m.ccall("lm_compare", "string", ["string", "number", "number"], ["kedi", 40, 5])).events;
    console.log("9 sentences in", Date.now() - t, "ms");
    out.forEach(e => console.log(" T=" + e.t, e.texts.join(" / ")));

    if (fs.existsSync(__dirname + "/check.json")) {
        const ref = JSON.parse(fs.readFileSync(__dirname + "/check.json"));
        const mine = JSON.parse(m.ccall("lm_logits", "string", ["string"], [ref.prompt]));
        check("C++ gives the same logits as PyTorch", Math.max(...mine.map((v, i) => Math.abs(v - ref.logits[i]))) < 0.02);
    }
    process.exitCode = failed ? 1 : 0;
});
