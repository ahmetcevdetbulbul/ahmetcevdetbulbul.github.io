// Part 3: position information, computed by position.cpp (WebAssembly).
(function () {
"use strict";

const { el, file } = AI;
const SVG = "http://www.w3.org/2000/svg";
const root = document.getElementById("position");

let pos = null, model = null, added = null, rotated = null, failed = false;
let tokens = [], similar = null;

const T = {
    tr: {
        loading: "C++ kodu yükleniyor ve vektörler hazırlanıyor…", failed: "Yüklenemedi. Sayfayı yenilemeyi dene.", empty: "Bir mesaj yaz.",
        wave: (t, p) => `“${t}” ${p}. konumda (saymaya 0'dan başlıyoruz). Bu konumun dalga vektörü üretiliyor.`,
        add: t => `Konum vektörü “${t}” vektörüne eklendi. Modele artık bu toplam gider.`,
        token: "token vektörü", position: "konum vektörü", sum: "toplam",
        similar: "Konum vektörleri birbirine ne kadar benziyor? (0–15. konumlar)",
        similarNote: "Parlak köşegen her konumun kendisi. Köşegenden uzaklaştıkça benzerlik genelde azalır: model yakın ve uzak olanı buradan ayırt eder.",
        rotate: (t, p) => `“${t}”: ${p}. konum, her sayı çifti kendi hızında döndürüldü.`,
        pair: i => `çift ${i}`, legend: "gri: önce · camgöbeği: döndürülmüş",
        shift: "İlk tokenı cümlenin iki ayrı yerine koyalım. Skor nerede durduklarına değil, yalnızca aralarındaki mesafeye bağlı:",
        start: "başlangıç", near: "mesafe 1", far: "mesafe 6"
    },
    en: {
        loading: "Loading the C++ code and preparing the vectors…", failed: "Could not load. Try reloading the page.", empty: "Type a message.",
        wave: (t, p) => `“${t}” is at position ${p} (counting from 0). The wave vector of this position is built.`,
        add: t => `The position vector was added to the vector of “${t}”. The sum is what the model receives.`,
        token: "token vector", position: "position vector", sum: "sum",
        similar: "How similar are position vectors to each other? (positions 0–15)",
        similarNote: "The bright diagonal is each position with itself. Similarity generally falls as you move away: this is how near and far are told apart.",
        rotate: (t, p) => `“${t}”: position ${p}, every pair of numbers rotated at its own speed.`,
        pair: i => `pair ${i}`, legend: "grey: before · cyan: rotated",
        shift: "Put the first token at two places of a sentence. The score does not depend on where they are, only on the distance between them:",
        start: "start", near: "distance 1", far: "distance 6"
    }
};

const heat = (v, max) => `hsla(${v >= 0 ? 32 : 210},90%,55%,${0.12 + 0.88 * Math.min(1, Math.abs(v) / max)})`;

function row(stage, name, values, max) {
    stage.append(el("p", "rowname", name));
    const box = el("div", "vector");
    values.forEach(v => {
        const cell = el("span", "", v.toFixed(2));
        cell.style.background = heat(v, max);
        box.append(cell);
    });
    stage.append(box);
}

/* one clock face per pair: the direction is the angle of (x, y) */
function dial(vectors, label) {
    const figure = el("figure");
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "-50 -50 100 100");
    const add = (tag, attrs) => {
        const node = document.createElementNS(SVG, tag);
        Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
        svg.append(node);
    };
    add("circle", { r: 44, fill: "#030917", stroke: "#24385c" });
    const max = Math.max(1e-9, ...vectors.map(v => Math.hypot(v[0], v[1])));
    vectors.forEach(([x, y], i) => {
        const color = i ? "#22d3ee" : "#64748b";
        add("line", { x1: 0, y1: 0, x2: 40 * x / max, y2: -40 * y / max, stroke: color, "stroke-width": 4, "stroke-linecap": "round" });
        add("circle", { cx: 40 * x / max, cy: -40 * y / max, r: 4, fill: color });
    });
    figure.append(svg, document.createTextNode(label));
    return figure;
}

function chips(current) {
    const box = el("div", "words");
    tokens.forEach((token, i) => box.append(el("span", i === current ? "word hot" : i < current ? "word past" : "word", i + " · " + token)));
    return box;
}

function renderAdd(stage, events, upto) {
    const t = T[AI.lang], e = events[upto];
    stage.textContent = "";
    stage.append(chips(e.k === "similar" ? tokens.length : e.pos));
    if (e.k === "wave") {
        stage.append(el("p", "say", t.wave(tokens[e.pos], e.pos)));
        row(stage, t.position, e.p, 1);
    } else if (e.k === "add") {
        const max = Math.max(1, ...e.x.map(Math.abs));
        stage.append(el("p", "say", t.add(tokens[e.pos])));
        row(stage, t.token, e.x, max);
        row(stage, "+ " + t.position, e.p, max);
        row(stage, "= " + t.sum, e.sum, max);
    } else {
        stage.append(el("p", "say", t.similar));
        const grid = el("div", "grid16");
        // stretch the colour scale over the values that really occur
        const low = Math.min(...e.table.flat()), span = 1 - low || 1;
        e.table.forEach((line, a) => line.forEach((v, b) => {
            const cell = el("i");
            cell.style.background = `hsl(32,90%,${8 + 58 * ((v - low) / span) ** 2}%)`;
            cell.title = `${a}, ${b}: ${v.toFixed(2)}`;
            grid.append(cell);
        }));
        stage.append(grid, el("p", "hint", t.similarNote));
    }
    stage.scrollTop = 0;
}

function renderRope(stage, events, upto) {
    const t = T[AI.lang], e = events[upto];
    stage.textContent = "";
    if (e.k === "rotate") {
        stage.append(chips(e.pos), el("p", "say", t.rotate(tokens[e.pos], e.pos)));
        const dials = el("div", "dials");
        // four of the eight pairs, from the fastest to a slow one
        [0, 1, 2, 3].forEach(i => dials.append(dial([[e.x[2 * i], e.x[2 * i + 1]], [e.y[2 * i], e.y[2 * i + 1]]], t.pair(i + 1))));
        stage.append(dials, el("p", "hint", t.legend));
    } else {
        stage.append(el("p", "say", t.shift));
        const table = el("table", "shifts"), head = el("tr");
        [t.start, t.near, t.far].forEach(x => head.append(el("th", "", x)));
        table.append(head);
        events.slice(0, upto + 1).filter(x => x.k === "shift").forEach(x => {
            const line = el("tr");
            [x.start, x.near.toFixed(3), x.far.toFixed(3)].forEach(v => line.append(el("td", "", v)));
            table.append(line);
        });
        stage.append(table);
    }
    stage.scrollTop = 0;
}

function run(autoplay) {
    if (!pos) return;
    const text = panel.message();
    added = rotated = null;
    if (text) {
        // the token vectors come from the embedding table of part 2
        const events = model.lookup(text).events;
        const rows = events.filter(e => e.k === "row");
        tokens = events[0].tokens;
        const bytes = new Uint8Array(Float32Array.from(rows.flatMap(r => r.v)).buffer);
        const call = name => JSON.parse(pos.ccall(name, "string", ["array", "number", "number"], [bytes, rows.length, events[0].dim]));
        added = call("pos_add");
        rotated = call("pos_rope");
    }
    panel.set(panel.mode === "add" ? added : rotated, autoplay);
}

const panel = AI.lab(root, {
    formMode: null,
    hint: () => T[AI.lang][failed ? "failed" : pos ? "empty" : "loading"],
    submit: () => run(true),
    mode: mode => panel.set(mode === "add" ? added : rotated),
    render(stage, data, step, mode) {
        (mode === "add" ? renderAdd : renderRope)(stage, data.events, step);
    }
});

AI.onShow("position", () => {
    panel.render();
    Promise.all([
        createPosition({ locateFile: name => "ai/position/" + name }),
        AI.tokenModel(),
        file("ai/position/position.cpp")
    ]).then(([module, tokenModel, source]) => {
        pos = module;
        model = tokenModel;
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
