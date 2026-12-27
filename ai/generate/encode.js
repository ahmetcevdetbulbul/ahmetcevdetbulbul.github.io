// node encode.js  -> ids.json: the corpus as token ids, made by the same C++
// tokenizer the page uses.
const fs = require("fs");
const createGenerate = require("./generate.js");

createGenerate().then(m => {
    const read = f => fs.readFileSync(__dirname + "/" + f, "utf8");
    const vocab = m.ccall("lm_tokenizer", "number", ["string", "number"], [read("bpe.txt"), 900]);
    const lines = read("corpus.txt").trim().split("\n");
    const sentences = [];
    for (let i = 0; i < lines.length; i += 2000) {
        const out = m.ccall("lm_encode", "string", ["string"], [lines.slice(i, i + 2000).join("\n")]);
        for (const l of out.trim().split("\n")) sentences.push(l.trim().split(" ").map(Number));
    }
    const dot = Number(m.ccall("lm_encode", "string", ["string"], ["."]).trim());
    fs.writeFileSync(__dirname + "/ids.json", JSON.stringify({ vocab, dot, sentences, prompt: lines[lines.length - 1] }));
    console.log("vocabulary", vocab, "sentences", sentences.length,
        "mean tokens", (sentences.reduce((a, s) => a + s.length, 0) / sentences.length).toFixed(1));
});
