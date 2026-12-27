// Coding practice: problem list, editor, and judging through Compiler Explorer.
(function () {
"use strict";

const $ = id => document.getElementById(id);
const LANGS = {
    cpp: { compiler: "g132", lang: "c++", flags: "-O2 -std=c++20", mode: "text/x-c++src",
        start: "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // read from standard input, print to standard output\n    \n    return 0;\n}\n" },
    csharp: { compiler: "dotnet90csharpcoreclr", lang: "csharp", flags: "", mode: "text/x-csharp",
        start: "using System;\nusing System.Linq;\nusing System.Collections.Generic;\n\nclass Program\n{\n    static void Main()\n    {\n        // Console.In.ReadToEnd() reads the whole input\n        \n    }\n}\n" },
    python: { compiler: "python312", lang: "python", flags: "", mode: "python",
        start: "import sys\n\ndef main():\n    data = sys.stdin.read().split()\n    \n\nmain()\n" }
};
const TOPICS_TR = {
    "Array & Hashing": "Dizi ve Hash", "Sliding Window": "Kayan Pencere", "Two Pointers": "İki İşaretçi", "Intervals": "Aralıklar",
    "Greedy": "Açgözlü", "Stack": "Yığın", "Binary Search": "İkili Arama", "Heap": "Heap", "Graph": "Graf",
    "Union Find": "Union Find", "Tree": "Ağaç", "Dynamic Programming": "Dinamik Programlama", "Strings": "Metin", "Design": "Tasarım"
};
const T = {
    tr: {
        search: "Soru ara…", allLevels: "Tüm zorluklar", M: "Orta", H: "Zor", allTopics: "Tüm konular", all: "Hepsi", solved: "Çözülenler", open: "Çözülmeyenler",
        none: "Bu filtreye uyan soru yok.", failedLoad: "Sorular yüklenemedi. Sayfayı yenilemeyi dene.",
        back: "← Tüm sorular", prev: "‹ Önceki", next: "Sonraki ›", input: "Girdi", output: "Çıktı", example: "Örnek", exIn: "Örnek girdi", exOut: "Örnek çıktı",
        reset: "Kodu sıfırla", confirmReset: "Bu sorudaki kodun silinip başlangıç şablonu gelsin mi?", mark: "Tik at", marked: "✓ Çözüldü",
        stdin: "Çalıştır için girdi (değiştirebilirsin)", run: "▶ Çalıştır", submit: "✓ Gönder ve kontrol et",
        running: "Derleniyor ve çalıştırılıyor…", testing: (a, b) => `Testler çalışıyor: ${a}/${b}`,
        outputTitle: "Programının çıktısı", noOutput: "(çıktı yok)", errors: "Hata çıktısı", compile: "Derleme hatası", runtime: "Çalışma hatası", timeout: "Zaman aşımı",
        accepted: n => `✓ Kabul edildi: ${n} testin hepsi geçti`, wrong: (a, b) => `✗ ${b} testten ${a} tanesi geçti`,
        test: i => `Test ${i}`, given: "Girdi", expected: "Beklenen", got: "Senin çıktın",
        network: "Çalıştırma servisine ulaşılamadı. Biraz sonra tekrar dene."
    },
    en: {
        search: "Search problems…", allLevels: "All levels", M: "Medium", H: "Hard", allTopics: "All topics", all: "All", solved: "Solved", open: "Unsolved",
        none: "No problem matches this filter.", failedLoad: "Could not load the problems. Try reloading the page.",
        back: "← All problems", prev: "‹ Previous", next: "Next ›", input: "Input", output: "Output", example: "Example", exIn: "Sample input", exOut: "Sample output",
        reset: "Reset code", confirmReset: "Discard your code for this problem and restore the template?", mark: "Mark solved", marked: "✓ Solved",
        stdin: "Input used by Run (you can edit it)", run: "▶ Run", submit: "✓ Submit",
        running: "Compiling and running…", testing: (a, b) => `Running tests: ${a}/${b}`,
        outputTitle: "Output of your program", noOutput: "(no output)", errors: "Error output", compile: "Compile error", runtime: "Runtime error", timeout: "Time limit exceeded",
        accepted: n => `✓ Accepted: all ${n} tests passed`, wrong: (a, b) => `✗ ${a} of ${b} tests passed`,
        test: i => `Test ${i}`, given: "Input", expected: "Expected", got: "Your output",
        network: "Could not reach the code runner. Try again shortly."
    }
};

const store = {
    get(key, fallback) { try { return JSON.parse(localStorage.getItem("coding-" + key)) ?? fallback; } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem("coding-" + key, JSON.stringify(value)); } catch (e) { /* private mode or full */ } }
};

let lang = "tr";
try { lang = localStorage.getItem("blog-lang") === "en" ? "en" : "tr"; } catch (e) { /* private mode */ }
let problems = [], current = null, language = store.get("language", "cpp"), busy = false, editor = null, loadFailed = false;
const solved = store.get("solved", {});
const i18n = () => T[lang];
const pick = pair => pair[lang === "tr" ? 0 : 1];
const topicName = t => lang === "tr" ? TOPICS_TR[t] || t : t;

function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
}

/* ---------- editor ---------- */
if (window.CodeMirror) {
    editor = CodeMirror.fromTextArea($("code"), {
        theme: "material-darker", lineNumbers: true, indentUnit: 4, tabSize: 4,
        extraKeys: { Tab: cm => cm.somethingSelected() ? cm.indentSelection("add") : cm.replaceSelection("    ") }
    });
    editor.on("change", () => saveCode());
} else {
    $("code").addEventListener("input", () => saveCode());
}
const getCode = () => editor ? editor.getValue() : $("code").value;
const codeKey = () => `code-${current.id}-${language}`;
let loading = false;
function saveCode() { if (current && !loading) store.set(codeKey(), getCode()); }
function loadCode() {
    const code = store.get(codeKey(), LANGS[language].start);
    loading = true;
    if (editor) { editor.setOption("mode", LANGS[language].mode); editor.setValue(code); editor.clearHistory(); }
    else $("code").value = code;
    loading = false;
}

/* ---------- list ---------- */
function options(select, list) {
    const keep = select.value;
    select.textContent = "";
    list.forEach(([value, label]) => { const o = el("option", "", label); o.value = value; select.append(o); });
    select.value = list.some(x => x[0] === keep) ? keep : "";
}

function renderFilters() {
    const t = i18n();
    $("search").placeholder = t.search;
    options($("level"), [["", t.allLevels], ["M", t.M], ["H", t.H]]);
    options($("topic"), [["", t.allTopics], ...[...new Set(problems.map(p => p.topic))].map(x => [x, topicName(x)])]);
    options($("state"), [["", t.all], ["solved", t.solved], ["open", t.open]]);
}

function renderProgress() {
    const done = problems.filter(p => solved[p.id]).length;
    $("score").textContent = `${done} / ${problems.length}`;
    $("bar").style.width = problems.length ? 100 * done / problems.length + "%" : "0";
}

function renderList() {
    const t = i18n(), list = $("list"), needle = $("search").value.trim().toLocaleLowerCase(lang);
    list.textContent = "";
    if (loadFailed) return list.append(el("p", "empty", t.failedLoad));
    problems.forEach((p, i) => {
        if ($("level").value && p.level !== $("level").value) return;
        if ($("topic").value && p.topic !== $("topic").value) return;
        if ($("state").value === "solved" && !solved[p.id] || $("state").value === "open" && solved[p.id]) return;
        if (needle && !pick(p.title).toLocaleLowerCase(lang).includes(needle)) return;
        const row = el("a", "row");
        row.href = "#" + p.id;
        row.append(el("span", solved[p.id] ? "tick done" : "tick", solved[p.id] ? "✓" : ""), el("span", "no", i + 1),
            el("span", "", pick(p.title)), el("span", "topic", topicName(p.topic)), el("span", "tag " + p.level, t[p.level]));
        list.append(row);
    });
    if (!list.children.length && problems.length) list.append(el("p", "empty", t.none));
}

/* ---------- one problem ---------- */
function renderStatement() {
    const t = i18n(), box = $("statement"), i = problems.indexOf(current);
    box.textContent = "";
    box.append(el("span", "tag " + current.level, `${t[current.level]} · ${topicName(current.topic)}`),
        el("h2", "", `${i + 1}. ${pick(current.title)}`), el("p", "", pick(current.desc)),
        el("h3", "", t.input), el("p", "", pick(current.input)), el("h3", "", t.output), el("p", "", pick(current.output)));
    current.tests.slice(0, current.samples).forEach(([input, output], n) => {
        box.append(el("h3", "", `${t.example} ${n + 1}`));
        const pair = el("div", "example");
        [[t.exIn, input], [t.exOut, output]].forEach(([name, text]) => {
            const side = el("div");
            side.append(el("small", "", name), el("pre", "", text));
            pair.append(side);
        });
        box.append(pair);
    });
}

function renderButtons() {
    const t = i18n();
    $("back").textContent = t.back;
    $("prev").textContent = t.prev;
    $("next").textContent = t.next;
    $("reset").textContent = t.reset;
    $("mark").textContent = current && solved[current.id] ? t.marked : t.mark;
    $("mark").classList.toggle("done", !!(current && solved[current.id]));
    $("stdinLabel").textContent = t.stdin;
    $("run").textContent = t.run;
    $("submit").textContent = t.submit;
}

function setSolved(id, value) {
    if (value) solved[id] = true; else delete solved[id];
    store.set("solved", solved);
    renderProgress();
    renderButtons();
}

function route() {
    const id = location.hash.slice(1);
    const next = problems.find(p => p.id === id) || null;
    const changed = next !== current;
    current = next;
    $("listView").hidden = !!current;
    $("problemView").hidden = !current;
    if (!current) return renderList();
    if (changed) {
        const i = problems.indexOf(current);
        $("prev").href = "#" + problems[(i - 1 + problems.length) % problems.length].id;
        $("next").href = "#" + problems[(i + 1) % problems.length].id;
        $("stdin").value = current.tests[0][0];
        $("result").textContent = "";
        loadCode();
        if (editor) editor.refresh();
        $("problemView").scrollIntoView();
    }
    renderStatement();
    renderButtons();
}

/* ---------- running code ---------- */
const clean = lines => (lines || []).map(l => l.text).join("\n").replace(/\x1b\[[0-9;]*[mK]/g, "").slice(0, 6000);
const normal = text => text.replace(/\r/g, "").split("\n").map(l => l.trimEnd()).join("\n").trim();

async function execute(source, stdin, which) {
    const L = LANGS[which];
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 60000);
    try {
        const response = await fetch(`https://godbolt.org/api/compiler/${L.compiler}/compile`, {
            method: "POST", signal: stop.signal,
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
                source, lang: L.lang, allowStoreCodeDebug: false,
                options: { userArguments: L.flags, executeParameters: { stdin, args: [] },
                    compilerOptions: { executorRequest: true }, filters: { execute: true } }
            })
        });
        if (!response.ok) throw new Error("HTTP " + response.status);
        const r = await response.json();
        const build = r.buildResult;
        const stdout = clean(r.stdout);
        let error = "", stderr = clean(r.stderr);
        if (r.timedOut) error = "timeout";
        else if (build && build.code !== 0) { error = "compile"; stderr = clean(build.stderr) + "\n" + clean(build.stdout); }
        else if (!r.didExecute) { error = "compile"; stderr = stderr || clean(build && build.stderr); }
        else if (r.code !== 0) error = "runtime";
        return { stdout, stderr: stderr.trim(), error };
    } finally {
        clearTimeout(timer);
    }
}

function block(parent, title, text) {
    parent.append(el("h4", "", title), el("pre", "", text));
}

async function withButtons(job) {
    if (busy) return;
    busy = true;
    $("run").disabled = $("submit").disabled = true;
    try {
        await job();
    } catch (e) {
        console.error(e);
        $("result").textContent = "";
        $("result").append(el("p", "verdict no", i18n().network));
    }
    busy = false;
    $("run").disabled = $("submit").disabled = false;
}

const run = () => withButtons(async () => {
    const problem = current, box = $("result");
    box.textContent = i18n().running;
    const r = await execute(getCode(), $("stdin").value, language);
    if (problem !== current) return;          // the visitor moved on
    const t = i18n();
    box.textContent = "";
    if (r.error) box.append(el("p", "verdict no", t[r.error]));
    if (r.error !== "compile") block(box, t.outputTitle, r.stdout || t.noOutput);
    if (r.stderr) block(box, t.errors, r.stderr);
});

const submit = () => withButtons(async () => {
    const problem = current, box = $("result"), source = getCode(), which = language;
    const total = problem.tests.length, results = [];
    let done = 0;
    const one = async i => {
        results[i] = await execute(source, problem.tests[i][0], which);
        done++;
        if (problem === current) box.textContent = i18n().testing(done, total);
    };
    box.textContent = i18n().testing(0, total);
    // the first test alone: a compile error then costs one request, not five
    await one(0);
    if (results[0].error !== "compile") {
        const waiting = problem.tests.map((_, i) => i).slice(1);
        const worker = async () => { while (waiting.length) await one(waiting.shift()); };
        await Promise.all([worker(), worker()]);
    }
    const passed = problem.tests.filter(([, expected], i) =>
        results[i] && !results[i].error && normal(results[i].stdout) === normal(expected)).length;
    if (passed === total) setSolved(problem.id, true);
    if (problem !== current) return;
    const t = i18n();
    box.textContent = "";
    if (results[0].error === "compile") {
        box.append(el("p", "verdict no", t.compile));
        block(box, t.errors, results[0].stderr);
        return;
    }
    box.append(el("p", "verdict " + (passed === total ? "ok" : "no"), passed === total ? t.accepted(total) : t.wrong(passed, total)));
    problem.tests.forEach(([input, expected], i) => {
        const r = results[i], ok = !r.error && normal(r.stdout) === normal(expected);
        const item = el("details", "case");
        item.append(el("summary", "", `${ok ? "✅" : "❌"} ${t.test(i + 1)}${r.error ? " · " + t[r.error] : ""}`));
        block(item, t.given, input);
        block(item, t.expected, expected);
        block(item, t.got, r.stdout || t.noOutput);
        if (r.stderr) block(item, t.errors, r.stderr);
        box.append(item);
    });
});

/* ---------- wiring ---------- */
function setLang(next) {
    lang = next;
    document.documentElement.lang = next;
    document.querySelectorAll(".lang button").forEach(b => b.classList.toggle("on", b.dataset.set === next));
    try { localStorage.setItem("blog-lang", next); } catch (e) { /* private mode */ }
    renderFilters();
    renderButtons();
    $("result").textContent = "";
    if (current) renderStatement(); else renderList();
}

document.querySelectorAll(".lang button").forEach(b => b.onclick = () => setLang(b.dataset.set));
["search", "level", "topic", "state"].forEach(id => $(id).addEventListener("input", renderList));
$("language").value = LANGS[language] ? language : (language = "cpp");
$("language").onchange = () => {
    language = $("language").value;
    store.set("language", language);
    $("result").textContent = "";
    loadCode();
};
$("back").onclick = e => { e.preventDefault(); location.hash = ""; };
$("reset").onclick = () => {
    if (!confirm(i18n().confirmReset)) return;
    store.set(codeKey(), LANGS[language].start);
    loadCode();
};
$("mark").onclick = () => setSolved(current.id, !solved[current.id]);
$("run").onclick = run;
$("submit").onclick = submit;

setLang(lang);
fetch("coding/problems.json")
    .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(data => {
        problems = data;
        window.addEventListener("hashchange", route);
        renderFilters();
        renderProgress();
        route();
    })
    .catch(err => { console.error(err); loadFailed = true; renderList(); });

})();
