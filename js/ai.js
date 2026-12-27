// AI page: runs the C++ tokenizer (WebAssembly) and replays its trace.
(function () {
"use strict";

const MERGES = 500;
const $ = id => document.getElementById(id);
const stage = $("stage"), codeBox = $("code"), seek = $("seek"), playBtn = $("play");

let lang = "tr";
try { lang = localStorage.getItem("blog-lang") === "en" ? "en" : "tr"; } catch (e) { /* private mode */ }

let tk = null, training = null, encoded = null;
let mode = "encode", step = 0, timer = null;
const lines = {};           // event name -> code line elements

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

function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
}

function tiles(symbols, marked) {
    const row = el("div", "tiles");
    symbols.forEach((s, i) => row.append(el("span", marked && marked.includes(i) ? "tile hot" : "tile", s)));
    return row;
}

/* ---------- source code panel ---------- */
function showCode(source) {
    const keywords = /\b(const|std|auto|for|if|while|break|return|void|bool|int|struct|static|unsigned|char|size_t|continue|using)\b/g;
    codeBox.textContent = "";
    source.replace(/\r/g, "").split("\n").forEach(raw => {
        if (/^\s*TRACE_/.test(raw) || raw.includes('#include "trace.h"')) return;
        const tags = [...raw.matchAll(/\/\/@(\w+)/g)].map(m => m[1]);
        const text = raw.replace(/\s*\/\/@\w+/g, "");
        const line = el("span", "line");
        const at = text.indexOf("//");
        const body = at < 0 ? text : text.slice(0, at);
        // keywords only: everything goes in as text nodes, never as HTML
        body.split(keywords).forEach((part, i) => line.append(i % 2 ? el("i", "kw", part) : document.createTextNode(part)));
        if (at >= 0) line.append(el("i", "cm", text.slice(at)));
        tags.forEach(t => (lines[t] = lines[t] || []).push(line));
        codeBox.append(line);
    });
}

function highlight(kind) {
    codeBox.querySelectorAll(".line.on").forEach(l => l.classList.remove("on"));
    const hit = lines[kind] || [];
    hit.forEach(l => l.classList.add("on"));
    if (hit.length) {
        // scroll only the code panel, never the page; show the last block (the call site)
        const target = hit[hit.length - 1];
        codeBox.scrollTo({ top: target.offsetTop - codeBox.clientHeight / 2, behavior: "smooth" });
    }
}

/* ---------- left panel ---------- */
function renderEncode(events, upto) {
    const t = T[lang], e = events[upto];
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
    else text = t.done([...$("message").value].length, e.count);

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

function renderTrain(events, upto) {
    const t = T[lang], e = events[upto];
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

/* ---------- playback ---------- */
const trace = () => mode === "encode" ? encoded : training;

function render() {
    const data = trace();
    if (!data || !data.events.length) {
        stage.textContent = "";
        stage.append(el("p", "hint", tk ? T[lang].empty : T[lang].loading));
        $("counter").textContent = "";
        highlight("");
        return;
    }
    const n = data.events.length;
    step = Math.max(0, Math.min(step, n - 1));
    seek.max = n - 1;
    seek.value = step;
    $("counter").textContent = (step + 1) + " / " + n;
    (mode === "encode" ? renderEncode : renderTrain)(data.events, step);
    highlight(data.events[step].k);
    stage.scrollTop = mode === "encode" ? stage.scrollHeight : 0;
}

function pause() {
    clearInterval(timer);
    timer = null;
    playBtn.textContent = "▶";
}

function play() {
    const data = trace();
    if (!data) return;
    pause();
    if (step >= data.events.length - 1) step = 0;
    playBtn.textContent = "❚❚";
    render();
    timer = setInterval(() => {
        if (step >= trace().events.length - 1) return pause();
        step++;
        render();
    }, +$("speed").value);
}

const go = to => { pause(); step = to; render(); };

function encodeMessage(autoplay) {
    if (!tk) return;
    const text = $("message").value.trim();
    encoded = text ? JSON.parse(tk.ccall("tk_encode", "string", ["string"], [text])) : null;
    step = 0;
    pause();
    if (autoplay && encoded) play(); else render();
}

function setMode(next) {
    mode = next;
    document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.mode === next));
    $("form").classList.toggle("off", next !== "encode");
    go(0);
}

function setLang(next) {
    lang = next;
    document.documentElement.lang = next;
    document.querySelectorAll(".lang button").forEach(b => b.classList.toggle("on", b.dataset.set === next));
    try { localStorage.setItem("blog-lang", next); } catch (e) { /* private mode */ }
    render();
}

$("form").addEventListener("submit", e => { e.preventDefault(); encodeMessage(true); });
$("first").onclick = () => go(0);
$("prev").onclick = () => go(step - 1);
$("next").onclick = () => go(step + 1);
playBtn.onclick = () => timer ? pause() : play();
seek.oninput = () => go(+seek.value);
$("speed").onchange = () => { if (timer) play(); };
document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => setMode(b.dataset.mode));
document.querySelectorAll(".lang button").forEach(b => b.onclick = () => setLang(b.dataset.set));

setLang(lang);

const file = path => fetch(path).then(r => {
    if (!r.ok) throw new Error(path + " " + r.status);
    return r.text();
});

Promise.all([
    createTokenizer({ locateFile: name => "ai/tokenizer/" + name }),
    file("ai/tokenizer/corpus.txt"),
    file("ai/tokenizer/tokenizer.cpp")
]).then(([module, corpus, source]) => {
    tk = module;
    showCode(source);
    training = JSON.parse(tk.ccall("tk_train", "string", ["string", "number"], [corpus, MERGES]));
    $("go").disabled = false;
    encodeMessage(false);
}).catch(err => {
    console.error(err);
    stage.textContent = "";
    stage.append(el("p", "hint", T[lang].failed));
});

})();
