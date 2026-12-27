// AI page: runs the C++ tokenizer (WebAssembly) and replays its trace.
(function () {
"use strict";

const MERGES = 1500;
const { el, file } = AI;
const root = document.getElementById("tokenization");

let tk = null, training = null, encoded = null, failed = false;

const T = {
    tr: {
        loading: "C++ tokenizer yükleniyor…",
        failed: "Tokenizer yüklenemedi. Sayfayı yenilemeyi dene.",
        empty: "Bir mesaj yaz.",
        words: n => `1 · Metin ${n} parçaya ayrıldı: boşluklar ve noktalama kelimeleri böler.`,
        chars: w => `2 · “${w}” harflerine ayrıldı.`,
        pick: (a, b, r) => `3 · Uygulanabilecek kurallar içinde en eskisi: “${a}” + “${b}” (kural #${r}).`,
        apply: t => `3 · Birleşti: “${t}”.`,
        id: (t, i) => i ? `4 · “${t}” sözlükte ${i} numarasında.` : `4 · “${t}” sözlükte yok, <unk> (0) oldu.`,
        done: (c, n) => `Bitti: ${c} karakter → ${n} token. Modele giren şey bu sayı dizisi.`,
        start: (v, w) => `Eğitim metninde ${w} farklı kelime var. Sözlük ${v} tek karakterle başlıyor.`,
        best: (a, b, c) => `En sık yan yana çift: “${a}” + “${b}”, ${c} kez.`,
        merged: (t, i) => `Yeni token “${t}” sözlüğe ${i} numarasıyla eklendi ve her yerde birleştirildi.`,
        rule: n => `Kural ${n}`, top: "En sık çiftler", examples: "Geçtiği kelimeler", output: "Token numaraları"
    },
    en: {
        loading: "Loading the C++ tokenizer…",
        failed: "The tokenizer could not be loaded. Try reloading the page.",
        empty: "Type a message.",
        words: n => `1 · The text was cut into ${n} pieces: spaces and punctuation separate words.`,
        chars: w => `2 · “${w}” was split into characters.`,
        pick: (a, b, r) => `3 · The oldest rule that applies here: “${a}” + “${b}” (rule #${r}).`,
        apply: t => `3 · Merged: “${t}”.`,
        id: (t, i) => i ? `4 · “${t}” is number ${i} in the vocabulary.` : `4 · “${t}” is not in the vocabulary, so it became <unk> (0).`,
        done: (c, n) => `Done: ${c} characters → ${n} tokens. This list of numbers is what the model receives.`,
        start: (v, w) => `The training text has ${w} distinct words. The vocabulary starts with ${v} single characters.`,
        best: (a, b, c) => `Most frequent neighbouring pair: “${a}” + “${b}”, ${c} times.`,
        merged: (t, i) => `The new token “${t}” joined the vocabulary as number ${i} and was merged everywhere.`,
        rule: n => `Rule ${n}`, top: "Most frequent pairs", examples: "Words containing it", output: "Token ids"
    }
};

function tiles(symbols, marked) {
    const row = el("div", "tiles");
    symbols.forEach((s, i) => row.append(el("span", marked && marked.includes(i) ? "tile hot" : "tile", s)));
    return row;
}

/* ---------- left panel ---------- */
function renderEncode(stage, events, upto) {
    const t = T[AI.lang], e = events[upto];
    const words = events[0].k === "words" ? events[0].words : [];
    const done = events.slice(0, upto + 1).filter(x => x.k === "id");

    const chips = el("div", "words");
    words.forEach((w, i) => chips.append(el("span", i === e.w ? "word hot" : i < (e.w ?? (e.k === "done" ? words.length : 0)) ? "word past" : "word", w)));

    let text = "", view = null;
    if (e.k === "words") text = t.words(words.length);
    else if (e.k === "chars") { text = t.chars(words[e.w]); view = tiles(e.s); }
    else if (e.k === "pick") { text = t.pick(e.s[e.at], e.s[e.at + 1], e.rank + 1); view = tiles(e.s, [e.at, e.at + 1]); }
    else if (e.k === "apply") { text = t.apply(e.s[e.at]); view = tiles(e.s, [e.at]); }
    else if (e.k === "id") { text = t.id(e.token, e.id); view = tiles([e.token], [0]); }
    else text = t.done([...panel.message()].length, e.count);

    const out = el("div", "output");
    done.forEach((x, i) => {
        const pill = el("span", x === e ? "pill hot" : "pill");
        pill.append(el("b", "", x.token), el("small", "", x.id));
        pill.style.setProperty("--hue", (195 + i * 37) % 130 + 180);
        out.append(pill);
    });

    stage.textContent = "";
    stage.append(chips, el("p", "say", text));
    if (view) stage.append(view);
    if (done.length) stage.append(el("h4", "", t.output), out);
    if (e.k === "done") stage.append(el("code", "ids", "[" + encoded.ids.join(", ") + "]"));
}

function renderTrain(stage, events, upto) {
    const t = T[AI.lang], e = events[upto];
    stage.textContent = "";
    if (e.k === "start") {
        stage.append(el("p", "say", t.start(e.vocab, e.words)));
        stage.append(tiles(training.vocab.slice(1, e.vocab)));
    } else if (e.k === "best") {
        stage.append(el("h4", "", t.rule(e.step + 1)), el("p", "say", t.best(e.a, e.b, e.count)));
        stage.append(el("h4", "", t.top));
        const bars = el("div", "bars");
        e.top.forEach(([a, b, c]) => {
            const row = el("div", a === e.a && b === e.b ? "bar hot" : "bar");
            const fill = el("i");
            fill.style.width = (100 * c / e.top[0][2]) + "%";
            row.append(el("span", "", a + " + " + b), fill, el("small", "", c));
            bars.append(row);
        });
        stage.append(bars, el("h4", "", t.examples));
        e.examples.forEach(symbols => {
            const marked = [];
            symbols.forEach((s, i) => { if (s === e.a && symbols[i + 1] === e.b) marked.push(i, i + 1); });
            stage.append(tiles(symbols, marked));
        });
    } else {
        stage.append(el("h4", "", t.rule(e.step + 1)), el("p", "say", t.merged(e.token, e.id)), tiles([e.token], [0]));
    }
}

function encodeMessage(autoplay) {
    if (!tk) return;
    const text = panel.message();
    encoded = text ? JSON.parse(tk.ccall("tk_encode", "string", ["string"], [text])) : null;
    panel.set(encoded, autoplay);
}

const panel = AI.lab(root, {
    formMode: "encode",
    hint: () => T[AI.lang][failed ? "failed" : tk ? "empty" : "loading"],
    submit: () => encodeMessage(true),
    mode: mode => panel.set(mode === "encode" ? encoded : training),
    render(stage, data, step, mode) {
        (mode === "encode" ? renderEncode : renderTrain)(stage, data.events, step);
        stage.scrollTop = mode === "encode" ? stage.scrollHeight : 0;
    }
});

AI.onShow("tokenization", () => Promise.all([
    createTokenizer({ locateFile: name => "ai/tokenizer/" + name }),
    file("ai/tokenizer/corpus.txt"),
    file("ai/tokenizer/tokenizer.cpp")
]).then(([module, corpus, source]) => {
    tk = module;
    panel.showCode(source);
    training = JSON.parse(tk.ccall("tk_train", "string", ["string", "number"], [corpus, MERGES]));
    panel.ready();
    if (panel.mode === "encode") encodeMessage(false); else panel.set(training);
}).catch(err => {
    console.error(err);
    failed = true;
    panel.render();
}));

})();
