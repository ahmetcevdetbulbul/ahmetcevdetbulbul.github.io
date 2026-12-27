// Shared pieces of the AI page: language, part switching and the "lab"
// (data on the left, C++ source on the right, playback controls below).
window.AI = (function () {
"use strict";

let lang = "tr";
try { lang = localStorage.getItem("blog-lang") === "en" ? "en" : "tr"; } catch (e) { /* private mode */ }
const langListeners = [], showListeners = {};

function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
}

const file = path => fetch(path).then(r => {
    if (!r.ok) throw new Error(path + " " + r.status);
    return r.text();
});

function lab(root, options) {
    const q = role => root.querySelector("[data-role=" + role + "]");
    const stage = q("stage"), codeBox = q("code"), seek = q("seek"), playBtn = q("play");
    const counter = q("counter"), speed = q("speed"), form = q("form");
    let step = 0, timer = null, data = null, mode = root.querySelector(".tabs button.on").dataset.mode;
    let lines = {};

    function showCode(source) {
        const keywords = /\b(const|std|auto|for|if|while|break|return|void|bool|int|float|struct|static|unsigned|char|size_t|continue|using)\b/g;
        codeBox.textContent = "";
        lines = {};
        source.replace(/\r/g, "").split("\n").forEach(raw => {
            if (/^\s*TRACE_/.test(raw) || /#include "trace/.test(raw)) return;
            const tags = [...raw.matchAll(/\/\/@(\w+)/g)].map(m => m[1]);
            const text = raw.replace(/\s*\/\/@\w+/g, "").replace(/TRACE_WATCH\(epoch\)/, "watch");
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
        // scroll only the code panel, never the page
        if (hit.length) codeBox.scrollTo({ top: hit[hit.length - 1].offsetTop - codeBox.clientHeight / 2, behavior: "smooth" });
    }

    function render() {
        if (!data || !data.events.length) {
            stage.textContent = "";
            stage.append(el("p", "hint", options.hint()));
            counter.textContent = "";
            highlight("");
            return;
        }
        const n = data.events.length;
        step = Math.max(0, Math.min(step, n - 1));
        seek.max = n - 1;
        seek.value = step;
        counter.textContent = (step + 1) + " / " + n;
        options.render(stage, data, step, mode);
        highlight(data.events[step].k);
    }

    function pause() {
        clearInterval(timer);
        timer = null;
        playBtn.textContent = "▶";
    }

    function play() {
        if (!data) return;
        pause();
        if (step >= data.events.length - 1) step = 0;
        playBtn.textContent = "❚❚";
        render();
        timer = setInterval(() => {
            if (step >= data.events.length - 1) return pause();
            step++;
            render();
        }, +speed.value);
    }

    const go = to => { pause(); step = to; render(); };

    q("first").onclick = () => go(0);
    q("prev").onclick = () => go(step - 1);
    q("next").onclick = () => go(step + 1);
    playBtn.onclick = () => timer ? pause() : play();
    seek.oninput = () => go(+seek.value);
    speed.onchange = () => { if (timer) play(); };
    form.addEventListener("submit", e => { e.preventDefault(); options.submit(q("message").value.trim()); });
    root.querySelectorAll(".tabs button").forEach(b => b.onclick = () => {
        mode = b.dataset.mode;
        root.querySelectorAll(".tabs button").forEach(x => x.classList.toggle("on", x === b));
        form.classList.toggle("off", !!options.formMode && mode !== options.formMode);
        pause();
        options.mode(mode);
    });
    langListeners.push(render);

    return {
        showCode, render, pause,
        get mode() { return mode; },
        ready() { q("go").disabled = false; },
        message: () => q("message").value.trim(),
        // for data that grows while we watch
        end() { if (data) { step = data.events.length - 1; render(); } },
        set(next, autoplay) { pause(); data = next; step = 0; if (autoplay && data) play(); else render(); }
    };
}

/* ---------- token vectors, shared by the parts that need them ---------- */
let tokens = null;
function tokenModel() {
    return tokens || (tokens = Promise.all([
        createEmbedding({ locateFile: name => "ai/embedding/" + name }),
        file("ai/tokenizer/corpus.txt"),
        file("ai/embedding/words.txt")
    ]).then(([module, corpus, wordText]) => new Promise(done => {
        // let the page paint before the (one second) training blocks it
        setTimeout(() => {
            module.ccall("em_prepare", null, ["string", "string"], [corpus, wordText]);
            done({ module, wordText, lookup: text => JSON.parse(module.ccall("em_lookup", "string", ["string"], [text])) });
        }, 50);
    })));
}

/* ---------- language and parts ---------- */
function setLang(next) {
    lang = next;
    document.documentElement.lang = next;
    document.querySelectorAll(".lang button").forEach(b => b.classList.toggle("on", b.dataset.set === next));
    try { localStorage.setItem("blog-lang", next); } catch (e) { /* private mode */ }
    langListeners.forEach(f => f());
}

function showPart() {
    const sections = [...document.querySelectorAll("section.part")];
    const wanted = sections.find(s => "#" + s.id === location.hash) || sections[0];
    sections.forEach(s => s.hidden = s !== wanted);
    document.querySelectorAll(".roadmap a").forEach(a =>
        a.parentElement.classList.toggle("on", a.getAttribute("href") === "#" + wanted.id));
    const start = showListeners[wanted.id];
    if (start) { delete showListeners[wanted.id]; start(); }
}

function init() {
    document.querySelectorAll(".lang button").forEach(b => b.onclick = () => setLang(b.dataset.set));
    window.addEventListener("hashchange", showPart);
    setLang(lang);
    showPart();
}

return {
    el, file, lab, init, tokenModel,
    get lang() { return lang; },
    // run `start` the first time a part is shown
    onShow(id, start) { showListeners[id] = start; }
};
})();
