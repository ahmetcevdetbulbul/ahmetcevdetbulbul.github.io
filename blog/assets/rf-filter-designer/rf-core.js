// RF Filter Designer — çekirdek (Qt'siz Python çekirdeğinin JavaScript portu)
//   netlist (Union-Find)  →  nodal admittance (MNA) damgaları  →  dalga-kaynağı yöntemiyle S-parametreleri
//   + Hammerstad–Jensen mikroşerit formülleri.
// Orijinal: core/components.py, core/netlist.py, core/microstrip.py, core/solver.py
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.RFCore = factory();
})(typeof self !== "undefined" ? self : this, function () {

  const C0 = 299792458;

  // ---------------------------------------------------------------- bileşen modeli
  const PIN_COUNT = {
    resistor: 2, inductor: 2, capacitor: 2, ground: 1, port: 1,
    tlin: 2, mlin: 2, mstep: 2, open_stub: 1, short_stub: 1, tee: 3, cross: 4,
  };
  const REF_PREFIX = {
    resistor: "R", inductor: "L", capacitor: "C", ground: "GND", port: "P",
    tlin: "TL", mlin: "ML", mstep: "MS", open_stub: "OS", short_stub: "SS", tee: "T", cross: "X",
  };
  const DEFAULT_VALUE = { resistor: 50, inductor: 10, capacitor: 1, port: 50 };
  const DEFAULT_UNIT = { resistor: "Ohm", inductor: "nH", capacitor: "pF", port: "Ohm" };
  const UNIT_OPTIONS = {
    resistor: ["Ohm", "kOhm"], inductor: ["pH", "nH", "uH"], capacitor: ["fF", "pF", "nF"], port: ["Ohm", "kOhm"],
  };
  const UNIT_MULTIPLIERS = { Ohm: 1, kOhm: 1e3, pH: 1e-12, nH: 1e-9, uH: 1e-6, fF: 1e-15, pF: 1e-12, nF: 1e-9 };

  const SUBSTRATE = [
    { key: "er", label: "p_er", def: 4.4 },
    { key: "h", label: "p_h", def: 1.6, unit: "mm" },
    { key: "tand", label: "p_tand", def: 0.02 },
  ];
  const PARAM_SPECS = {
    tlin: [
      { key: "z0", label: "p_z0", def: 50, unit: "Ohm" },
      { key: "length", label: "p_length", def: 10, unit: "mm" },
      { key: "er_eff", label: "p_eeff", def: 3 },
    ],
    mlin: [{ key: "width", label: "p_width", def: 3, unit: "mm" }, { key: "length", label: "p_length", def: 10, unit: "mm" }, ...SUBSTRATE],
    mstep: [{ key: "width1", label: "p_width1", def: 3, unit: "mm" }, { key: "width2", label: "p_width2", def: 1.5, unit: "mm" }, ...SUBSTRATE],
    open_stub: [{ key: "width", label: "p_width", def: 3, unit: "mm" }, { key: "length", label: "p_length", def: 10, unit: "mm" }, ...SUBSTRATE],
    short_stub: [{ key: "width", label: "p_width", def: 3, unit: "mm" }, { key: "length", label: "p_length", def: 10, unit: "mm" }, ...SUBSTRATE],
  };

  function defaultParams(type) {
    const p = {};
    (PARAM_SPECS[type] || []).forEach((s) => { p[s.key] = s.def; });
    return p;
  }
  const baseValue = (c) => c.value * (UNIT_MULTIPLIERS[c.unit] === undefined ? 1 : UNIT_MULTIPLIERS[c.unit]);

  class NetlistError extends Error {
    constructor(code, info) { super(code); this.code = code; this.info = info || {}; }
  }

  // ---------------------------------------------------------------- kompleks yardımcılar ([re, im])
  const cadd = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const csub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const cabs = (a) => Math.hypot(a[0], a[1]);
  function cdiv(a, b) {
    const d = b[0] * b[0] + b[1] * b[1];
    return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
  }
  const ccosh = (z) => [Math.cosh(z[0]) * Math.cos(z[1]), Math.sinh(z[0]) * Math.sin(z[1])];
  const csinh = (z) => [Math.sinh(z[0]) * Math.cos(z[1]), Math.cosh(z[0]) * Math.sin(z[1])];
  const ctanh = (z) => cdiv(csinh(z), ccosh(z));

  // ---------------------------------------------------------------- mikroşerit (Hammerstad–Jensen)
  function effectiveDielectricAndZ0(width, height, er) {
    const u = width / height;
    let eeff, z0;
    if (u <= 1) {
      eeff = (er + 1) / 2 + ((er - 1) / 2) * (Math.pow(1 + 12 / u, -0.5) + 0.04 * Math.pow(1 - u, 2));
      z0 = (60 / Math.sqrt(eeff)) * Math.log(8 / u + u / 4);
    } else {
      eeff = (er + 1) / 2 + ((er - 1) / 2) * Math.pow(1 + 12 / u, -0.5);
      z0 = (120 * Math.PI) / (Math.sqrt(eeff) * (u + 1.393 + 0.667 * Math.log(u + 1.444)));
    }
    return { eeff, z0 };
  }

  // Z0'dan genişlik (analiz formülünün ters çözümü, ikili arama). Z0, W/h ile tekdüze azalır.
  function widthForZ0(z0Target, height, er) {
    let lo = 1e-3, hi = 100;
    for (let i = 0; i < 200; i++) {
      const mid = Math.sqrt(lo * hi);
      const z = effectiveDielectricAndZ0(mid * height, height, er).z0;
      if (z > z0Target) lo = mid; else hi = mid;
    }
    return Math.sqrt(lo * hi) * height;
  }

  function dielectricAttenuation(freq, er, eeff, tand) {
    if (tand <= 0 || er <= 1) return 0;
    const k0 = (2 * Math.PI * freq) / C0;
    return (k0 * er * (eeff - 1) * tand) / (2 * Math.sqrt(eeff) * (er - 1));
  }
  const propagationConstant = (freq, eeff, alpha) => [alpha || 0, (2 * Math.PI * freq * Math.sqrt(eeff)) / C0];

  function lineABCD(z0, gamma, length) {
    const gl = [gamma[0] * length, gamma[1] * length];
    const ch = ccosh(gl), sh = csinh(gl);
    return { A: ch, B: cmul(z0, sh), C: cdiv(sh, z0), D: ch };
  }
  const openStubAdmittance = (z0, gamma, len) => cdiv(ctanh([gamma[0] * len, gamma[1] * len]), z0);
  const shortStubAdmittance = (z0, gamma, len) => cdiv([1, 0], cmul(z0, ctanh([gamma[0] * len, gamma[1] * len])));

  // (Z0, eeff, alpha) — MLIN / stub için; frekanstan bağımsız kısım bir kez hesaplanır.
  function microstripStatic(p) {
    const w = p.width * 1e-3, h = p.h * 1e-3;
    const { eeff, z0 } = effectiveDielectricAndZ0(w, h, p.er);
    return { eeff, z0, er: p.er, tand: p.tand || 0 };
  }
  function microstripAt(st, freq) {
    const alpha = dielectricAttenuation(freq, st.er, st.eeff, st.tand);
    return { z0: [st.z0, 0], gamma: propagationConstant(freq, st.eeff, alpha) };
  }

  // ---------------------------------------------------------------- netlist (Union-Find)
  const key = (id, pin) => id + "|" + pin;

  function buildNetlist(components, wires) {
    const parent = new Map();
    const find = (x) => {
      if (!parent.has(x)) parent.set(x, x);
      let r = x;
      while (parent.get(r) !== r) r = parent.get(r);
      while (parent.get(x) !== r) { const n = parent.get(x); parent.set(x, r); x = n; }
      return r;
    };
    const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };

    const allPins = [];
    const byId = new Map();
    for (const c of components) {
      byId.set(c.id, c);
      for (let p = 0; p < (PIN_COUNT[c.type] || 0); p++) { const k = key(c.id, p); allPins.push(k); find(k); }
    }
    for (const w of wires) {
      const a = key(w.item_a, w.pin_a), b = key(w.item_b, w.pin_b);
      if (!parent.has(a) || !parent.has(b)) continue;
      union(a, b);
    }
    // ideal bağlantı noktaları: Tee / Cross / MSTEP kendi pinleri arasında sıfır empedans
    for (const c of components) {
      if (c.type === "tee" || c.type === "cross" || c.type === "mstep") {
        for (let p = 1; p < PIN_COUNT[c.type]; p++) union(key(c.id, 0), key(c.id, p));
      }
    }
    const groundPins = components.filter((c) => c.type === "ground").map((c) => key(c.id, 0));
    for (let i = 1; i < groundPins.length; i++) union(groundPins[0], groundPins[i]);

    const rootToNode = new Map();
    if (groundPins.length) rootToNode.set(find(groundPins[0]), 0);
    let nextId = 1;
    for (const k of allPins) {
      const r = find(k);
      if (!rootToNode.has(r)) rootToNode.set(r, nextId++);
    }

    const nl = { nodeOf: new Map(), nodes: new Map(), ports: new Map(), groundNode: 0, warnings: [] };
    for (const k of allPins) {
      const nid = rootToNode.get(find(k));
      nl.nodeOf.set(k, nid);
      if (!nl.nodes.has(nid)) nl.nodes.set(nid, []);
      nl.nodes.get(nid).push(k);
    }
    for (const c of components) {
      if (c.type === "port" && c.port_number !== null && c.port_number !== undefined) {
        const nid = nl.nodeOf.get(key(c.id, 0));
        if (nid !== undefined) nl.ports.set(c.port_number, nid);
      }
    }
    nl.warnings = validate(components, nl, byId);
    return nl;
  }

  function validate(components, nl, byId) {
    const w = [];
    for (const [nid, pins] of nl.nodes) {
      if (pins.length === 1 && nid !== nl.groundNode) {
        const [cid, pin] = pins[0].split("|");
        const c = byId.get(cid);
        w.push({ code: "dangling", ref: c.ref, pin: Number(pin) });
      }
    }
    const portNodes = [...nl.ports.values()];
    if (portNodes.length !== new Set(portNodes).size) w.push({ code: "sharedPortNode" });
    for (const [num, nid] of nl.ports) if (nid === nl.groundNode) w.push({ code: "portGrounded", port: num });
    if (components.length && !components.some((c) => c.type === "ground")) w.push({ code: "noGround" });
    return w;
  }

  // ---------------------------------------------------------------- nodal sistem
  const NO_STAMP = new Set(["ground", "tee", "cross", "mstep"]);

  function lumpedAdmittance(c, w) {
    const v = baseValue(c);
    if (c.type === "resistor") {
      if (v === 0) throw new NetlistError("zeroResistor", { ref: c.ref });
      return [1 / v, 0];
    }
    if (c.type === "inductor") {
      if (v === 0) throw new NetlistError("zeroInductor", { ref: c.ref });
      return [0, -1 / (w * v)];            // 1/(jωL)
    }
    return [0, w * v];                      // jωC
  }

  function abcdToY(A, B, C, D) {
    const tiny = Math.hypot(B[0], B[1]) < 1e-12;
    if (tiny) B = [1e-12, 0];               // sıfır uzunluklu hat: çok büyük (≈ kısa devre) admitans
    return {
      y11: cdiv(D, B),
      y12: cdiv(csub(cmul(B, C), cmul(A, D)), B),
      y21: cdiv([-1, 0], B),
      y22: cdiv(A, B),
    };
  }

  // Karmaşık LU (kısmi pivotlama): bir kez ayrıştır, birden çok sağ taraf çöz.
  function luFactor(re, im, n) {
    const piv = new Int32Array(n);
    for (let k = 0; k < n; k++) {
      let p = k, best = Math.hypot(re[k * n + k], im[k * n + k]);
      for (let r = k + 1; r < n; r++) {
        const m = Math.hypot(re[r * n + k], im[r * n + k]);
        if (m > best) { best = m; p = r; }
      }
      if (!(best > 1e-300)) throw new NetlistError("singular");
      piv[k] = p;
      if (p !== k) {
        for (let c = 0; c < n; c++) {
          let t = re[k * n + c]; re[k * n + c] = re[p * n + c]; re[p * n + c] = t;
          t = im[k * n + c]; im[k * n + c] = im[p * n + c]; im[p * n + c] = t;
        }
      }
      const pr = re[k * n + k], pi = im[k * n + k], d = pr * pr + pi * pi;
      for (let r = k + 1; r < n; r++) {
        const ar = re[r * n + k], ai = im[r * n + k];
        const fr = (ar * pr + ai * pi) / d, fi = (ai * pr - ar * pi) / d;
        re[r * n + k] = fr; im[r * n + k] = fi;
        for (let c = k + 1; c < n; c++) {
          re[r * n + c] -= fr * re[k * n + c] - fi * im[k * n + c];
          im[r * n + c] -= fr * im[k * n + c] + fi * re[k * n + c];
        }
      }
    }
    return piv;
  }
  function luSolve(re, im, n, piv, bre, bim) {
    // luFactor tüm satırları (L çarpanları dahil) takas ettiği için P·b önce topluca uygulanır
    for (let k = 0; k < n; k++) {
      const p = piv[k];
      if (p !== k) { let t = bre[k]; bre[k] = bre[p]; bre[p] = t; t = bim[k]; bim[k] = bim[p]; bim[p] = t; }
    }
    for (let k = 0; k < n; k++) {
      for (let r = k + 1; r < n; r++) {
        const fr = re[r * n + k], fi = im[r * n + k];
        bre[r] -= fr * bre[k] - fi * bim[k];
        bim[r] -= fr * bim[k] + fi * bre[k];
      }
    }
    for (let k = n - 1; k >= 0; k--) {
      let sr = bre[k], si = bim[k];
      for (let c = k + 1; c < n; c++) {
        sr -= re[k * n + c] * bre[c] - im[k * n + c] * bim[c];
        si -= re[k * n + c] * bim[c] + im[k * n + c] * bre[c];
      }
      const pr = re[k * n + k], pi = im[k * n + k], d = pr * pr + pi * pi;
      bre[k] = (sr * pr + si * pi) / d;
      bim[k] = (si * pr - sr * pi) / d;
    }
  }

  // ---------------------------------------------------------------- S-parametre çözücü
  function frequencies(sweep) {
    const { f_start, f_stop, n_points, sweep_type } = sweep;
    if (!(f_start > 0) || !(f_stop > 0)) throw new NetlistError("badSweep");
    if (n_points < 2) return [f_start];
    const out = new Array(n_points);
    for (let i = 0; i < n_points; i++) {
      const t = i / (n_points - 1);
      out[i] = sweep_type === "log" ? f_start * Math.pow(f_stop / f_start, t) : f_start + (f_stop - f_start) * t;
    }
    return out;
  }

  function solveS(components, wires, freqs) {
    const nl = buildNetlist(components, wires);
    const warnings = nl.warnings.slice();

    const portNumbers = [...nl.ports.keys()].sort((a, b) => a - b);
    if (!portNumbers.length) throw new NetlistError("noPorts");

    const portComp = new Map();
    for (const c of components) if (c.type === "port" && c.port_number != null) portComp.set(c.port_number, c);

    const nonGround = [...nl.nodes.keys()].filter((n) => n !== nl.groundNode).sort((a, b) => a - b);
    const nodeIndex = new Map(nonGround.map((n, i) => [n, i]));
    const n = nodeIndex.size;

    const portNode = portNumbers.map((p) => nl.ports.get(p));
    const portZ0 = portNumbers.map((p) => baseValue(portComp.get(p)));
    portZ0.forEach((z, i) => { if (!(z > 0)) throw new NetlistError("badPortZ0", { port: portNumbers[i] }); });
    portNumbers.forEach((p, i) => { if (portNode[i] === nl.groundNode) warnings.push({ code: "portGrounded", port: p }); });

    const stampComps = components.filter((c) => !NO_STAMP.has(c.type) && c.type !== "port");
    const pinIdx = (c, pin) => {
      const nid = nl.nodeOf.get(key(c.id, pin));
      return nid === undefined || nid === nl.groundNode ? -1 : nodeIndex.get(nid);
    };
    // frekanstan bağımsız ön hesaplar
    const pre = stampComps.map((c) => {
      const o = { c, ia: pinIdx(c, 0), ib: PIN_COUNT[c.type] > 1 ? pinIdx(c, 1) : -1 };
      if (c.type === "mlin" || c.type === "open_stub" || c.type === "short_stub") {
        if (!(c.params.width > 0) || !(c.params.h > 0)) throw new NetlistError("badGeometry", { ref: c.ref });
        o.st = microstripStatic(c.params);
      }
      if (c.type === "tlin" && !c.params.z0) throw new NetlistError("zeroZ0", { ref: c.ref });
      return o;
    });

    const nPorts = portNumbers.length;
    const S = new Array(freqs.length);
    const Yre = new Float64Array(n * n), Yim = new Float64Array(n * n);

    for (let fi = 0; fi < freqs.length; fi++) {
      const f = freqs[fi], w = 2 * Math.PI * f;
      Yre.fill(0); Yim.fill(0);
      const add = (i, j, y) => { if (i >= 0 && j >= 0) { Yre[i * n + j] += y[0]; Yim[i * n + j] += y[1]; } };

      for (const o of pre) {
        const { c, ia, ib } = o;
        if (c.type === "resistor" || c.type === "inductor" || c.type === "capacitor") {
          const y = lumpedAdmittance(c, w);
          add(ia, ia, y); add(ib, ib, y);
          add(ia, ib, [-y[0], -y[1]]); add(ib, ia, [-y[0], -y[1]]);
        } else if (c.type === "tlin" || c.type === "mlin") {
          let z0, gamma;
          if (c.type === "tlin") { z0 = [c.params.z0, 0]; gamma = propagationConstant(f, c.params.er_eff, 0); }
          else ({ z0, gamma } = microstripAt(o.st, f));
          const m = lineABCD(z0, gamma, c.params.length * 1e-3);
          const y = abcdToY(m.A, m.B, m.C, m.D);
          add(ia, ia, y.y11); add(ib, ib, y.y22); add(ia, ib, y.y12); add(ib, ia, y.y21);
        } else if (c.type === "open_stub" || c.type === "short_stub") {
          if (!(c.params.length > 0)) throw new NetlistError("badLength", { ref: c.ref });
          const { z0, gamma } = microstripAt(o.st, f);
          const y = c.type === "open_stub" ? openStubAdmittance(z0, gamma, c.params.length * 1e-3) : shortStubAdmittance(z0, gamma, c.params.length * 1e-3);
          add(ia, ia, y);
        }
      }
      for (let k = 0; k < nPorts; k++) {
        if (portNode[k] !== nl.groundNode) { const i = nodeIndex.get(portNode[k]); Yre[i * n + i] += 1 / portZ0[k]; }
      }

      const Sf = Array.from({ length: nPorts }, () => Array.from({ length: nPorts }, () => [NaN, NaN]));
      if (n > 0) {
        const piv = luFactor(Yre, Yim, n);
        for (let i = 0; i < nPorts; i++) {
          if (portNode[i] === nl.groundNode) continue;
          const bre = new Float64Array(n), bim = new Float64Array(n);
          bre[nodeIndex.get(portNode[i])] = 2 / Math.sqrt(portZ0[i]);
          luSolve(Yre, Yim, n, piv, bre, bim);
          for (let k = 0; k < nPorts; k++) {
            const idx = portNode[k] === nl.groundNode ? -1 : nodeIndex.get(portNode[k]);
            const vr = idx >= 0 ? bre[idx] : 0, vi = idx >= 0 ? bim[idx] : 0;
            const sq = Math.sqrt(portZ0[k]);
            Sf[k][i] = [vr / sq - (k === i ? 1 : 0), vi / sq];
          }
        }
      }
      S[fi] = Sf;
    }
    return { freqs: Array.from(freqs), S, ports: portNumbers, z0: portZ0, warnings, netlist: nl };
  }

  // ---------------------------------------------------------------- sonuç yardımcıları (skrf eşdeğeri)
  const sMag = (c) => Math.hypot(c[0], c[1]);
  const sDb = (c) => 20 * Math.log10(Math.max(sMag(c), 1e-300));
  const sDeg = (c) => (Math.atan2(c[1], c[0]) * 180) / Math.PI;
  function sVswr(c) { const m = sMag(c); return m >= 1 ? Infinity : (1 + m) / (1 - m); }

  // numpy.gradient (eşit olmayan aralıklara uyumlu)
  function gradient(f, x) {
    const n = f.length, g = new Array(n);
    if (n < 2) return n ? [0] : [];
    g[0] = (f[1] - f[0]) / (x[1] - x[0]);
    g[n - 1] = (f[n - 1] - f[n - 2]) / (x[n - 1] - x[n - 2]);
    for (let i = 1; i < n - 1; i++) {
      const hs = x[i] - x[i - 1], hd = x[i + 1] - x[i];
      g[i] = (hs * hs * f[i + 1] - hd * hd * f[i - 1] + (hd * hd - hs * hs) * f[i]) / (hs * hd * (hd + hs));
    }
    return g;
  }
  function unwrap(p) {
    const out = [p[0]];
    let off = 0;
    for (let i = 1; i < p.length; i++) {
      let d = p[i] - p[i - 1];
      if (d > Math.PI) off -= 2 * Math.PI * Math.ceil((d - Math.PI) / (2 * Math.PI));
      else if (d < -Math.PI) off += 2 * Math.PI * Math.ceil((-d - Math.PI) / (2 * Math.PI));
      out.push(p[i] + off);
    }
    return out;
  }
  // τ_g = −dφ/dω  (saniye)
  function groupDelay(res, k, i) {
    const phase = unwrap(res.S.map((s) => Math.atan2(s[k][i][1], s[k][i][0])));
    const w = res.freqs.map((f) => 2 * Math.PI * f);
    return gradient(phase, w).map((v) => -v);
  }

  // Touchstone (.sNp) — RI biçimi, referans = port 1 empedansı
  function toTouchstone(res) {
    const n = res.ports.length;
    const lines = ["! RF Filter Designer (web)", `# Hz S RI R ${res.z0[0]}`];
    for (let fi = 0; fi < res.freqs.length; fi++) {
      const vals = [];
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        // Touchstone sırası: 2 port için S11 S21 S12 S22; N>2 için satır-bazlı
        const [rr, cc] = n === 2 ? [c, r] : [r, c];
        const s = res.S[fi][rr][cc];
        vals.push(s[0].toExponential(9), s[1].toExponential(9));
      }
      lines.push(res.freqs[fi].toExponential(9) + " " + vals.join(" "));
    }
    return lines.join("\n") + "\n";
  }

  return {
    C0, PIN_COUNT, REF_PREFIX, DEFAULT_VALUE, DEFAULT_UNIT, UNIT_OPTIONS, UNIT_MULTIPLIERS, PARAM_SPECS,
    defaultParams, baseValue, NetlistError,
    effectiveDielectricAndZ0, widthForZ0, dielectricAttenuation, propagationConstant,
    lineABCD, openStubAdmittance, shortStubAdmittance, microstripStatic, microstripAt, abcdToY,
    buildNetlist, frequencies, solveS, sMag, sDb, sDeg, sVswr, groupDelay, toTouchstone,
    complex: { cadd, csub, cmul, cdiv, cabs, ccosh, csinh, ctanh },
  };
});
