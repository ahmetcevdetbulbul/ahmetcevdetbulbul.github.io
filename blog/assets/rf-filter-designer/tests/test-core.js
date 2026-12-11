// node tests/test-core.js  —  orijinal Python test paketinin (tests/test_solver.py, test_microstrip.py) JavaScript karşılığı
// Orijinal Python test paketinin (tests/test_solver.py, tests/test_microstrip.py) JS karşılığı
const R = require("../rf-core.js");

let pass = 0, fail = 0;
function check(name, cond, info) {
  if (cond) { pass++; console.log("  ok   " + name); }
  else { fail++; console.log("  FAIL " + name + " " + (info || "")); }
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const comp = (id, type, extra) => Object.assign({ id, type, x: 0, y: 0, rotation: 0, ref: id.toUpperCase(), value: 0, unit: "", port_number: null, params: {} }, extra || {});
const wire = (id, a, pa, b, pb) => ({ id, item_a: a, pin_a: pa, item_b: b, pin_b: pb });

const R0 = 50, FC = 1e9;
function butter3() {
  const lnH = (1 * R0 / (2 * Math.PI * FC)) * 1e9;
  const cpF = (2 / (2 * Math.PI * FC * R0)) * 1e12;
  const comps = [
    comp("p1", "port", { ref: "P1", value: R0, unit: "Ohm", port_number: 1 }),
    comp("l1", "inductor", { ref: "L1", value: lnH, unit: "nH" }),
    comp("c2", "capacitor", { ref: "C2", value: cpF, unit: "pF" }),
    comp("l3", "inductor", { ref: "L3", value: lnH, unit: "nH" }),
    comp("p2", "port", { ref: "P2", value: R0, unit: "Ohm", port_number: 2 }),
    comp("gnd", "ground", { ref: "GND1" }),
  ];
  const wires = [wire("w1", "p1", 0, "l1", 0), wire("w2", "l1", 1, "c2", 0), wire("w3", "l1", 1, "l3", 0), wire("w4", "c2", 1, "gnd", 0), wire("w5", "l3", 1, "p2", 0)];
  return { comps, wires };
}
const db = (c) => 20 * Math.log10(R.sMag(c));

console.log("solver");
{
  const { comps, wires } = butter3();
  let r = R.solveS(comps, wires, [FC]);
  check("butterworth3 cutoff = -3.0103 dB", near(db(r.S[0][1][0]), -3.0103, 0.01), db(r.S[0][1][0]));
  check("no warnings", r.warnings.length === 0, JSON.stringify(r.warnings));
  check("ports [1,2]", JSON.stringify(r.ports) === "[1,2]");
  r = R.solveS(comps, wires, [FC / 1000]);
  check("passband ~0 dB", near(db(r.S[0][1][0]), 0, 0.01));
  check("passband S11 < -60 dB", db(r.S[0][0][0]) < -60, db(r.S[0][0][0]));
  r = R.solveS(comps, wires, [FC * 10, FC * 100]);
  check("rolloff 60 dB/dec", near(db(r.S[0][1][0]) - db(r.S[1][1][0]), 60, 1), db(r.S[0][1][0]) - db(r.S[1][1][0]));
  r = R.solveS(comps, wires, [FC / 3, FC, FC * 3]);
  let recip = true;
  for (let i = 0; i < 3; i++) if (Math.hypot(r.S[i][1][0][0] - r.S[i][0][1][0], r.S[i][1][0][1] - r.S[i][0][1][1]) > 1e-9) recip = false;
  check("reciprocity S21 = S12", recip);
  let powerOk = true;
  for (const f of [FC / 10, FC / 2, FC, FC * 2, FC * 7]) {
    const q = R.solveS(comps, wires, [f]).S[0];
    if (Math.abs(R.sMag(q[0][0]) ** 2 + R.sMag(q[1][0]) ** 2 - 1) > 1e-12) powerOk = false;
  }
  check("lossless: |S11|^2 + |S21|^2 = 1", powerOk);
  r = R.solveS(comps, wires.slice(0, -1), [FC]);
  check("dangling pin warning", r.warnings.some((w) => w.code === "dangling"), JSON.stringify(r.warnings));
  let threw = false;
  try { R.solveS([comp("r1", "resistor", { value: 50, unit: "Ohm" })], [], [FC]); } catch (e) { threw = e.code === "noPorts"; }
  check("no ports -> error", threw);
}

console.log("microstrip");
{
  const { eeff, z0 } = R.effectiveDielectricAndZ0(3e-3, 1.6e-3, 4.4);
  check("Z0(W=3mm, h=1.6mm, er=4.4) ~ 50 ohm (+-2)", near(z0, 50, 2), z0);
  check("eeff ~ 3.3 (+-0.2)", near(eeff, 3.3, 0.2), eeff);
  // ters çözüm tutarlılığı
  const w = R.widthForZ0(50, 1.6e-3, 4.4);
  check("widthForZ0 round-trip", near(R.effectiveDielectricAndZ0(w, 1.6e-3, 4.4).z0, 50, 1e-6), w);
}

console.log("transmission lines");
{
  const p1 = comp("p1", "port", { ref: "P1", value: 50, unit: "Ohm", port_number: 1 });
  const p2 = comp("p2", "port", { ref: "P2", value: 50, unit: "Ohm", port_number: 2 });
  const tl = comp("tl1", "tlin", { ref: "TL1", params: { z0: 50, length: 37, er_eff: 3 } });
  const wires = [wire("w1", "p1", 0, "tl1", 0), wire("w2", "tl1", 1, "p2", 0)];
  const fr = Array.from({ length: 9 }, (_, i) => 1e9 + (4e9 * i) / 8);
  let r = R.solveS([p1, tl, p2], wires, fr);
  check("matched TLIN: |S11|=0", r.S.every((s) => R.sMag(s[0][0]) < 1e-9));
  check("matched TLIN: |S21|=1", r.S.every((s) => near(R.sMag(s[1][0]), 1, 1e-9)));
  tl.params = { z0: 75, length: 20, er_eff: 3 };
  r = R.solveS([p1, tl, p2], wires, [2e9]);
  const m1 = R.sMag(r.S[0][0][0]);
  check("mismatched TLIN reflects", m1 > 0.05, m1);
  tl.params.z0 = 90;
  r = R.solveS([p1, tl, p2], wires, [2e9]);
  check("changing Z0 changes S11", !near(m1, R.sMag(r.S[0][0][0]), 1e-4));
}

console.log("stub");
{
  const widthMm = 3, hMm = 1.6, er = 4.4, tand = 0;
  const { eeff } = R.effectiveDielectricAndZ0(widthMm * 1e-3, hMm * 1e-3, er);
  const f0 = 2e9;
  const qwMm = (R.C0 / (4 * f0 * Math.sqrt(eeff))) * 1e3;
  const p1 = comp("p1", "port", { ref: "P1", value: 50, unit: "Ohm", port_number: 1 });
  const p2 = comp("p2", "port", { ref: "P2", value: 50, unit: "Ohm", port_number: 2 });
  const stub = comp("os1", "open_stub", { ref: "OS1", params: { width: widthMm, length: qwMm, er, h: hMm, tand } });
  const wires = [wire("w1", "p1", 0, "p2", 0), wire("w2", "p1", 0, "os1", 0)];
  let r = R.solveS([p1, p2, stub], wires, [f0 / 100, f0]);
  check("stub: low-frequency S21 = 1 (+-0.01)", near(R.sMag(r.S[0][1][0]), 1, 0.01), R.sMag(r.S[0][1][0]));
  check("stub: quarter-wave notch < 1e-6", R.sMag(r.S[1][1][0]) < 1e-6, R.sMag(r.S[1][1][0]));
  stub.params.length = qwMm / 2;
  r = R.solveS([p1, p2, stub], wires, [f0]);
  check("stub: half length no longer notched at f0", R.sMag(r.S[0][1][0]) > 0.5);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
