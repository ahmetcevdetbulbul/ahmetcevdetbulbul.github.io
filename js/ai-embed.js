// Part 2: token embeddings, computed by embedding.cpp (WebAssembly).
(function () {
"use strict";

const { el, file } = AI;
const SVG = "http://www.w3.org/2000/svg";
const root = document.getElementById("embedding");

const GROUPS = [
    { color: "#22d3ee", tr: "hayvanlar", en: "animals", words: { tr: "kedi köpek kuş at tavşan aslan", en: "cat dog bird horse rabbit lion" } },
    { color: "#f59e0b", tr: "yiyecekler", en: "food", words: { tr: "ekmek elma peynir çorba pilav muz", en: "bread apple cheese soup rice banana" } },
    { color: "#60a5fa", tr: "içecekler", en: "drinks", words: { tr: "su süt çay kahve ayran", en: "water milk tea coffee juice" } },
    { color: "#f472b6", tr: "renkler", en: "colours", words: { tr: "kırmızı mavi yeşil sarı beyaz", en: "red blue green yellow white" } },
    { color: "#4ade80", tr: "araçlar", en: "vehicles", words: { tr: "araba tren uçak gemi otobüs", en: "car train plane ship bus" } }
];

let em = null, lookup = null, learning = null, failed = false;
let map = null;                 // the SVG map and its projections, per language

const T = {
    tr: {
        loading: "C++ kodu yükleniyor ve vektörler eğitiliyor…", failed: "Yüklenemedi. Sayfayı yenilemeyi dene.", empty: "Bir mesaj yaz.",
        ids: (n, v, d) => `Mesajın ${n} token. Tablo: ${v} satır × ${d} sütun.`,
        row: (t, i) => `“${t}” → tablonun ${i} numaralı satırı kopyalandı.`,
        done: (n, d) => `Modele giren şey artık ${n} × ${d} boyutunda bir matris. Her satır bir token.`,
        near: "Bu tabloda en yakın tokenlar",
        small: "Eğitim metni küçük olduğu için token komşulukları her zaman anlamlı değil. Anlamın nasıl oluştuğunu ikinci sekmede gör.",
        epoch: n => n ? `Metnin üzerinden ${n}. geçiş sonrası.` : "Başlangıç: vektörler rastgele, hepsi neredeyse aynı yerde.",
        pair: (a, b) => `“${a}” ile “${b}” metinde yan yana: vektörleri birbirine yaklaştırılıyor, rastgele 5 kelimeninki uzaklaştırılıyor.`,
        score: (a, b) => `yan yana olma tahmini: ${a} → ${b}`,
        map: "16 boyutlu vektörlerin 2 boyuta izdüşümü (PCA)"
    },
    en: {
        loading: "Loading the C++ code and training the vectors…", failed: "Could not load. Try reloading the page.", empty: "Type a message.",
        ids: (n, v, d) => `Your message is ${n} tokens. The table is ${v} rows × ${d} columns.`,
        row: (t, i) => `“${t}” → row ${i} of the table was copied.`,
        done: (n, d) => `What enters the model is now a ${n} × ${d} matrix: one row per token.`,
        near: "Closest tokens in this table",
        small: "The training text is small, so token neighbours are not always meaningful. The second tab shows how meaning forms.",
        epoch: n => n ? `After pass ${n} over the text.` : "Start: vectors are random and all sit in almost the same place.",
        pair: (a, b) => `“${a}” and “${b}” appear side by side: their vectors are pulled together and those of 5 random words pushed away.`,
        score: (a, b) => `predicted chance of being neighbours: ${a} → ${b}`,
        map: "The 16-dimensional vectors projected to 2 dimensions (PCA)"
    }
};

/* orange = positive, blue = negative, brighter = larger */
const heat = (v, max) => `hsla(${v >= 0 ? 32 : 210},90%,55%,${0.12 + 0.88 * Math.min(1, Math.abs(v) / max)})`;
const maxAbs = rows => Math.max(1e-9, ...rows.map(r => Math.max(...r.map(Math.abs))));

function vector(values) {
    const box = el("div", "vector"), max = maxAbs([values]);
    values.forEach(v => {
        const cell = el("span", "", v.toFixed(2));
        cell.style.background = heat(v, max);
        box.append(cell);
    });
    return box;
}

function renderLookup(stage, events, upto) {
    const t = T[AI.lang], e = events[upto], info = events[0];
    const done = events.slice(0, upto + 1).filter(x => x.k === "row");
    stage.textContent = "";

    const words = el("div", "words");
    info.tokens.forEach((token, i) => {
        const cls = e.k === "row" && i === done.length - 1 ? "word hot" : i < done.length ? "word past" : "word";
        words.append(el("span", cls, token + " · " + info.ids[i]));
    });
    stage.append(words);

    if (e.k === "ids") stage.append(el("p", "say", t.ids(info.tokens.length, info.size, info.dim)));
    else if (e.k === "row") {
        stage.append(el("p", "say", t.row(e.token, e.id)), vector(e.v), el("h4", "", t.near));
        const near = el("div", "near");
        e.near.forEach(([token, score]) => {
            const item = el("span", "", token);
            item.append(el("small", "", score.toFixed(2)));
            near.append(item);
        });
        stage.append(near, el("p", "hint", t.small));
    } else {
        stage.append(el("p", "say", t.done(e.count, e.dim)));
    }

    if (e.k === "done") {
        const matrix = el("div", "matrix"), max = maxAbs(done.map(r => r.v));
        done.forEach(r => {
            const line = el("div");
            line.append(el("b", "", r.token));
            r.v.forEach(v => {
                const cell = el("i");
                cell.style.background = heat(v, max);
                cell.title = v.toFixed(3);
                line.append(cell);
            });
            matrix.append(line);
        });
        stage.append(matrix);
    }
    stage.scrollTop = 0;
}

/* ---------- the word map ---------- */

// first two principal components, by power iteration
function projector(rows) {
    const dim = rows[0].length;
    const mean = Array.from({ length: dim }, (_, d) => rows.reduce((s, r) => s + r[d], 0) / rows.length);
    let data = rows.map(r => r.map((v, d) => v - mean[d]));
    const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
    const axes = [0, 1].map(k => {
        let axis = Array.from({ length: dim }, (_, d) => Math.cos(d * (k + 1) + 1));
        for (let it = 0; it < 80; it++) {
            const next = new Array(dim).fill(0);
            data.forEach(r => { const p = dot(r, axis); r.forEach((v, d) => next[d] += p * v); });
            const len = Math.sqrt(dot(next, next)) || 1;
            axis = next.map(v => v / len);
        }
        data = data.map(r => { const p = dot(r, axis); return r.map((v, d) => v - p * axis[d]); });
        return axis;
    });
    return row => axes.map(a => dot(row.map((v, d) => v - mean[d]), a));
}

function buildMap(lang) {
    const last = learning.events.filter(e => e.k === "epoch").pop();
    const items = [];
    GROUPS.forEach(g => g.words[lang].split(" ").forEach(word => {
        const i = learning.words.indexOf(word);
        if (i >= 0) items.push({ word, i, color: g.color });
    }));
    const project = projector(items.map(it => last.rows[it.i]));
    const extent = Math.max(...items.map(it => Math.max(...project(last.rows[it.i]).map(Math.abs))));

    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "map");
    svg.setAttribute("viewBox", "0 0 500 410");
    items.forEach(it => {
        const g = document.createElementNS(SVG, "g");
        const dot = document.createElementNS(SVG, "circle");
        dot.setAttribute("r", 5);
        dot.setAttribute("fill", it.color);
        const label = document.createElementNS(SVG, "text");
        label.setAttribute("x", 8);
        label.setAttribute("y", 4);
        label.textContent = it.word;
        g.append(dot, label);
        svg.append(g);
        it.node = g;
    });
    const legend = el("div", "legend");
    GROUPS.forEach(group => {
        const item = el("span", "", group[lang]);
        const mark = el("i");
        mark.style.background = group.color;
        item.prepend(mark);
        legend.append(item);
    });
    return {
        lang, svg, legend,
        place(rows, hot) {
            const placed = [];
            items.map(it => {
                const [x, y] = project(rows[it.i]);
                return { it, x: 225 + 195 * x / extent, y: 205 + 180 * y / extent };
            }).sort((a, b) => a.y - b.y).forEach(({ it, x, y }) => {
                // dots stay where they are; only labels move down to stay readable
                let label = y;
                while (placed.some(p => Math.abs(p.x - x) < 56 && Math.abs(p.y - label) < 12)) label += 3;
                placed.push({ x, y: label });
                it.node.style.transform = `translate(${x}px, ${y}px)`;
                it.node.lastChild.setAttribute("y", 4 + label - y);
                it.node.classList.toggle("hot", hot.includes(it.word));
            });
        }
    };
}

function renderLearning(stage, events, upto) {
    const t = T[AI.lang], e = events[upto];
    if (!map || map.lang !== AI.lang) map = buildMap(AI.lang);
    let info = stage.querySelector(".info");
    // keep the map element between steps so the dots can glide
    if (!info || map.svg.parentNode !== stage) {
        stage.textContent = "";
        info = el("div", "info");
        stage.append(info, map.svg, map.legend, el("p", "hint", t.map));
    }
    info.textContent = "";
    const epoch = events.slice(0, upto + 1).filter(x => x.k === "epoch").pop();
    if (e.k === "epoch") {
        info.append(el("p", "say", t.epoch(e.epoch)));
    } else {
        info.append(el("p", "say", t.pair(e.word, e.other)),
                    el("p", "stat", t.score(e.before.toFixed(3), e.after.toFixed(3))));
    }
    map.place(epoch.rows, e.k === "pair" ? [e.word, e.other] : []);
    stage.scrollTop = 0;
}

function lookupMessage(autoplay) {
    if (!em) return;
    const text = panel.message();
    lookup = text ? JSON.parse(em.ccall("em_lookup", "string", ["string"], [text])) : null;
    panel.set(lookup, autoplay);
}

const panel = AI.lab(root, {
    formMode: "lookup",
    hint: () => T[AI.lang][failed ? "failed" : em ? "empty" : "loading"],
    submit: () => lookupMessage(true),
    mode: mode => panel.set(mode === "lookup" ? lookup : learning),
    render(stage, data, step, mode) {
        (mode === "lookup" ? renderLookup : renderLearning)(stage, data.events, step);
    }
});

AI.onShow("embedding", () => {
    panel.render();
    Promise.all([
        createEmbedding({ locateFile: name => "ai/embedding/" + name }),
        file("ai/tokenizer/corpus.txt"),
        file("ai/embedding/words.txt"),
        file("ai/embedding/embedding.cpp")
    ]).then(([module, corpus, wordText, source]) => {
        panel.showCode(source);
        // let the page paint before the (one second) training blocks it
        setTimeout(() => {
            em = module;
            em.ccall("em_prepare", null, ["string", "string"], [corpus, wordText]);
            const shown = GROUPS.map(g => g.words.tr + " " + g.words.en).join(" ");
            learning = JSON.parse(em.ccall("em_train_words", "string", ["string", "string"], [wordText, shown]));
            panel.ready();
            if (panel.mode === "lookup") lookupMessage(false); else panel.set(learning);
        }, 50);
    }).catch(err => {
        console.error(err);
        failed = true;
        panel.render();
    });
});

})();
