// Part 4: self-attention, computed by attention.cpp (WebAssembly).
(function () {
"use strict";

const { el, file } = AI;
const root = document.getElementById("attention");

const EXAMPLES = {
    tr: ["kedi bugün bahçede miyavlar", "köpek sabah sessizce yine havlar", "aslan evde akşam uzakta kükrer"],
    en: ["the cow outside today says moo", "the bird now here again says tweet", "the sheep there often says baa"]
};

let att = null, pos = null, model = null, stepped = null, training = null, failed = false;
let tokens = [];
const sources = {};

const T = {
    tr: {
        loading: "C++ kodu yükleniyor ve küçük model eğitiliyor…", failed: "Yüklenemedi. Sayfayı yenilemeyi dene.", empty: "Bir mesaj yaz.",
        project: "1 · Her token için query, key ve value üretildi (her satır bir token).",
        score: t => `2 · “${t}” soruyor: kendisinin ve öncekilerin anahtarlarıyla skorlar.`,
        softmax: t => `3 · Softmax: “${t}” için ağırlıklar. Toplamları 1.`,
        mix: t => `4 · “${t}” için yeni vektör: value’ların ağırlıklı karışımı.`,
        random: "Bu sekmede matrisler rastgele: hesabı gösteriyor, henüz anlamlı bir dikkat değil.",
        map: "Satır: soran token · Sütun: bakılan token · Taralı: gelecek (yasak)",
        step: n => n ? `${n} eğitim adımından sonra` : "Eğitimden önce: ağırlıklar rastgele",
        look: "Sarı ne kadar parlaksa, son kelime o kelimeye o kadar çok bakıyor. Sağdaki: modelin tahmini."
    },
    en: {
        loading: "Loading the C++ code and training the tiny model…", failed: "Could not load. Try reloading the page.", empty: "Type a message.",
        project: "1 · A query, a key and a value were made for every token (one row per token).",
        score: t => `2 · “${t}” asks: scores against the keys of itself and the tokens before it.`,
        softmax: t => `3 · Softmax: the weights of “${t}”. They add up to 1.`,
        mix: t => `4 · The new vector of “${t}”: the weighted mix of the values.`,
        random: "The matrices in this tab are random: it shows the calculation, not yet a meaningful attention.",
        map: "Row: the token asking · Column: the token looked at · Hatched: the future (forbidden)",
        step: n => n ? `After ${n} training steps` : "Before training: the weights are random",
        look: "The brighter the yellow, the more the last word looks at that word. On the right: the model’s guess."
    }
};

const heat = (v, max) => `hsla(${v >= 0 ? 32 : 210},90%,55%,${0.1 + 0.9 * Math.min(1, Math.abs(v) / max)})`;

function matrixBlock(name, rows) {
    const box = el("div"), m = el("div", "matrix"), max = Math.max(1e-9, ...rows.flat().map(Math.abs));
    box.append(el("h4", "", name));
    rows.forEach(r => {
        const line = el("div");
        r.forEach(v => { const c = el("i"); c.style.background = heat(v, max); line.append(c); });
        m.append(line);
    });
    box.append(m);
    return box;
}

/* n x n attention table, filled as far as the current step */
function table(events, upto, current) {
    const n = tokens.length, grid = el("div", "att");
    grid.style.gridTemplateColumns = `64px repeat(${n},minmax(0,34px))`;
    grid.append(el("b"));
    tokens.forEach(t => grid.append(el("b", "top", t)));
    const weights = {};
    events.slice(0, upto + 1).forEach(e => { if (e.k === "softmax") weights[e.i] = e.w; });
    tokens.forEach((t, i) => {
        grid.append(el("b", i === current ? "hot" : "", t));
        for (let j = 0; j < n; j++) {
            const cell = el("i", j > i ? "future" : "");
            if (weights[i] && j <= i) {
                const v = weights[i][j];
                cell.style.background = `rgba(251,191,36,${0.08 + 0.92 * v})`;
                cell.title = `${t} → ${tokens[j]}: ${v.toFixed(2)}`;
                if (n <= 9) cell.textContent = v.toFixed(2).slice(1);
            }
            grid.append(cell);
        }
    });
    return grid;
}

function numbers(values, digits, names) {
    const box = el("div", "near");
    values.forEach((v, i) => {
        const item = el("span", "", names[i]);
        item.append(el("small", "", v.toFixed(digits)));
        box.append(item);
    });
    return box;
}

function renderSteps(stage, events, upto) {
    const t = T[AI.lang], e = events[upto];
    stage.textContent = "";
    if (e.k === "project") {
        stage.append(el("p", "say", t.project));
        const three = el("div", "qkv");
        three.append(matrixBlock("query", e.q), matrixBlock("key", e.keys), matrixBlock("value", e.v));
        stage.append(three, el("p", "hint", t.random));
    } else {
        const name = tokens[e.i];
        stage.append(el("p", "say", t[e.k](name)));
        if (e.k === "score") stage.append(numbers(e.s, 2, tokens));
        else if (e.k === "softmax") stage.append(numbers(e.w, 2, tokens));
        else {
            const box = el("div", "vector"), max = Math.max(1e-9, ...e.out.map(Math.abs));
            e.out.forEach(v => { const c = el("span", "", v.toFixed(2)); c.style.background = heat(v, max); box.append(c); });
            stage.append(box);
        }
        stage.append(el("h4", "", AI.lang === "tr" ? "Dikkat tablosu" : "Attention table"), table(events, upto, e.i), el("p", "hint", t.map));
    }
    stage.scrollTop = 0;
}

function renderLearning(stage, events, upto) {
    const t = T[AI.lang], e = events[upto];
    stage.textContent = "";
    stage.append(el("p", "say", t.step(e.step)));
    const offset = AI.lang === "tr" ? 0 : EXAMPLES.tr.length;
    e.rows.slice(offset, offset + EXAMPLES[AI.lang].length).forEach(row => {
        const line = el("div", "sentence");
        row.words.forEach((word, i) => {
            const item = el("span"), tile = el("em", "", word);
            tile.style.background = `rgba(251,191,36,${0.85 * row.w[i]})`;
            item.append(tile, el("small", "", Math.round(100 * row.w[i]) + "%"));
            line.append(item);
        });
        const guess = el("span", row.guess === row.answer ? "guess" : "guess wrong");
        guess.append(el("em", "", "→ " + row.guess), el("small", "", "p=" + row.p.toFixed(2)));
        line.append(guess);
        stage.append(line);
    });
    stage.append(el("p", "hint", t.look));
    stage.scrollTop = 0;
}

function showSource(mode) {
    const name = mode === "steps" ? "attention.cpp" : "toy.cpp";
    root.querySelector("[data-role=filename]").textContent = name;
    if (sources[name]) panel.showCode(sources[name]);
}

function run(autoplay) {
    if (!att) return;
    const text = panel.message();
    stepped = null;
    if (text) {
        // token vectors from part 2, positions from part 3
        const looked = model.lookup(text).events;
        const rows = looked.filter(e => e.k === "row");
        tokens = looked[0].tokens;
        const dim = looked[0].dim;
        const call = (module, fn, flat) => JSON.parse(module.ccall(fn, "string", ["array", "number", "number"],
            [new Uint8Array(Float32Array.from(flat).buffer), rows.length, dim])).events;
        const summed = call(pos, "pos_add", rows.flatMap(r => r.v)).filter(e => e.k === "add");
        const events = call(att, "att_run", summed.flatMap(e => e.sum));
        stepped = { events };
    }
    panel.set(panel.mode === "steps" ? stepped : training, autoplay);
}

const panel = AI.lab(root, {
    formMode: "steps",
    hint: () => T[AI.lang][failed ? "failed" : att ? "empty" : "loading"],
    submit: () => run(true),
    mode: mode => { showSource(mode); panel.set(mode === "steps" ? stepped : training); },
    render(stage, data, step, mode) {
        (mode === "steps" ? renderSteps : renderLearning)(stage, data.events, step);
    }
});

AI.onShow("attention", () => {
    panel.render();
    Promise.all([
        createAttention({ locateFile: name => "ai/attention/" + name }),
        createPosition({ locateFile: name => "ai/position/" + name }),
        AI.tokenModel(),
        file("ai/attention/attention.cpp"),
        file("ai/attention/toy.cpp"),
        file("ai/attention/sentences.txt")
    ]).then(([module, position, tokenModel, main, toy, corpus]) => {
        att = module;
        pos = position;
        model = tokenModel;
        sources["attention.cpp"] = main;
        sources["toy.cpp"] = toy;
        const examples = EXAMPLES.tr.concat(EXAMPLES.en).join("\n");
        training = JSON.parse(att.ccall("att_train", "string", ["string", "string"], [corpus, examples]));
        showSource(panel.mode);
        panel.ready();
        run(false);
    }).catch(err => {
        console.error(err);
        failed = true;
        panel.render();
    });
});

})();
