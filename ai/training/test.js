// node ai/training/test.js
const fs = require("fs");
const createTraining = require("./training.js");

let failed = 0;
const check = (name, ok, extra = "") => { if (!ok) failed++; console.log((ok ? "ok    " : "FAIL  ") + name + "  " + extra); };

createTraining().then(m => {
    const corpus = fs.readFileSync(__dirname + "/sentences.txt", "utf8");
    const reset = () => JSON.parse(m.ccall("tn_reset", "string", ["string"], [corpus]));
    const train = (n, rate) => JSON.parse(m.ccall("tn_train", "string", ["number", "number"], [n, rate]));
    const first = reset();
    const error = m.ccall("tn_check", "number", [], []);
    check("backpropagation matches the numerical gradient", error < 0.05, "worst relative error " + error.toFixed(4));
    console.log("step", first.step, "loss", first.loss, first.samples.join(" | "));
    let last;
    const t = Date.now();
    for (let i = 0; i < 12; i++) {
        last = train(50, 0.01);
        console.log("step", last.step, "loss", last.loss, "held", last.held, last.samples.join(" | "));
    }
    console.log("600 steps in", Date.now() - t, "ms");
    check("the loss falls", last.held < first.held / 3, first.held + " -> " + last.held);
    check("it learned the sounds", last.samples[2].includes("meow"));

    reset();
    const one = JSON.parse(m.ccall("tn_one", "string", ["string", "number"], ["the cat says meow", 0.01])).events;
    check("one step: five events", one.map(e => e.k).join() === "forward,loss,backward,update,forward");
    check("one step lowers the loss of that sentence", one[4].loss < one[4].before, one[4].before + " -> " + one[4].loss);
    process.exitCode = failed ? 1 : 0;
});
