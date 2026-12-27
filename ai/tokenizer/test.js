// node ai/tokenizer/test.js
const fs = require("fs");
const path = require("path");
const createTokenizer = require("./tokenizer.js");

const MERGES = 1500;
let failed = 0;
const check = (name, ok, extra = "") => {
    if (!ok) failed++;
    console.log((ok ? "ok    " : "FAIL  ") + name + (ok ? "" : "  " + extra));
};

createTokenizer().then(tk => {
    const corpus = fs.readFileSync(path.join(__dirname, "corpus.txt"), "utf8");
    const t0 = Date.now();
    const training = JSON.parse(tk.ccall("tk_train", "string", ["string", "number"], [corpus, MERGES]));
    const ms = Date.now() - t0;
    const merges = training.events.filter(e => e.k === "merged");
    console.log(`trained: ${training.vocab.length} tokens, ${merges.length} merges, ${ms} ms`);
    console.log("first merges:", merges.slice(0, 8).map(e => e.token).join(" "));
    check("vocabulary has no duplicates", new Set(training.vocab).size === training.vocab.length);

    const encode = s => JSON.parse(tk.ccall("tk_encode", "string", ["string"], [s]));
    for (const s of [
        "Merhaba, yapay zeka öğreniyorum!",
        "The model is learning.",
        "İstanbul'da 3 kedi var?",
        'Quote " and backslash \\ test'
    ]) {
        const r = encode(s);
        const decoded = r.tokens.join("").replace(/▁/g, " ").trim();
        const strip = x => x.replace(/\s+/g, "");
        console.log(JSON.stringify(s), "->", r.tokens.join(" | "));
        if (!r.ids.includes(0)) check("tokens rebuild the text", strip(decoded) === strip(s), decoded);
        check("ids match tokens", r.ids.every((id, i) => training.vocab[id] === r.tokens[i]));
        check("trace ends with done", r.events.at(-1).k === "done" && r.events.at(-1).count === r.ids.length);
    }
    check("unknown symbol becomes <unk>", encode("€").ids.includes(0));
    check("empty text gives no ids", encode("   ").ids.length === 0);
    const long = "Bilgisayar ".repeat(11);
    check("long input works", encode(long).ids.length >= 11);

    console.log(failed ? failed + " failed" : "all passed");
    process.exit(failed ? 1 : 0);
});
