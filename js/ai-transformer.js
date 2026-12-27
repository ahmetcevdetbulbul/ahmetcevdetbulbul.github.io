// Part 5: the Transformer block, computed by transformer.cpp (WebAssembly).
(function () {
"use strict";

const { el, file } = AI;
const root = document.getElementById("transformer");
const LAYERS = 3;
const STAGES = ["norm1", "head", "join", "add1", "norm2", "ffn", "add2"];
const LABELS = { norm1: "norm", head: "4 heads", join: "join", add1: "+ input", norm2: "norm", ffn: "feed-forward", add2: "+ input" };

// name, vocabulary, context length, vector size, layers
const MODELS = [
    ["bu sayfa|this page", 1540, 128, 16, 3],
    ["GPT-2 small", 50257, 1024, 768, 12],
    ["GPT-2 XL", 50257, 1024, 1600, 48],
    ["GPT-3", 50257, 2048, 12288, 96]
];

let tr = null, pos = null, model = null, flow = null, sizes = null, chosen = 1, failed = false;
let tokens = [];

const T = {
    tr: {
        loading: "C++ kodu yükleniyor…", failed: "Yüklenemedi. Sayfayı yenilemeyi dene.", empty: "Bir mesaj yaz.",
        input: "Girdi: token + konum vektörleri (her satır bir token).",
        norm1: "Layer norm: her satır ortalaması 0, yayılımı 1 olacak şekilde ölçeklendi.",
        head: h => `${h}. dikkat kafası kendi ağırlıklarını hesapladı.`,
        join: "Dört kafanın çıktıları yan yana eklendi ve bir matrisle karıştırıldı.",
        add1: "Residual: dikkatin sonucu, bloğun girdisinin üzerine eklendi.",
        norm2: "İkinci layer norm.",
        ffn: "İleri besleme: her token tek başına 16 → 64 → 16 sayılık küçük bir ağdan geçti.",
        add2: "Residual: bu da üzerine eklendi. Blok bitti.",
        output: n => `${n} blok sonunda çıkan matris. Bir sonraki bölümde bundan sonraki kelime seçilecek.`,
        random: "Ağırlıklar rastgele: burada veri akışını ve boyutları görüyorsun, eğitilmiş bir davranışı değil.",
        block: (a, b) => `Blok ${a}/${b}`,
        parts: ["Embedding tabloları", "Dikkat katmanları", "İleri besleme katmanları", "Normalizasyonlar"],
        total: "öğrenilmesi gereken sayı (parametre)",
        dims: (v, c, d, l) => `sözlük ${v} · bağlam ${c} · vektör ${d} · blok ${l}`
    },
    en: {
        loading: "Loading the C++ code…", failed: "Could not load. Try reloading the page.", empty: "Type a message.",
        input: "Input: token + position vectors (one row per token).",
        norm1: "Layer norm: every row rescaled to mean 0 and spread 1.",
        head: h => `Attention head ${h} computed its own weights.`,
        join: "The outputs of the four heads were placed side by side and mixed by a matrix.",
        add1: "Residual: the result of attention was added on top of the block’s input.",
        norm2: "The second layer norm.",
        ffn: "Feed-forward: each token went alone through a small 16 → 64 → 16 network.",
        add2: "Residual: added on top again. The block is done.",
        output: n => `The matrix after ${n} blocks. In the next part the following word is chosen from it.`,
        random: "The weights are random: this shows the flow of data and the shapes, not a trained behaviour.",
        block: (a, b) => `Block ${a}/${b}`,
        parts: ["Embedding tables", "Attention layers", "Feed-forward layers", "Normalizations"],
        total: "numbers to be learned (parameters)",
        dims: (v, c, d, l) => `vocabulary ${v} · context ${c} · vector ${d} · blocks ${l}`
    }
};

function matrix(rows) {
    const box = el("div", "matrix plain"), max = Math.max(1e-9, ...rows.flat().map(Math.abs));
    rows.forEach((r, i) => {
        const line = el("div");
        line.append(el("b", "", tokens[i]));
        r.forEach(v => {
            const c = el("i");
            c.style.background = `hsla(${v >= 0 ? 32 : 210},90%,55%,${0.1 + 0.9 * Math.min(1, Math.abs(v) / max)})`;
            c.title = v.toFixed(3);
            line.append(c);
        });
        box.append(line);
    });
    return box;
}

function attentionSquare(weights) {
    const n = tokens.length, grid = el("div", "square");
    grid.style.gridTemplateColumns = `repeat(${n},1fr)`;
    for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
            const cell = el("i");
            if (j <= i) {
                cell.style.background = `rgba(251,191,36,${0.06 + 0.94 * weights[i][j]})`;
                cell.title = `${tokens[i]} → ${tokens[j]}: ${weights[i][j].toFixed(2)}`;
            }
            grid.append(cell);
        }
    return grid;
}

function renderFlow(stage, events, upto) {
    const t = T[AI.lang], e = events[upto];
    stage.textContent = "";
    const inBlock = STAGES.includes(e.k);
    // which block are we in? count the finished ones
    const layer = events.slice(0, upto).filter(x => x.k === "add2").length;

    const bar = el("div", "flow");
    bar.append(el("b", "", t.block(Math.min(layer, LAYERS - 1) + 1, LAYERS)));
    const at = e.k === "input" ? -1 : inBlock ? STAGES.indexOf(e.k) : STAGES.length;
    STAGES.forEach((s, i) => bar.append(el("span", i === at ? "hot" : i < at ? "past" : "", LABELS[s])));
    stage.append(bar);

    if (e.k === "head") {
        stage.append(el("p", "say", t.head(e.head + 1)));
        const heads = el("div", "heads");
        events.slice(upto - e.head, upto + 1).forEach(h => {
            const box = el("div");
            box.append(el("p", "rowname", "head " + (h.head + 1)), attentionSquare(h.w));
            heads.append(box);
        });
        stage.append(heads);
    } else {
        stage.append(el("p", "say", e.k === "output" ? t.output(e.layer) : t[e.k]), matrix(e.x));
    }
    stage.append(el("p", "hint", t.random));
    stage.scrollTop = 0;
}

/* ---------- how big is it? ---------- */
function count(index) {
    chosen = index;
    const [, ...size] = MODELS[index];
    const e = JSON.parse(tr.ccall("tr_count", "string", ["number", "number", "number", "number"], size)).events[0];
    const names = ["embeddings", "attention", "feedforward", "norms", "total"];
    return { events: names.map((k, i) => ({ k, parts: e.parts, total: e.total, upto: i })) };
}

function renderSize(stage, events, step) {
    const t = T[AI.lang], e = events[step];
    const format = v => v.toLocaleString(AI.lang === "tr" ? "tr-TR" : "en-US");
    stage.textContent = "";
    const buttons = el("div", "models");
    MODELS.forEach(([name], i) => {
        const b = el("button", i === chosen ? "on" : "", name.split("|")[AI.lang === "tr" ? 0 : name.includes("|") ? 1 : 0]);
        b.type = "button";
        b.onclick = () => { sizes = count(i); panel.set(sizes, true); };
        buttons.append(b);
    });
    const [, v, c, d, l] = MODELS[chosen];
    stage.append(buttons, el("p", "stat", t.dims(format(v), format(c), format(d), l)));
    const bars = el("div");
    t.parts.forEach((name, i) => {
        if (i > e.upto) return;
        const share = e.parts[i] / e.total;
        bars.append(el("p", "rowname", `${name} · ${format(e.parts[i])} (${(100 * share).toFixed(share < 0.01 ? 2 : 1)}%)`));
        const bar = el("div", "bar hot"), fill = el("i");
        bar.style.gridTemplateColumns = "1fr";
        fill.style.width = Math.max(0.5, 100 * share) + "%";
        bar.append(fill);
        bars.append(bar);
    });
    stage.append(bars);
    if (e.upto === 4) stage.append(el("p", "total", format(e.total)), el("p", "hint", t.total));
}

function run(autoplay) {
    if (!tr) return;
    const text = panel.message();
    flow = null;
    if (text) {
        const looked = model.lookup(text).events;
        const rows = looked.filter(e => e.k === "row");
        tokens = looked[0].tokens;
        const dim = looked[0].dim;
        const bytes = flat => new Uint8Array(Float32Array.from(flat).buffer);
        const summed = JSON.parse(pos.ccall("pos_add", "string", ["array", "number", "number"],
            [bytes(rows.flatMap(r => r.v)), rows.length, dim])).events.filter(e => e.k === "add");
        flow = JSON.parse(tr.ccall("tr_run", "string", ["array", "number", "number", "number"],
            [bytes(summed.flatMap(e => e.sum)), rows.length, dim, LAYERS]));
    }
    panel.set(panel.mode === "flow" ? flow : sizes, autoplay);
}

const panel = AI.lab(root, {
    formMode: "flow",
    hint: () => T[AI.lang][failed ? "failed" : tr ? "empty" : "loading"],
    submit: () => run(true),
    mode: mode => panel.set(mode === "flow" ? flow : sizes, false),
    render(stage, data, step, mode) {
        (mode === "flow" ? renderFlow : renderSize)(stage, data.events, step);
    }
});

AI.onShow("transformer", () => {
    panel.render();
    Promise.all([
        createTransformer({ locateFile: name => "ai/transformer/" + name }),
        createPosition({ locateFile: name => "ai/position/" + name }),
        AI.tokenModel(),
        file("ai/transformer/transformer.cpp")
    ]).then(([module, position, tokenModel, source]) => {
        tr = module;
        pos = position;
        model = tokenModel;
        sizes = count(chosen);
        panel.showCode(source);
        panel.ready();
        run(false);
    }).catch(err => {
        console.error(err);
        failed = true;
        panel.render();
    });
});

})();
