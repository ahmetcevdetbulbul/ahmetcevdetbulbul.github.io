// node ai/tokenizer/measure.js [merges] [corpus]
// How well does the tokenizer cut sentences that are NOT in its training text?
const fs = require("fs");
const createTokenizer = require("./tokenizer.js");

const TEST = [
    "Merhaba, bugün nasılsın?", "Yarın sabah erkenden işe gitmem gerekiyor.", "Bu akşam ailemle birlikte yemek yedik.",
    "Küçük çocuk parkta arkadaşlarıyla oynuyor.", "Yeni bir bilgisayar almak istiyorum.", "Lütfen bana yardım eder misiniz?",
    "Kış aylarında hava çok soğuk olur.", "Öğrenciler sınav için ders çalışıyorlar.",
    "Hello, how was your day?", "I need to go to work early tomorrow.", "We had dinner with our family tonight.",
    "The children are playing in the park with their friends.", "I would like to buy a new computer.",
    "Could you please help me with this problem?", "It is usually very cold in the winter.", "The students are studying for their exam.",
];

createTokenizer().then(tk => {
    const merges = +process.argv[2] || 1500;
    const corpus = fs.readFileSync(process.argv[3] || __dirname + "/corpus.txt", "utf8");
    const t = Date.now();
    const trained = JSON.parse(tk.ccall("tk_train", "string", ["string", "number"], [corpus, merges]));
    const ms = Date.now() - t;
    let words = 0, tokens = 0, whole = 0;
    for (const s of TEST) {
        for (const w of s.match(/\p{L}+/gu)) {
            const r = JSON.parse(tk.ccall("tk_encode", "string", ["string"], [w]));
            words++; tokens += r.ids.length; whole += r.ids.length === 1;
        }
    }
    const show = s => JSON.parse(tk.ccall("tk_encode", "string", ["string"], [s])).tokens.join("|");
    console.log(`merges ${merges}: vocab ${trained.vocab.length}, train ${ms} ms, ` +
        `${(tokens / words).toFixed(2)} tokens per word, ${(100 * whole / words).toFixed(0)}% of words in one token, ` +
        `corpus ${corpus.split(/\s+/).length} words`);
    console.log(" ", show("Merhaba, bugün nasılsın?"), "//", show("Küçük kedi süt içiyor."), "//", show("The little cat drinks milk."));
});
