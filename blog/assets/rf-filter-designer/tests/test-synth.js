// node tests/test-synth.js  —  g-değerleri (yayımlanmış tablolar), LP/HP/BP dönüşümleri ve hazır devrelerin analitik beklentileri
const base = "../";
const RF = require(base + "rf-core.js");
const SY = require(base + "rf-synth.js");

let pass = 0, fail = 0;
const check = (name, cond, info) => { if (cond) { pass++; console.log("  ok   " + name); } else { fail++; console.log("  FAIL " + name + " " + (info === undefined ? "" : info)); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
const s21db = (p, f) => { const r = RF.solveS(p.components, p.wires, [f]); return RF.sDb(r.S[0][1][0]); };
const s11db = (p, f) => { const r = RF.solveS(p.components, p.wires, [f]); return RF.sDb(r.S[0][0][0]); };
const arr = (a) => a.map((v) => +v.toFixed(4)).join(" ");

console.log("g-values (Pozar Table 8.3/8.4)");
check("Butterworth n=3: 1 2 1", near(SY.butterworthG(3)[0], 1, 1e-9) && near(SY.butterworthG(3)[1], 2, 1e-9));
check("Butterworth n=6", arr(SY.butterworthG(6)) === "0.5176 1.4142 1.9319 1.9319 1.4142 0.5176 1", arr(SY.butterworthG(6)));
check("Chebyshev 0.5 dB n=3: 1.5963 1.0967 1.5963 1", arr(SY.chebyshevG(3, 0.5)) === "1.5963 1.0967 1.5963 1", arr(SY.chebyshevG(3, 0.5)));
check("Chebyshev 0.5 dB n=5: 1.7058 1.2296 2.5408 1.2296 1.7058 1", arr(SY.chebyshevG(5, 0.5)) === "1.7058 1.2296 2.5408 1.2296 1.7058 1", arr(SY.chebyshevG(5, 0.5)));
check("Chebyshev 0.5 dB n=4: 1.6703 1.1926 2.3661 0.8419 1.9841", arr(SY.chebyshevG(4, 0.5)) === "1.6703 1.1926 2.3661 0.8419 1.9841", arr(SY.chebyshevG(4, 0.5)));
check("Chebyshev 3 dB n=3: 3.3487 0.7117 3.3487 1", arr(SY.chebyshevG(3, 3)) === "3.3487 0.7117 3.3487 1", arr(SY.chebyshevG(3, 3)));

console.log("lumped presets");
{
  const p = SY.preset("butter3_lpf");
  const L = p.components.filter((c) => c.type === "inductor"), C = p.components.filter((c) => c.type === "capacitor");
  check("L1 = 7.9577 nH (masaüstü ekran görüntüsüyle aynı)", near(L[0].value, 7.9577, 1e-3) && L[0].unit === "nH", L[0].value);
  check("C = 6.3662 pF", near(C[0].value, 6.3662, 1e-3) && C[0].unit === "pF", C[0].value);
  check("Butterworth LP: -3.0103 dB at fc", near(s21db(p, 1e9), -3.0103, 0.005), s21db(p, 1e9));
  check("Butterworth LP: 0 dB at fc/100", near(s21db(p, 1e7), 0, 0.01));
  check("warnings = []", RF.solveS(p.components, p.wires, [1e9]).warnings.length === 0);
}
{
  const p = SY.preset("cheb5_lpf");
  // pasband dalgalanma 0.5 dB: |S21| >= -0.5 dB, fc'de tam -0.5 dB
  check("Chebyshev 0.5 dB LP: -0.5 dB at fc", near(s21db(p, 1e9), -0.5, 0.005), s21db(p, 1e9));
  let minDb = 0, maxDb = -99;
  for (let i = 1; i <= 200; i++) { const d = s21db(p, (i / 200) * 1e9); minDb = Math.min(minDb, d); maxDb = Math.max(maxDb, d); }
  check("pasband ripple within [-0.5, 0] dB", minDb > -0.5005 && maxDb < 0.0005, `${minDb} ${maxDb}`);
  check("rolls off faster than Butterworth at 2fc", s21db(p, 2e9) < s21db(SY.preset("butter3_lpf"), 2e9) - 10);
}
{
  const spec = { family: "chebyshev", response: "lp", n: 4, rippleDb: 0.5, z0: 50, fc: 1e9 };
  const b = SY.buildLadderCircuit(spec);
  check("even-order Chebyshev: RL = g5*Z0 = 99.2 ohm", near(b.info.loadZ0, 1.9841 * 50, 0.01), b.info.loadZ0);
  check("even-order Chebyshev: -0.5 dB at fc", near(s21db(b, 1e9), -0.5, 0.01), s21db(b, 1e9));
}
{
  const p = SY.preset("butter3_hpf");
  check("Butterworth HP: -3.0103 dB at fc", near(s21db(p, 1e9), -3.0103, 0.005), s21db(p, 1e9));
  check("HP: 0 dB at 100 fc", near(s21db(p, 1e11), 0, 0.01), s21db(p, 1e11));
  check("HP: -60 dB/decade below fc", near(s21db(p, 1e7) - s21db(p, 1e6), 60, 1), s21db(p, 1e7) - s21db(p, 1e6));
}
{
  const p = SY.preset("butter3_bpf");
  const f0 = Math.sqrt(0.9e9 * 1.1e9);
  check("Butterworth BP: -3.01 dB at f1", near(s21db(p, 0.9e9), -3.0103, 0.02), s21db(p, 0.9e9));
  check("Butterworth BP: -3.01 dB at f2", near(s21db(p, 1.1e9), -3.0103, 0.02), s21db(p, 1.1e9));
  check("BP: ~0 dB at f0, well matched", near(s21db(p, f0), 0, 0.01) && s11db(p, f0) < -40, `${s21db(p, f0)} ${s11db(p, f0)}`);
  check("BP: strongly attenuated at f0/2 and 2*f0", s21db(p, f0 / 2) < -40 && s21db(p, f0 * 2) < -30, `${s21db(p, f0 / 2)} ${s21db(p, f0 * 2)}`);
}

console.log("distributed presets");
{
  const p = SY.preset("qwt");
  check("quarter-wave transformer: S11 = 0 at 2 GHz", RF.sMag(RF.solveS(p.components, p.wires, [2e9]).S[0][0][0]) < 1e-4, s11db(p, 2e9));
  check("quarter-wave transformer: |S21|^2 = 1 at f0 (power)", near(Math.pow(10, s21db(p, 2e9) / 10), 1, 1e-6), s21db(p, 2e9));
  check("mismatched elsewhere", s11db(p, 1e9) > -20, s11db(p, 1e9));
}
{
  const p = SY.preset("stub_notch");
  const r = RF.solveS(p.components, p.wires, [2e9]);
  check("stub notch: deep null at 2 GHz (< -25 dB, lossy substrate)", RF.sDb(r.S[0][1][0]) < -25, RF.sDb(r.S[0][1][0]));
  check("stub notch: ~transparent at 0.2 GHz", s21db(p, 2e8) > -1);
}
{
  const p = SY.preset("stepped_lpf");
  const rows = [0.5e9, 1e9, 2e9, 2.5e9, 3e9, 4e9, 6e9].map((f) => `${f / 1e9}GHz:${s21db(p, f).toFixed(1)}dB`);
  console.log("   stepped LPF S21:", rows.join("  "));
  check("stepped LPF: passband low loss at 0.5 GHz (> -1.5 dB)", s21db(p, 0.5e9) > -1.5, s21db(p, 0.5e9));
  check("stepped LPF: -3 dB point near 2.5 GHz (within +-0.5 GHz)", Math.abs((() => { let best = 0, bd = 1e9; for (let f = 1e9; f < 5e9; f += 1e7) { const d = Math.abs(s21db(p, f) + 3.01); if (d < bd) { bd = d; best = f; } } return best; })() - 2.5e9) < 0.5e9);
  check("stepped LPF: stopband attenuation at 4 GHz < -15 dB", s21db(p, 4e9) < -15, s21db(p, 4e9));
  console.log("   MLIN dims:", p.components.filter((c) => c.type === "mlin").map((c) => `${c.ref} W=${c.params.width} L=${c.params.length}`).join("; "));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
