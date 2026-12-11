// Filtre sentezi + şematik yerleşimi + hazır örnekler.
//   LP prototip g-değerleri (Butterworth / Chebyshev)  →  frekans/empedans ölçekleme  →  LP / HP / BP dönüşümü
//   →  RFCore'un anladığı bileşen + kablo listesi.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./rf-core.js"));
  else root.RFSynth = factory(root.RFCore);
})(typeof self !== "undefined" ? self : this, function (RF) {

  const HALF = 20;

  // Pin yerel koordinatları (Qt ile aynı: y aşağı, döndürme saat yönünde)
  const PIN_LOCAL = {
    resistor: [[-HALF, 0], [HALF, 0]], inductor: [[-HALF, 0], [HALF, 0]], capacitor: [[-HALF, 0], [HALF, 0]],
    tlin: [[-HALF, 0], [HALF, 0]], mlin: [[-HALF, 0], [HALF, 0]], mstep: [[-HALF, 0], [HALF, 0]],
    ground: [[0, -16]], port: [[-HALF, 0]],
    open_stub: [[0, HALF]], short_stub: [[0, HALF]],
    tee: [[-HALF, 0], [HALF, 0], [0, HALF]], cross: [[-HALF, 0], [HALF, 0], [0, -HALF], [0, HALF]],
  };

  function pinPos(c, i) {
    const [lx, ly] = PIN_LOCAL[c.type][i];
    const a = ((c.rotation || 0) * Math.PI) / 180, cs = Math.round(Math.cos(a)), sn = Math.round(Math.sin(a));
    return { x: c.x + lx * cs - ly * sn, y: c.y + lx * sn + ly * cs };
  }

  // ---------------------------------------------------------------- g-değerleri
  function butterworthG(n) {
    const g = [];
    for (let k = 1; k <= n; k++) g.push(2 * Math.sin(((2 * k - 1) * Math.PI) / (2 * n)));
    g.push(1);
    return g;
  }

  // Matthaei / Pozar: L_Ar dB ripple
  function chebyshevG(n, rippleDb) {
    const beta = Math.log(1 / Math.tanh(rippleDb / (40 / Math.LN10)));
    const gamma = Math.sinh(beta / (2 * n));
    const a = (k) => Math.sin(((2 * k - 1) * Math.PI) / (2 * n));
    const b = (k) => gamma * gamma + Math.pow(Math.sin((k * Math.PI) / n), 2);
    const g = [(2 * a(1)) / gamma];
    for (let k = 2; k <= n; k++) g.push((4 * a(k - 1) * a(k)) / (b(k - 1) * g[k - 2]));
    g.push(n % 2 === 1 ? 1 : Math.pow(1 / Math.tanh(beta / 4), 2));
    return g;
  }

  function gValues(family, n, rippleDb) {
    return family === "chebyshev" ? chebyshevG(n, rippleDb) : butterworthG(n);
  }

  // ---------------------------------------------------------------- ölçekleme + dönüşüm
  // Bölüm modeli: {kind:'series'|'shunt', parts:[{type:'inductor'|'capacitor', value (SI)}]}
  //   series bölüm: parçalar seri (ana hat üzerinde), shunt bölüm: parçalar paralel (toprağa)
  function ladder(spec) {
    const { family, response, n, rippleDb, z0 } = spec;
    const g = gValues(family, n, rippleDb || 0.5);
    const sections = [];
    const loadZ0 = g[n] * z0;                       // seri-L ile başlayan merdiven: R_L = g_{n+1}·Z0

    if (response === "bp") {
      const f0 = Math.sqrt(spec.f1 * spec.f2), w0 = 2 * Math.PI * f0, delta = (spec.f2 - spec.f1) / f0;
      for (let k = 0; k < n; k++) {
        const gk = g[k];
        if (k % 2 === 0) sections.push({ kind: "series", parts: [
          { type: "inductor", value: (gk * z0) / (delta * w0) },
          { type: "capacitor", value: delta / (w0 * gk * z0) },
        ] });
        else sections.push({ kind: "shunt", parts: [
          { type: "capacitor", value: gk / (delta * w0 * z0) },
          { type: "inductor", value: (delta * z0) / (w0 * gk) },
        ] });
      }
      return { sections, loadZ0, g, f0 };
    }

    const wc = 2 * Math.PI * spec.fc;
    for (let k = 0; k < n; k++) {
      const gk = g[k];
      const seriesSlot = k % 2 === 0;
      if (response === "hp") {
        if (seriesSlot) sections.push({ kind: "series", parts: [{ type: "capacitor", value: 1 / (wc * z0 * gk) }] });
        else sections.push({ kind: "shunt", parts: [{ type: "inductor", value: z0 / (wc * gk) }] });
      } else {
        if (seriesSlot) sections.push({ kind: "series", parts: [{ type: "inductor", value: (gk * z0) / wc }] });
        else sections.push({ kind: "shunt", parts: [{ type: "capacitor", value: gk / (wc * z0) }] });
      }
    }
    return { sections, loadZ0, g };
  }

  function pickUnit(type, si) {
    if (type === "inductor") return si < 1e-9 ? "pH" : si < 1e-6 ? "nH" : "uH";
    return si < 1e-12 ? "fF" : si < 1e-9 ? "pF" : "nF";
  }

  // ---------------------------------------------------------------- devre kurucu
  class Circuit {
    constructor() { this.components = []; this.wires = []; this.counts = {}; this.next = 1; }
    add(type, x, y, rotation, opts) {
      opts = opts || {};
      this.counts[type] = (this.counts[type] || 0) + 1;
      const c = {
        id: "c" + this.next++, type, x, y, rotation: rotation || 0,
        ref: opts.ref || RF.REF_PREFIX[type] + this.counts[type],
        value: opts.value !== undefined ? opts.value : (RF.DEFAULT_VALUE[type] || 0),
        unit: opts.unit !== undefined ? opts.unit : (RF.DEFAULT_UNIT[type] || ""),
        port_number: opts.port_number === undefined ? null : opts.port_number,
        params: Object.assign(RF.defaultParams(type), opts.params || {}),
      };
      this.components.push(c);
      return c;
    }
    lumped(type, x, y, rotation, si) {
      const unit = pickUnit(type, si);
      return this.add(type, x, y, rotation, { value: si / RF.UNIT_MULTIPLIERS[unit], unit });
    }
    wire(a, pa, b, pb) {
      this.wires.push({ id: "w" + this.next++, item_a: a.id, pin_a: pa, item_b: b.id, pin_b: pb, orthogonal: true });
    }
  }

  function buildLadderCircuit(spec) {
    const lad = ladder(spec);
    const ck = new Circuit();
    const p1 = ck.add("port", 20, 0, 0, { value: spec.z0, unit: "Ohm", port_number: 1 });
    let prev = { comp: p1, pin: 0 }, nodeX = 0;
    for (const sec of lad.sections) {
      if (sec.kind === "series") {
        for (const part of sec.parts) {
          const c = ck.lumped(part.type, nodeX + 80, 0, 0, part.value);
          ck.wire(prev.comp, prev.pin, c, 0);
          prev = { comp: c, pin: 1 }; nodeX += 100;
        }
      } else if (sec.parts.length === 1) {
        const c = ck.lumped(sec.parts[0].type, nodeX, 60, 90, sec.parts[0].value);
        const gnd = ck.add("ground", nodeX, 116, 0);
        ck.wire(prev.comp, prev.pin, c, 0);
        ck.wire(c, 1, gnd, 0);
      } else {
        const gnd = ck.add("ground", nodeX, 116, 0);
        sec.parts.forEach((part, i) => {
          const c = ck.lumped(part.type, nodeX + (i === 0 ? -30 : 30), 60, 90, part.value);
          ck.wire(prev.comp, prev.pin, c, 0);
          ck.wire(c, 1, gnd, 0);
        });
      }
    }
    const p2 = ck.add("port", nodeX + 80, 0, 0, { value: lad.loadZ0, unit: "Ohm", port_number: 2 });
    ck.wire(prev.comp, prev.pin, p2, 0);
    return { components: ck.components, wires: ck.wires, info: lad };
  }

  function defaultSweep(spec) {
    if (spec.response === "bp") {
      const f0 = Math.sqrt(spec.f1 * spec.f2);
      return { f_start: f0 * 0.3, f_stop: f0 * 2.2, n_points: 601, sweep_type: "linear" };
    }
    return { f_start: spec.fc / 100, f_stop: spec.fc * 5, n_points: 501, sweep_type: "linear" };
  }

  // ---------------------------------------------------------------- hazır örnekler
  function presetStubNotch() {
    const ck = new Circuit(), f0 = 2e9;
    const sub = { er: 4.4, h: 1.6, tand: 0.02 };
    const w = 3.0;
    const { eeff } = RF.effectiveDielectricAndZ0(w * 1e-3, sub.h * 1e-3, sub.er);
    const qw = (RF.C0 / (4 * f0 * Math.sqrt(eeff))) * 1e3;           // λ/4 (mm), f0 = 2 GHz
    const p1 = ck.add("port", 20, 0, 0, { value: 50, unit: "Ohm", port_number: 1 });
    const m1 = ck.add("mlin", 80, 0, 0, { params: Object.assign({ width: w, length: 8 }, sub) });
    const os = ck.add("open_stub", 100, 80, 180, { params: Object.assign({ width: w, length: Math.round(qw * 100) / 100 }, sub) });
    const m2 = ck.add("mlin", 180, 0, 0, { params: Object.assign({ width: w, length: 8 }, sub) });
    const p2 = ck.add("port", 280, 0, 0, { value: 50, unit: "Ohm", port_number: 2 });
    ck.wire(p1, 0, m1, 0); ck.wire(m1, 1, m2, 0); ck.wire(m1, 1, os, 0); ck.wire(m2, 1, p2, 0);
    return { components: ck.components, wires: ck.wires, sweep: { f_start: 1e8, f_stop: 6e9, n_points: 601, sweep_type: "linear" } };
  }

  function presetSteppedLpf() {
    // Pozar Örnek 8.6 benzeri: n=6 Butterworth, fc=2.5 GHz, Zh=120 Ω, Zl=20 Ω, FR4 benzeri alt taban
    const ck = new Circuit(), fc = 2.5e9, z0 = 50, zh = 120, zl = 20;
    const sub = { er: 4.2, h: 1.58, tand: 0.02 };
    const g = butterworthG(6);
    const p1 = ck.add("port", 20, 0, 0, { value: z0, unit: "Ohm", port_number: 1 });
    let prev = { comp: p1, pin: 0 }, nodeX = 0;
    for (let k = 0; k < 6; k++) {
      const isL = k % 2 === 0, zc = isL ? zh : zl;
      const wmm = RF.widthForZ0(zc, sub.h * 1e-3, sub.er) * 1e3;
      const { eeff } = RF.effectiveDielectricAndZ0(wmm * 1e-3, sub.h * 1e-3, sub.er);
      const betaL = isL ? (g[k] * z0) / zh : (g[k] * zl) / z0;              // elektriksel uzunluk (rad)
      const beta = (2 * Math.PI * fc * Math.sqrt(eeff)) / RF.C0;
      const lmm = (betaL / beta) * 1e3;
      const c = ck.add("mlin", nodeX + 80, 0, 0, {
        params: Object.assign({ width: Math.round(wmm * 1000) / 1000, length: Math.round(lmm * 1000) / 1000 }, sub),
        ref: (isL ? "MLh" : "MLl") + (Math.floor(k / 2) + 1),
      });
      ck.wire(prev.comp, prev.pin, c, 0);
      prev = { comp: c, pin: 1 }; nodeX += 100;
    }
    const p2 = ck.add("port", nodeX + 80, 0, 0, { value: z0, unit: "Ohm", port_number: 2 });
    ck.wire(prev.comp, prev.pin, p2, 0);
    return { components: ck.components, wires: ck.wires, sweep: { f_start: 1e8, f_stop: 8e9, n_points: 601, sweep_type: "linear" } };
  }

  function presetQuarterWave() {
    const ck = new Circuit(), f0 = 2e9, zt = Math.sqrt(50 * 100);
    const p1 = ck.add("port", 20, 0, 0, { value: 50, unit: "Ohm", port_number: 1 });
    const tl = ck.add("tlin", 80, 0, 0, { params: { z0: Math.round(zt * 1000) / 1000, er_eff: 1, length: Math.round((RF.C0 / (4 * f0)) * 1e6) / 1e3 } });
    const p2 = ck.add("port", 180, 0, 0, { value: 100, unit: "Ohm", port_number: 2 });
    ck.wire(p1, 0, tl, 0); ck.wire(tl, 1, p2, 0);
    return { components: ck.components, wires: ck.wires, sweep: { f_start: 5e8, f_stop: 3.5e9, n_points: 501, sweep_type: "linear" } };
  }

  const LADDER_PRESETS = {
    butter3_lpf: { family: "butterworth", response: "lp", n: 3, z0: 50, fc: 1e9 },
    cheb5_lpf: { family: "chebyshev", response: "lp", n: 5, rippleDb: 0.5, z0: 50, fc: 1e9 },
    butter3_hpf: { family: "butterworth", response: "hp", n: 3, z0: 50, fc: 1e9 },
    butter3_bpf: { family: "butterworth", response: "bp", n: 3, z0: 50, f1: 0.9e9, f2: 1.1e9 },
  };

  function preset(id) {
    if (LADDER_PRESETS[id]) {
      const spec = LADDER_PRESETS[id];
      const b = buildLadderCircuit(spec);
      return { components: b.components, wires: b.wires, sweep: Object.assign({}, defaultSweep(spec)), spec };
    }
    if (id === "stub_notch") return presetStubNotch();
    if (id === "stepped_lpf") return presetSteppedLpf();
    if (id === "qwt") return presetQuarterWave();
    throw new Error("unknown preset " + id);
  }
  const PRESET_IDS = ["butter3_lpf", "cheb5_lpf", "butter3_hpf", "butter3_bpf", "stub_notch", "stepped_lpf", "qwt"];

  return { PIN_LOCAL, pinPos, butterworthG, chebyshevG, gValues, ladder, buildLadderCircuit, defaultSweep, pickUnit, Circuit, preset, PRESET_IDS };
});
