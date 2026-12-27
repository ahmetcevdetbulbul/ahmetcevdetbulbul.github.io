// node ai/embedding/test.js
const fs = require("fs");
const path = require("path");
const createEmbedding = require("./embedding.js");

let failed = 0;
const check = (name, ok, extra = "") => {
    if (!ok) failed++;
    console.log((ok ? "ok    " : "FAIL  ") + name + (ok ? "  " + extra : "  " + extra));
};
const read = p => fs.readFileSync(path.join(__dirname, p), "utf8");

const GROUPS = {
    en: ["cat dog bird horse rabbit lion", "bread apple cheese soup rice banana",
         "water milk tea coffee juice", "red blue green yellow white", "car train plane ship bus"],
    tr: ["kedi köpek kuş at tavşan aslan", "ekmek elma peynir çorba pilav muz",
         "su süt çay kahve ayran", "kırmızı mavi yeşil sarı beyaz", "araba tren uçak gemi otobüs"]
};
const cos = (a, b) => {
    const d = (x, y) => x.reduce((s, v, i) => s + v * y[i], 0);
    return d(a, b) / Math.sqrt(d(a, a) * d(b, b));
};

createEmbedding().then(em => {
    let t = Date.now();
    em.ccall("em_prepare", null, ["string", "string"], [read("../tokenizer/corpus.txt"), read("words.txt")]);
    console.log("token embeddings:", Date.now() - t, "ms");

    const look = JSON.parse(em.ccall("em_lookup", "string", ["string"], ["Merhaba, yapay zeka!"]));
    const rows = look.events.filter(e => e.k === "row");
    check("one row per token", rows.length === look.events[0].ids.length, rows.length);
    check("rows have 16 numbers", rows.every(r => r.v.length === 16 && r.v.every(Number.isFinite)));

    const shown = [...GROUPS.en, ...GROUPS.tr].join(" ");
    t = Date.now();
    const out = JSON.parse(em.ccall("em_train_words", "string", ["string", "string"], [read("words.txt"), shown]));
    console.log("word embeddings:", Date.now() - t, "ms, vocabulary", out.vocab, "events", out.events.length);
    check("all shown words known", out.words.length === shown.split(" ").length, out.words.length);
    const last = out.events.filter(e => e.k === "epoch").at(-1);
    const first = out.events.find(e => e.k === "epoch");
    const score = snap => {
        let hit = 0, total = 0;
        for (const lang of ["en", "tr"]) for (const g of GROUPS[lang]) for (const w of g.split(" ")) {
            const i = out.words.indexOf(w);
            const sameLang = GROUPS[lang].join(" ").split(" ");
            const best = sameLang.filter(o => o !== w)
                .sort((a, b) => cos(snap.rows[i], snap.rows[out.words.indexOf(b)]) - cos(snap.rows[i], snap.rows[out.words.indexOf(a)]))[0];
            total++;
            if (g.split(" ").includes(best)) hit++;
        }
        return hit / total;
    };
    check("before training neighbours are random", score(first) < 0.5, score(first).toFixed(2));
    check("after training the nearest word is in the same group", score(last) > 0.85, score(last).toFixed(2));
    console.log("pair sample:", JSON.stringify(out.events.find(e => e.k === "pair"), (k, v) => (k === "v" ? undefined : v)));
    console.log(failed ? failed + " failed" : "all passed");
    process.exit(failed ? 1 : 0);
});
