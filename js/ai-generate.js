// Part 6: a small trained GPT writes text, computed by generate.cpp (WebAssembly).
(function () {
"use strict";

const { el, file } = AI;
const root = document.getElementById("next-word");
const q = role => root.querySelector("[data-role=" + role + "]");

let lm = null, steps = null, compared = null, failed = false;

const T = {
    tr: {
        loading: "C++ kodu ve eğitilmiş ağırlıklar yükleniyor…", failed: "Yüklenemedi. Sayfayı yenilemeyi dene.",
        ids: "Mesajın tokenlara ayrıldı. Baştaki “.” modele yeni bir cümle başladığını söyler.",
        forward: "Model şu ana kadarki tokenlara bakıyor: embedding, 2 Transformer bloğu.",
        logits: "1 · Her token için ham puan (logit). En yüksek 8 tanesi:",
        softmax: "2 · Temperature uygulandı ve softmax ile olasılığa çevrildi.",
        topk: "3 · Top-k: soluk olanlar elendi, kalanların toplamı yine 1.",
        pick: r => `4 · Zar ${r} geldi. Yeşil token seçildi ve cümleye eklendi.`,
        done: "Cümle bitti. “Devam ettir”e tekrar basarsan zar yeniden atılır.",
        compare: t => `temperature ${t}: aynı başlangıçtan üç deneme`,
        note: "Model yalnızca kısa kalıp cümlelerle eğitildi."
    },
    en: {
        loading: "Loading the C++ code and the trained weights…", failed: "Could not load. Try reloading the page.",
        ids: "Your message was split into tokens. The leading “.” tells the model a new sentence starts.",
        forward: "The model reads the tokens so far: embedding, 2 Transformer blocks.",
        logits: "1 · A raw score (logit) for every token. The 8 highest:",
        softmax: "2 · Temperature applied, then softmax turned the scores into probabilities.",
        topk: "3 · Top-k: faded ones are dropped, the rest add up to 1 again.",
        pick: r => `4 · The dice showed ${r}. The green token was picked and appended.`,
        done: "The sentence is finished. Press “Continue it” again to roll the dice anew.",
        compare: t => `temperature ${t}: three tries from the same start`,
        note: "The model was trained only on short template sentences."
    }
};

const join = tokens => tokens.join("").replace(/▁/g, " ").trim();

/* the sentence as it stands at event number `upto` */
function written(events, upto) {
    const box = el("div", "written");
    const given = events[0].tokens.slice(1);
    const added = events.slice(0, upto + 1).filter(e => e.k === "pick").map(e => e.token);
    const before = join(given), all = join(given.concat(added));
    box.append(document.createTextNode(before), el("b", "", all.slice(before.length)));
    return box;
}

function bars(events, upto) {
    const e = events[upto], list = el("div");
    let top = e.top, won = null;
    if (e.k === "pick") {
        // show the distribution the token was drawn from
        top = events[upto - 1].top;
        won = e.token;
    }
    const max = e.k === "logits" ? Math.max(...top.map(x => Math.abs(x[1]))) : 1;
    top.forEach(([token, value]) => {
        const kept = e.k === "logits" || value > 0;
        const line = el("div", "choice" + (kept ? "" : " out") + (token === won ? " won" : ""));
        const bar = el("i");
        bar.style.width = Math.max(0, 100 * value / max) + "%";
        const track = el("span");
        track.append(bar);
        line.append(el("span", "", token), track, el("small", "", e.k === "logits" ? value.toFixed(1) : (100 * value).toFixed(1) + "%"));
        list.append(line);
    });
    if (won && !top.some(x => x[0] === won)) list.append(el("div", "choice won", "… " + won));
    return list;
}

function renderSteps(stage, events, upto) {
    const t = T[AI.lang], e = events[upto];
    stage.textContent = "";
    stage.append(written(events, e.k === "done" ? upto : upto));
    if (e.k === "ids" || e.k === "forward") {
        const box = el("div", "words");
        (e.tokens || e.context).forEach(token => box.append(el("span", "word", token)));
        stage.append(el("p", "say", t[e.k]), box);
    } else if (e.k === "done") {
        stage.append(el("p", "say", t.done));
    } else {
        stage.append(el("p", "say", e.k === "pick" ? t.pick(e.r.toFixed(2)) : t[e.k]), bars(events, upto));
    }
    stage.append(el("p", "hint", t.note));
    stage.scrollTop = 0;
}

function renderCompare(stage, events, upto) {
    const t = T[AI.lang];
    stage.textContent = "";
    events.slice(0, upto + 1).forEach(e => {
        stage.append(el("p", "rowname", t.compare(e.t)));
        e.texts.forEach(text => stage.append(el("p", "sample", text)));
    });
    stage.append(el("p", "hint", t.note));
    stage.scrollTop = stage.scrollHeight;
}

function run(autoplay) {
    if (!lm) return;
    const prompt = panel.message(), k = +q("topk").value;
    const seed = Math.floor(Math.random() * 1e9);
    if (panel.mode === "steps") {
        steps = JSON.parse(lm.ccall("lm_generate", "string", ["string", "number", "number", "number"],
            [prompt, +q("temperature").value, k, seed]));
        panel.set(steps, autoplay);
    } else {
        compared = JSON.parse(lm.ccall("lm_compare", "string", ["string", "number", "number"], [prompt, k, seed]));
        panel.set(compared, autoplay);
    }
}

const panel = AI.lab(root, {
    formMode: null,
    hint: () => T[AI.lang][failed ? "failed" : "loading"],
    submit: () => run(true),
    mode: mode => {
        q("temperature-row").hidden = mode !== "steps";
        const have = mode === "steps" ? steps : compared;
        if (have) panel.set(have, false); else run(false);
    },
    render(stage, data, step, mode) {
        (mode === "steps" ? renderSteps : renderCompare)(stage, data.events, step);
    }
});

q("temperature").oninput = () => { q("temperature-value").textContent = (+q("temperature").value).toFixed(1); };
q("temperature").onchange = q("topk").onchange = () => run(false);

AI.onShow("next-word", () => {
    panel.render();
    const binary = path => fetch(path).then(r => {
        if (!r.ok) throw new Error(path + " " + r.status);
        return r.arrayBuffer();
    });
    Promise.all([
        createGenerate({ locateFile: name => "ai/generate/" + name }),
        file("ai/generate/bpe.txt"),
        binary("ai/generate/weights.bin"),
        file("ai/generate/generate.cpp")
    ]).then(([module, words, weights, source]) => {
        module.ccall("lm_tokenizer", "number", ["string", "number"], [words, 900]);
        const bytes = new Uint8Array(weights);
        // ccall copies arrays to the small stack, so the weights go on the heap
        const at = module._malloc(bytes.length);
        module.HEAPU8.set(bytes, at);
        const ok = module._lm_load(at, bytes.length);
        module._free(at);
        if (!ok) throw new Error("weights.bin does not match the tokenizer");
        lm = module;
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
