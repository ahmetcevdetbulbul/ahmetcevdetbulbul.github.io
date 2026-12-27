// Part 7: a tiny GPT trained in the browser by train.cpp (WebAssembly).
(function () {
"use strict";

const { el, file } = AI;
const SVG = "http://www.w3.org/2000/svg";
const root = document.getElementById("training");
const q = role => root.querySelector("[data-role=" + role + "]");

const CHUNK = 10, CHUNKS = 60;
const TABLES = ["words", "positions", "query", "key", "value", "output", "ffn up", "ffn down"];

let tn = null, corpus = "", one = null, live = null, timer = null, failed = false;

const T = {
    tr: {
        loading: "C++ kodu yükleniyor…", failed: "Yüklenemedi. Sayfayı yenilemeyi dene.",
        empty: "Bildiği kelimelerle bir cümle yaz, örneğin “kedi süt yiyor” veya “the dog says woof”.",
        forward: "1 · İleri geçiş: her konumda doğru sonraki kelimeye verilen olasılık.",
        again: "5 · Aynı cümle, güncellemeden sonra.",
        loss: v => `2 · Kayıp: olasılıkların eksi logaritmalarının ortalaması = ${v}`,
        backward: "3 · Geri yayılım: her tablo ne kadar değişmek istiyor (gradyanın büyüklüğü).",
        update: "4 · Güncelleme: en çok değişmek isteyen 4 sayı.",
        word: "okunan", next: "doğru sonraki", p: "olasılık", was: "önce", weight: "kelime [sayı no]", old: "eski", grad: "gradyan", now: "yeni",
        better: (a, b) => `Bu cümledeki kayıp ${a} → ${b}. “Bir adım eğit”e tekrar bas, düşmeye devam eder.`,
        step: (n, l, h) => `Adım ${n} · eğitim kaybı ${l} · kontrol kaybı ${h}`,
        legend: "camgöbeği: eğitim cümleleri · turuncu: eğitimde hiç görmediği kontrol cümleleri",
        samples: "Model şu an ne yazıyor?"
    },
    en: {
        loading: "Loading the C++ code…", failed: "Could not load. Try reloading the page.",
        empty: "Type a sentence with words it knows, e.g. “the dog says woof” or “kedi süt yiyor”.",
        forward: "1 · Forward pass: the probability given to the right next word at each position.",
        again: "5 · The same sentence after the update.",
        loss: v => `2 · Loss: the average of minus the logarithm of those probabilities = ${v}`,
        backward: "3 · Backpropagation: how much each table wants to change (size of its gradient).",
        update: "4 · Update: the 4 numbers that wanted to change the most.",
        word: "read", next: "right next", p: "probability", was: "before", weight: "word [number]", old: "old", grad: "gradient", now: "new",
        better: (a, b) => `Loss on this sentence ${a} → ${b}. Press “Train one step” again and it keeps falling.`,
        step: (n, l, h) => `Step ${n} · training loss ${l} · check loss ${h}`,
        legend: "cyan: training sentences · orange: check sentences it never trains on",
        samples: "What does the model write now?"
    }
};

function table(head, rows) {
    const t = el("table", "shifts"), top = el("tr");
    head.forEach(h => top.append(el("th", "", h)));
    t.append(top);
    rows.forEach(r => {
        const line = el("tr");
        r.forEach(v => line.append(el("td", "", v)));
        t.append(line);
    });
    return t;
}

const percent = v => (100 * v).toFixed(1) + "%";

function renderOne(stage, events, upto) {
    const t = T[AI.lang], e = events[upto];
    stage.textContent = "";
    if (e.k === "forward") {
        const after = !!e.was;
        const head = [t.word, t.next].concat(after ? [t.was] : [], [t.p]);
        const rows = e.words.map((w, i) => [w, e.next[i]].concat(after ? [percent(e.was[i])] : [], [percent(e.p[i])]));
        stage.append(el("p", "say", after ? t.again : t.forward), table(head, rows));
        if (after) stage.append(el("p", "hint", t.better(e.before.toFixed(3), e.loss.toFixed(3))));
    } else if (e.k === "loss") {
        stage.append(el("p", "say", t.loss(e.loss.toFixed(3))),
            table([t.next, t.p, "-log p"], e.p.map((p, i) => [events[0].next[i], percent(p), (-Math.log(p + 1e-9)).toFixed(3)])));
    } else if (e.k === "backward") {
        stage.append(el("p", "say", t.backward));
        const max = Math.max(...e.g, 1e-9);
        e.g.forEach((g, i) => {
            const line = el("div", "choice"), track = el("span"), bar = el("i");
            bar.style.width = 100 * g / max + "%";
            track.append(bar);
            line.append(el("span", "", TABLES[i]), track, el("small", "", g.toFixed(2)));
            stage.append(line);
        });
    } else {
        stage.append(el("p", "say", t.update), table([t.weight, t.old, t.grad, t.now],
            e.who.map((w, i) => [w, e.old[i].toFixed(3), e.grad[i].toFixed(3), e.now[i].toFixed(3)])));
    }
    stage.scrollTop = 0;
}

function chart(events) {
    const W = 520, H = 180, svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("class", "chart");
    const top = Math.max(...events.map(e => Math.max(e.loss, e.held)), 1);
    const last = Math.max(events[events.length - 1].step, CHUNK * CHUNKS);
    const add = (tag, attrs, text) => {
        const node = document.createElementNS(SVG, tag);
        Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
        if (text) node.textContent = text;
        svg.append(node);
    };
    [["held", "#fbbf24"], ["loss", "#22d3ee"]].forEach(([key, color]) => {
        const points = events.map(e => `${8 + (W - 16) * e.step / last},${H - 8 - (H - 16) * e[key] / top}`).join(" ");
        add("polyline", { points, fill: "none", stroke: color, "stroke-width": 2.5, "stroke-linejoin": "round" });
    });
    add("text", { x: 10, y: 16, fill: "#64748b", "font-size": 11 }, top.toFixed(1));
    add("text", { x: 10, y: H - 10, fill: "#64748b", "font-size": 11 }, "0");
    return svg;
}

function renderLive(stage, events, upto) {
    const t = T[AI.lang], e = events[upto];
    stage.textContent = "";
    stage.append(el("p", "say", t.step(e.step, e.loss.toFixed(2), e.held.toFixed(2))), chart(events.slice(0, upto + 1)),
        el("p", "hint", t.legend), el("h4", "", t.samples));
    e.samples.forEach(s => stage.append(el("p", "sample", s)));
    stage.scrollTop = 0;
}

const stop = () => { clearTimeout(timer); timer = null; q("train").disabled = !tn; };

/* a fresh, untrained model */
function reset() {
    stop();
    live = { events: [JSON.parse(tn.ccall("tn_reset", "string", ["string"], [corpus]))] };
    one = null;
    panel.set(panel.mode === "live" ? live : one);
}

function train() {
    let left = CHUNKS;
    q("train").disabled = true;
    const chunk = () => {
        live.events.push(JSON.parse(tn.ccall("tn_train", "string", ["number", "number"], [CHUNK, +q("rate").value])));
        panel.end();
        // a short pause so the curve can be watched
        if (--left) timer = setTimeout(chunk, 90); else stop();
    };
    panel.set(live);
    chunk();
}

function step(autoplay) {
    if (!tn) return;
    const out = JSON.parse(tn.ccall("tn_one", "string", ["string", "number"], [panel.message(), +q("rate").value]));
    one = out.events.length ? out : null;
    panel.set(one, autoplay);
}

const panel = AI.lab(root, {
    formMode: "one",
    hint: () => T[AI.lang][failed ? "failed" : tn ? "empty" : "loading"],
    submit: () => step(true),
    mode: mode => {
        stop();
        root.querySelectorAll(".knobs .live").forEach(b => b.hidden = mode !== "live");
        panel.set(mode === "live" ? live : one);
        if (mode === "live") panel.end();
    },
    render(stage, data, index, mode) {
        (mode === "live" ? renderLive : renderOne)(stage, data.events, index);
    }
});

q("train").onclick = train;
q("reset").onclick = reset;

AI.onShow("training", () => {
    panel.render();
    Promise.all([
        createTraining({ locateFile: name => "ai/training/" + name }),
        file("ai/training/sentences.txt"),
        file("ai/training/train.cpp"),
        file("ai/training/autograd.cpp")
    ]).then(([module, text, main, grad]) => {
        tn = module;
        corpus = text;
        panel.showCode(main + "\n" + grad);
        panel.ready();
        q("train").disabled = q("reset").disabled = false;
        // the example step runs on a throwaway model; live training starts from zero
        reset();
        step(false);
        const example = one;
        reset();
        one = example;
        panel.set(one);
    }).catch(err => {
        console.error(err);
        failed = true;
        panel.render();
    });
});

})();
