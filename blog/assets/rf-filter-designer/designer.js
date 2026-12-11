(function () {
  "use strict";

  const RF = RFCore, SY = RFSynth;
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  const GRID = 20;
  const STORE = "rfd-project-v1", LANG_STORE = "rfd-lang";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const snap = (v) => Math.round(v / GRID) * GRID;

  // ================================================================== çeviri (varsayılan: İngilizce)
  const I18N = {
    en: {
      lblPreset: "Example circuit", wizard: "Filter wizard", lblStart: "Start (MHz)", lblStop: "Stop (MHz)", lblPoints: "Points",
      lblSweep: "Sweep", linear: "linear", log: "log", run: "▶ Simulate", file: "File ▾",
      saveProj: "Save project (.json)", openProj: "Open project…", exportS2p: "Export Touchstone (.sNp)", exportSvg: "Export schematic (.svg)",
      resetAll: "Reset to default example", palTitle: "Components", inspTitle: "Properties", resTitle: "Results", addPlot: "＋ Add plot",
      undo: "Undo (Ctrl+Z)", redo: "Redo (Ctrl+Y)", rotate: "Rotate 90° (R)", dup: "Duplicate (D)", del: "Delete (Del)", fit: "Fit to view", clear: "Clear schematic",
      canvasHint: "Drag parts in · drag from a pin to wire · Ctrl+wheel zooms",
      grpLumped: "Lumped elements", grpMicro: "Microstrip", grpSrc: "Sources / terminations", grpPorts: "Ports",
      resistor: "Resistor (R)", inductor: "Inductor (L)", capacitor: "Capacitor (C)", ground: "Ground", port: "Port",
      tlin: "Transmission line (TLIN)", mlin: "Microstrip line (MLIN)", mstep: "Step-in-width (MSTEP)", open_stub: "Open stub", short_stub: "Short stub", tee: "Tee junction", cross: "Cross junction",
      inspEmpty: "Select a part or a wire to edit it. Drag a part from the palette (or click it) to add one.",
      inspWire: "Wire", wireInfo: "A wire merges the two pins it connects into one electrical node.",
      fRef: "Reference", fValue: "Value", fUnit: "Unit", fRot: "Rotation", fPort: "Port number", fPortZ: "Z0",
      p_er: "Substrate εr", p_h: "Substrate h (mm)", p_tand: "tan δ", p_z0: "Z0 (Ω)", p_length: "Length (mm)", p_eeff: "εeff", p_width: "Width W (mm)", p_width1: "Width W1 (mm)", p_width2: "Width W2 (mm)",
      calcZ0: "Z0 = <b>{z0} Ω</b> · εeff = <b>{eeff}</b>", calcLen: "Electrical length at {f}: <b>{deg}°</b> (λ/4 = {qw} mm)",
      calcLenT: "Electrical length at {f}: <b>{deg}°</b>", calcXL: "Reactance at {f}: <b>{x} Ω</b>", calcStep: "Z0(W1) = <b>{z1} Ω</b> · Z0(W2) = <b>{z2} Ω</b>",
      setW: "Set W for Z0 =", apply: "Apply",
      noteStep: "Ideal junction: the width change is not modeled as a discontinuity (same as the desktop app).",
      noteStub: "One pin connects to the circuit; the far end is {end}.", endOpen: "open-circuited", endShort: "shorted to ground",
      noteGnd: "Every ground symbol is the same node (node 0).", notePort: "S-parameters are referenced to this impedance.",
      rotBtn: "Rotate", delBtn: "Delete",
      fmtDb: "dB magnitude", fmtPhase: "Phase (deg)", fmtVswr: "VSWR", fmtGd: "Group delay (ns)", fmtSmith: "Smith chart",
      freq: "Frequency", gd: "ns", hoverHint: "Hover for values · click to pin a marker",
      mPeak: "Peak S21", mCut: "−3 dB point", mCuts: "−3 dB points", mNotch: "Deepest notch", mRl: "Best return loss", mBw: "−3 dB bandwidth",
      okRun: "Simulated {n} points in {ms} ms", needSim: "Click Simulate",
      w_dangling: "{ref}: pin {pin} is not connected (dangling pin)", w_sharedPortNode: "More than one port is connected to the same node (shorted ports)",
      w_portGrounded: "Port {port} is shorted to ground — its S-parameters cannot be computed", w_noGround: "The circuit has no ground reference",
      e_noPorts: "The circuit needs at least one Port", e_zeroResistor: "{ref}: resistance cannot be 0", e_zeroInductor: "{ref}: inductance cannot be 0",
      e_badGeometry: "{ref}: width W and substrate height h must be greater than 0", e_badLength: "{ref}: stub length must be greater than 0",
      e_zeroZ0: "{ref}: Z0 cannot be 0", e_badPortZ0: "Port {port}: reference impedance must be greater than 0",
      e_singular: "The nodal system is singular — check for floating nodes", e_badSweep: "Sweep: start and stop must be greater than 0 (and start < stop)",
      wizTitle: "Filter wizard", wizFamily: "Approximation", butter: "Butterworth (maximally flat)", cheby: "Chebyshev (equiripple)", wizResp: "Response",
      lp: "Low-pass", hp: "High-pass", bp: "Band-pass", wizOrder: "Order n", wizRipple: "Passband ripple (dB)", wizZ0: "Z0 (Ω)", wizFc: "Cutoff fc (GHz)",
      wizF1: "Lower edge f1 (GHz)", wizF2: "Upper edge f2 (GHz)", cancel: "Cancel", generate: "Generate schematic",
      thElem: "Element", thG: "g", thValue: "Value", thType: "Role", seriesL: "series L", seriesC: "series C", shuntL: "shunt L", shuntC: "shunt C", load: "Load R",
      hintBut: "Butterworth: fc is the −3.01 dB point.", hintCheb: "Chebyshev: fc is the edge of the ripple band (−ripple dB), not the −3 dB point.",
      hintEven: "Even-order Chebyshev needs a load of g(n+1)·Z0 = {rl} Ω (Port 2 is set accordingly).", hintBp: "Band-pass: f0 = √(f1·f2) = {f0} GHz, fractional bandwidth Δ = {d}.",
      confirmReplace: "Replace the current schematic?", ex_custom: "Custom (current schematic)",
      pre_butter3_lpf: "3rd-order Butterworth low-pass (lumped)", pre_cheb5_lpf: "5th-order Chebyshev 0.5 dB low-pass (lumped)",
      pre_butter3_hpf: "3rd-order Butterworth high-pass (lumped)", pre_butter3_bpf: "3rd-order Butterworth band-pass 0.9–1.1 GHz (lumped)",
      pre_stub_notch: "Microstrip open-stub notch (λ/4 at 2 GHz)", pre_stepped_lpf: "Stepped-impedance microstrip low-pass (fc ≈ 2.5 GHz)",
      pre_qwt: "Quarter-wave transformer 50 → 100 Ω (2 GHz)", badFile: "Could not read that project file.",
      tapHint: "tap a part, then use the toolbar",
    },
    tr: {
      lblPreset: "Örnek devre", wizard: "Filtre sihirbazı", lblStart: "Başlangıç (MHz)", lblStop: "Bitiş (MHz)", lblPoints: "Nokta",
      lblSweep: "Tarama", linear: "doğrusal", log: "log", run: "▶ Simüle et", file: "Dosya ▾",
      saveProj: "Projeyi kaydet (.json)", openProj: "Proje aç…", exportS2p: "Touchstone dışa aktar (.sNp)", exportSvg: "Şematiği dışa aktar (.svg)",
      resetAll: "Varsayılan örneğe dön", palTitle: "Bileşenler", inspTitle: "Özellikler", resTitle: "Sonuçlar", addPlot: "＋ Grafik ekle",
      undo: "Geri al (Ctrl+Z)", redo: "Yinele (Ctrl+Y)", rotate: "90° döndür (R)", dup: "Çoğalt (D)", del: "Sil (Del)", fit: "Sığdır", clear: "Şematiği temizle",
      canvasHint: "Parçaları sürükleyip bırak · pinden sürükleyerek kablola · Ctrl+tekerlek yakınlaştırır",
      grpLumped: "Toplu elemanlar", grpMicro: "Mikroşerit", grpSrc: "Kaynaklar / sonlandırmalar", grpPorts: "Portlar",
      resistor: "Direnç (R)", inductor: "Bobin (L)", capacitor: "Kondansatör (C)", ground: "Toprak", port: "Port",
      tlin: "İletim hattı (TLIN)", mlin: "Mikroşerit hat (MLIN)", mstep: "Genişlik basamağı (MSTEP)", open_stub: "Açık devre stub", short_stub: "Kısa devre stub", tee: "Tee bağlantı", cross: "Çapraz bağlantı",
      inspEmpty: "Düzenlemek için bir parça ya da kablo seç. Eklemek için paletten bir parça sürükle (ya da tıkla).",
      inspWire: "Kablo", wireInfo: "Bir kablo, bağladığı iki pini tek bir elektriksel düğüme birleştirir.",
      fRef: "Referans", fValue: "Değer", fUnit: "Birim", fRot: "Rotasyon", fPort: "Port numarası", fPortZ: "Z0",
      p_er: "Taban εr", p_h: "Taban h (mm)", p_tand: "tan δ", p_z0: "Z0 (Ω)", p_length: "Uzunluk (mm)", p_eeff: "εeff", p_width: "Genişlik W (mm)", p_width1: "Genişlik W1 (mm)", p_width2: "Genişlik W2 (mm)",
      calcZ0: "Z0 = <b>{z0} Ω</b> · εeff = <b>{eeff}</b>", calcLen: "{f} frekansında elektriksel uzunluk: <b>{deg}°</b> (λ/4 = {qw} mm)",
      calcLenT: "{f} frekansında elektriksel uzunluk: <b>{deg}°</b>", calcXL: "{f} frekansında reaktans: <b>{x} Ω</b>", calcStep: "Z0(W1) = <b>{z1} Ω</b> · Z0(W2) = <b>{z2} Ω</b>",
      setW: "W'yi şu Z0 için ayarla =", apply: "Uygula",
      noteStep: "İdeal bağlantı: genişlik değişimi süreksizlik olarak modellenmez (masaüstü uygulamayla aynı).",
      noteStub: "Bir pin devreye bağlı; diğer uç {end}.", endOpen: "açık devre", endShort: "toprağa kısa devre",
      noteGnd: "Her toprak sembolü aynı düğümdür (düğüm 0).", notePort: "S-parametreleri bu empedansa göre tanımlıdır.",
      rotBtn: "Döndür", delBtn: "Sil",
      fmtDb: "dB genlik", fmtPhase: "Faz (derece)", fmtVswr: "VSWR", fmtGd: "Grup gecikmesi (ns)", fmtSmith: "Smith chart",
      freq: "Frekans", gd: "ns", hoverHint: "Değerler için üzerine gel · işaretçi için tıkla",
      mPeak: "En yüksek S21", mCut: "−3 dB noktası", mCuts: "−3 dB noktaları", mNotch: "En derin çentik", mRl: "En iyi dönüş kaybı", mBw: "−3 dB bant genişliği",
      okRun: "{n} nokta {ms} ms'de simüle edildi", needSim: "Simüle et'e tıkla",
      w_dangling: "{ref}: pin {pin} bağlı değil (asılı pin)", w_sharedPortNode: "Birden fazla port aynı düğüme bağlı (kısa devre port)",
      w_portGrounded: "Port {port} toprağa kısa devre — S-parametreleri hesaplanamıyor", w_noGround: "Devrede toprak referansı yok",
      e_noPorts: "Devrede en az bir Port olmalı", e_zeroResistor: "{ref}: direnç değeri 0 olamaz", e_zeroInductor: "{ref}: endüktans değeri 0 olamaz",
      e_badGeometry: "{ref}: genişlik W ve taban yüksekliği h sıfırdan büyük olmalı", e_badLength: "{ref}: stub uzunluğu sıfırdan büyük olmalı",
      e_zeroZ0: "{ref}: Z0 değeri 0 olamaz", e_badPortZ0: "Port {port}: referans empedansı sıfırdan büyük olmalı",
      e_singular: "Nodal sistem tekil — bağlantısız (yüzen) düğümleri kontrol et", e_badSweep: "Tarama: başlangıç ve bitiş sıfırdan büyük olmalı (ve başlangıç < bitiş)",
      wizTitle: "Filtre sihirbazı", wizFamily: "Yaklaşım", butter: "Butterworth (maksimum düz)", cheby: "Chebyshev (eşit dalgalı)", wizResp: "Tepki",
      lp: "Alçak geçiren", hp: "Yüksek geçiren", bp: "Bant geçiren", wizOrder: "Derece n", wizRipple: "Geçirme bandı dalgalanması (dB)", wizZ0: "Z0 (Ω)", wizFc: "Kesim fc (GHz)",
      wizF1: "Alt kenar f1 (GHz)", wizF2: "Üst kenar f2 (GHz)", cancel: "Vazgeç", generate: "Şematiği oluştur",
      thElem: "Eleman", thG: "g", thValue: "Değer", thType: "Görev", seriesL: "seri L", seriesC: "seri C", shuntL: "şönt L", shuntC: "şönt C", load: "Yük R",
      hintBut: "Butterworth: fc, −3.01 dB noktasıdır.", hintCheb: "Chebyshev: fc, dalgalanma bandının kenarıdır (−dalgalanma dB), −3 dB noktası değil.",
      hintEven: "Çift dereceli Chebyshev için yük g(n+1)·Z0 = {rl} Ω olmalı (Port 2 buna göre ayarlanır).", hintBp: "Bant geçiren: f0 = √(f1·f2) = {f0} GHz, oransal bant genişliği Δ = {d}.",
      confirmReplace: "Mevcut şematik değiştirilsin mi?", ex_custom: "Özel (mevcut şematik)",
      pre_butter3_lpf: "3. derece Butterworth alçak geçiren (toplu)", pre_cheb5_lpf: "5. derece Chebyshev 0.5 dB alçak geçiren (toplu)",
      pre_butter3_hpf: "3. derece Butterworth yüksek geçiren (toplu)", pre_butter3_bpf: "3. derece Butterworth bant geçiren 0.9–1.1 GHz (toplu)",
      pre_stub_notch: "Mikroşerit açık stub çentik (2 GHz'de λ/4)", pre_stepped_lpf: "Kademeli empedanslı mikroşerit alçak geçiren (fc ≈ 2.5 GHz)",
      pre_qwt: "Çeyrek dalga eşleştirici 50 → 100 Ω (2 GHz)", badFile: "Proje dosyası okunamadı.",
      tapHint: "bir parçaya dokun, sonra araç çubuğunu kullan",
    },
  };
  function initialLang() {
    try {
      const q = new URLSearchParams(location.search).get("lang");
      if (q === "en" || q === "tr") return q;
      const s = localStorage.getItem(LANG_STORE);
      if (s === "en" || s === "tr") return s;
    } catch (e) {}
    return "en";
  }
  let LANG = initialLang();
  const t = (k, v) => {
    let s = I18N[LANG][k];
    if (s === undefined) s = I18N.en[k];
    if (s === undefined) return k;
    if (v) for (const x in v) s = s.split("{" + x + "}").join(v[x]);
    return s;
  };

  // ================================================================== durum
  const S = {
    comps: [], wires: [], sel: null, presetId: "butter3_lpf",
    sweep: { f_start: 1e7, f_stop: 5e9, n_points: 501, sweep_type: "linear" },
    view: { tx: 40, ty: 120, k: 1 }, undo: [], redo: [],
    res: null, err: null, uid: 1, fitted: false,
    tiles: [
      { id: 1, fmt: "db", traces: { S11: true, S21: true, S12: false, S22: false }, hover: null, marker: null },
      { id: 2, fmt: "smith", traces: { S11: true, S21: false, S12: false, S22: false }, hover: null, marker: null },
    ],
  };
  let tileSeq = 3;
  const uid = () => "u" + (S.uid++).toString(36) + Math.random().toString(36).slice(2, 5);
  const byId = (id) => S.comps.find((c) => c.id === id);
  const wireById = (id) => S.wires.find((w) => w.id === id);

  function snapshot() { return JSON.stringify({ comps: S.comps, wires: S.wires }); }
  function restore(snap) {
    const o = JSON.parse(snap);
    S.comps = o.comps; S.wires = o.wires; S.sel = null;
  }
  function pushUndo(before) {
    if (before === undefined) return;
    if (S.undo.length && S.undo[S.undo.length - 1] === before) return;
    S.undo.push(before); if (S.undo.length > 100) S.undo.shift();
    S.redo = [];
  }
  function undo() { if (!S.undo.length) return; S.redo.push(snapshot()); restore(S.undo.pop()); afterEdit(true); }
  function redo() { if (!S.redo.length) return; S.undo.push(snapshot()); restore(S.redo.pop()); afterEdit(true); }

  function afterEdit(selectionChanged) {
    renderSchematic(); renderToolbar();
    if (selectionChanged) renderInspector();
    scheduleSim(); persist();
  }

  // ================================================================== geometri
  const BBOX = {
    resistor: [-20, -12, 20, 12], inductor: [-20, -12, 20, 12], capacitor: [-20, -12, 20, 12], tlin: [-20, -12, 20, 12], mlin: [-20, -12, 20, 12], mstep: [-20, -12, 20, 12],
    ground: [-14, -16, 14, 12], port: [-20, -10, 10, 10], open_stub: [-9, -22, 9, 20], short_stub: [-9, -22, 9, 20], tee: [-20, -8, 20, 20], cross: [-20, -20, 20, 20],
  };
  const VERTICAL_TYPES = new Set(["open_stub", "short_stub"]);
  const NOLABEL = new Set(["ground", "tee", "cross"]);
  const pin = (c, i) => SY.pinPos(c, i);

  function toLocal(c, p) {
    const a = ((c.rotation || 0) * Math.PI) / 180, cs = Math.round(Math.cos(a)), sn = Math.round(Math.sin(a));
    const dx = p.x - c.x, dy = p.y - c.y;
    return { x: dx * cs + dy * sn, y: -dx * sn + dy * cs };
  }
  function compHit(c, p) {
    const l = toLocal(c, p), b = BBOX[c.type];
    return l.x >= b[0] && l.x <= b[2] && l.y >= b[1] && l.y <= b[3];
  }

  function route(A, B) {
    if (A.x === B.x || A.y === B.y) return [A, B];
    const dx = Math.abs(B.x - A.x), dy = Math.abs(B.y - A.y);
    if (dx >= dy) { const mx = (A.x + B.x) / 2; return [A, { x: mx, y: A.y }, { x: mx, y: B.y }, B]; }
    const my = (A.y + B.y) / 2;
    return [A, { x: A.x, y: my }, { x: B.x, y: my }, B];
  }
  function polyLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); return L; }
  function pointAtFrac(pts, u) {
    const L = polyLen(pts); let d = u * L;
    for (let i = 1; i < pts.length; i++) {
      const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (d <= seg || i === pts.length - 1) { const r = seg ? d / seg : 0; return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * r, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * r }; }
      d -= seg;
    }
    return pts[pts.length - 1];
  }
  function nearestOnPoly(pts, p) {
    let best = { d: Infinity, frac: 0, pt: pts[0] }, acc = 0; const L = polyLen(pts) || 1;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy;
      let r = l2 ? ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2 : 0; r = clamp(r, 0, 1);
      const q = { x: a.x + vx * r, y: a.y + vy * r }, d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < best.d) best = { d, frac: (acc + Math.sqrt(l2) * r) / L, pt: q };
      acc += Math.sqrt(l2);
    }
    return best;
  }
  function wirePoints(w) {
    const ca = byId(w.item_a);
    if (!ca) return null;
    const A = pin(ca, w.pin_a);
    if (w.branch) {
      const base = wireById(w.branch.wire), pts = base && base !== w ? wirePoints(base) : null;
      if (pts) return route(A, pointAtFrac(pts, w.branch.frac));
    }
    const cb = byId(w.item_b);
    if (!cb) return null;
    return route(A, pin(cb, w.pin_b));
  }

  // ================================================================== şematik çizimi
  const SYM = {
    resistor: '<path class="body" d="M-20 0H-12L-9 -8L-3 8L3 -8L9 8L12 0H20"/>',
    inductor: '<path class="body" d="M-20 0H-12A3 8 0 0 1 -6 0A3 8 0 0 1 0 0A3 8 0 0 1 6 0A3 8 0 0 1 12 0H20"/>',
    capacitor: '<path class="body" d="M-20 0H-4M-4 -10V10M4 -10V10M4 0H20"/>',
    ground: '<path class="body" d="M0 -16V0M-8 0H8M-5 5H5M-2 10H2"/>',
    port: '<path class="body" d="M-20 0H-8"/><circle class="body" cx="0" cy="0" r="8"/>',
    tlin: '<path class="body" d="M-20 0H-14M14 0H20"/><rect class="body" x="-14" y="-9" width="28" height="18"/>',
    mlin: '<rect class="body fillbody" x="-14" y="-6" width="28" height="12"/><path class="body" d="M-20 0H-14M14 0H20"/>',
    mstep: '<path class="body" d="M-20 0H-14M14 0H20"/><rect class="body" x="-14" y="-9" width="14" height="18"/><rect class="body" x="0" y="-4" width="14" height="8"/>',
    open_stub: '<path class="body" d="M0 20V-8"/><rect class="body" x="-6" y="-8" width="12" height="12"/>',
    short_stub: '<path class="body" d="M0 20V-8"/><rect class="body" x="-6" y="-8" width="12" height="12"/><path class="body" d="M-6 -20H6M-3.5 -16H3.5M-1.5 -12H1.5"/>',
    tee: '<path class="body" d="M-20 0H20M0 0V20"/>',
    cross: '<path class="body" d="M-20 0H20M0 -20V20"/>',
  };
  const unitShort = (u) => (u === "Ohm" ? "Ω" : u === "kOhm" ? "kΩ" : u);
  const fmtNum = (v) => String(+Number(v).toPrecision(5));

  // iki satırlı etiket: [referans, değer]
  function labelFor(c) {
    if (NOLABEL.has(c.type)) return null;
    const val = c.type === "resistor" || c.type === "inductor" || c.type === "capacitor" || c.type === "port" ? fmtNum(c.value) + " " + unitShort(c.unit) : "";
    return [c.ref, val];
  }
  function labelPos(c) {
    const vertical = VERTICAL_TYPES.has(c.type) ? (c.rotation % 180 === 0) : (c.rotation % 180 === 90);
    if (vertical) return { x: c.x + 14, y: c.y - 2, anchor: "start" };
    const b = BBOX[c.type];
    return { x: c.x, y: c.y + b[3] + 13, anchor: "middle" };
  }

  function compMarkup(c, opts) {
    opts = opts || {};
    const sel = !opts.noSel && S.sel && S.sel.kind === "comp" && S.sel.id === c.id;
    let g = `<g class="comp${sel ? " sel" : ""}" data-id="${c.id}" transform="translate(${c.x},${c.y}) rotate(${c.rotation})">${SYM[c.type]}`;
    if (c.type === "port") g += `<text class="pnum" text-anchor="middle" dominant-baseline="central" transform="rotate(${-c.rotation})">${c.port_number == null ? "" : c.port_number}</text>`;
    for (const [lx, ly] of SY.PIN_LOCAL[c.type]) g += `<circle class="pin" cx="${lx}" cy="${ly}" r="3.6"/>`;
    g += "</g>";
    const lab = labelFor(c);
    if (lab) {
      const p = labelPos(c);
      g += `<text class="lbl" x="${p.x}" y="${p.y}" text-anchor="${p.anchor}"><tspan font-weight="700">${esc(lab[0])}</tspan>${lab[1] ? `<tspan x="${p.x}" dy="12" fill="#94a3b8">${esc(lab[1])}</tspan>` : ""}</text>`;
    }
    return g;
  }
  function wireMarkup(w) {
    const pts = wirePoints(w);
    if (!pts) return "";
    const d = "M" + pts.map((p) => p.x + " " + p.y).join("L");
    const sel = S.sel && S.sel.kind === "wire" && S.sel.id === w.id;
    let s = `<path class="wire${sel ? " sel" : ""}" d="${d}"/>`;
    if (w.branch) { const e = pts[pts.length - 1]; s += `<circle class="junction" cx="${e.x}" cy="${e.y}" r="3.4"/>`; }
    return s;
  }

  function renderSchematic() {
    $("wiresG").innerHTML = S.wires.map(wireMarkup).join("");
    $("compsG").innerHTML = S.comps.map((c) => compMarkup(c)).join("");
    $("vp").setAttribute("transform", `translate(${S.view.tx},${S.view.ty}) scale(${S.view.k})`);
  }

  function renderToolbar() {
    $("tUndo").disabled = !S.undo.length; $("tRedo").disabled = !S.redo.length;
    const hasComp = S.sel && S.sel.kind === "comp";
    $("tRotate").disabled = !hasComp; $("tDup").disabled = !hasComp; $("tDel").disabled = !S.sel;
  }

  function fitView() {
    const svg = $("sch"), r = svg.getBoundingClientRect();
    if (r.width < 50 || r.height < 50) return;
    if (!S.comps.length) { S.view = { tx: r.width / 2, ty: r.height / 2, k: 1 }; renderSchematic(); return; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of S.comps) {
      for (let i = 0; i < SY.PIN_LOCAL[c.type].length; i++) { const p = pin(c, i); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
      x0 = Math.min(x0, c.x - 20); x1 = Math.max(x1, c.x + 20); y0 = Math.min(y0, c.y - 20); y1 = Math.max(y1, c.y + 36);
    }
    const w = x1 - x0 + 70, h = y1 - y0 + 60;
    const k = clamp(Math.min(r.width / w, r.height / h), 0.35, 1.5);
    S.view = { k, tx: r.width / 2 - ((x0 + x1) / 2) * k, ty: r.height / 2 - ((y0 + y1) / 2) * k };
    S.fitted = true; renderSchematic();
  }
  function zoomAt(factor, cx, cy) {
    const r = $("sch").getBoundingClientRect(); cx = cx === undefined ? r.width / 2 : cx; cy = cy === undefined ? r.height / 2 : cy;
    const k = clamp(S.view.k * factor, 0.25, 3), f = k / S.view.k;
    S.view = { k, tx: cx - (cx - S.view.tx) * f, ty: cy - (cy - S.view.ty) * f };
    renderSchematic();
  }

  // ================================================================== etkileşim (işaretçi)
  const svg = $("sch");
  let drag = null;

  function toScene(e) {
    const r = svg.getBoundingClientRect();
    return { x: (e.clientX - r.left - S.view.tx) / S.view.k, y: (e.clientY - r.top - S.view.ty) / S.view.k };
  }
  function hitPin(p) {
    const rad = Math.max(8 / S.view.k, 6);
    let best = null, bd = rad;
    for (let i = S.comps.length - 1; i >= 0; i--) {
      const c = S.comps[i];
      for (let k = 0; k < SY.PIN_LOCAL[c.type].length; k++) { const q = pin(c, k), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = { comp: c, pin: k, pos: q }; } }
    }
    return best;
  }
  function hitComp(p) { for (let i = S.comps.length - 1; i >= 0; i--) if (compHit(S.comps[i], p)) return S.comps[i]; return null; }
  function hitWire(p) {
    const tol = Math.max(7 / S.view.k, 5); let best = null;
    for (const w of S.wires) {
      const pts = wirePoints(w); if (!pts) continue;
      const n = nearestOnPoly(pts, p);
      if (n.d <= tol && (!best || n.d < best.d)) best = { wire: w, d: n.d, frac: n.frac, pt: n.pt };
    }
    return best;
  }

  function select(sel) {
    S.sel = sel; renderSchematic(); renderInspector(); renderToolbar();
  }

  svg.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button > 1) return;
    svg.focus({ preventScroll: true });
    const p = toScene(e);
    const hp = hitPin(p);
    try { svg.setPointerCapture(e.pointerId); } catch (err) {}
    if (hp) {
      drag = { mode: "wire", from: hp, cur: hp.pos, id: e.pointerId };
      return;
    }
    const hc = hitComp(p);
    if (hc) {
      select({ kind: "comp", id: hc.id });
      drag = { mode: "move", comp: hc, start: p, ox: hc.x, oy: hc.y, before: snapshot(), moved: false, id: e.pointerId };
      return;
    }
    const hw = hitWire(p);
    if (hw) { select({ kind: "wire", id: hw.wire.id }); drag = null; return; }
    select(null);
    drag = { mode: "pan", sx: e.clientX, sy: e.clientY, tx: S.view.tx, ty: S.view.ty, id: e.pointerId };
    svg.classList.add("panning");
  });

  svg.addEventListener("pointermove", (e) => {
    const p = toScene(e);
    if (!drag) {
      const hp = hitPin(p);
      svg.style.cursor = hp ? "crosshair" : "default";
      $("status").textContent = hp ? `${hp.comp.ref} · pin ${hp.pin}` : "";
      return;
    }
    if (drag.mode === "pan") {
      S.view.tx = drag.tx + (e.clientX - drag.sx); S.view.ty = drag.ty + (e.clientY - drag.sy); renderSchematic();
    } else if (drag.mode === "move") {
      const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
      if (!drag.moved && Math.hypot(dx, dy) * S.view.k < 3) return;
      drag.moved = true;
      drag.comp.x = snap(drag.ox + dx); drag.comp.y = snap(drag.oy + dy);
      renderSchematic();
    } else if (drag.mode === "wire") {
      const hp = hitPin(p);
      if (Math.hypot(p.x - drag.from.pos.x, p.y - drag.from.pos.y) * S.view.k > 4) drag.moved = true;
      drag.cur = hp ? hp.pos : p; drag.target = hp;
      const pts = route(drag.from.pos, drag.cur);
      $("overG").innerHTML = `<path class="tempwire" d="M${pts.map((q) => q.x + " " + q.y).join("L")}"/>` + (hp ? `<circle cx="${hp.pos.x}" cy="${hp.pos.y}" r="7" fill="none" stroke="#fff" stroke-width="1.5"/>` : "");
    }
  });

  function endDrag(e, cancel) {
    if (!drag) return;
    const d = drag; drag = null;
    svg.classList.remove("panning");
    $("overG").innerHTML = "";
    if (d.mode === "move") {
      if (d.moved && !cancel) { pushUndo(d.before); afterEdit(false); }
      else if (d.moved) { d.comp.x = d.ox; d.comp.y = d.oy; renderSchematic(); }
      return;
    }
    if (d.mode === "wire" && !cancel && !d.moved) { select({ kind: "comp", id: d.from.comp.id }); return; }
    if (d.mode === "wire" && !cancel) {
      const p = toScene(e), from = d.from;
      const hp = hitPin(p);
      const before = snapshot();
      if (hp && !(hp.comp.id === from.comp.id && hp.pin === from.pin)) {
        if (!S.wires.some((w) => (w.item_a === from.comp.id && w.pin_a === from.pin && w.item_b === hp.comp.id && w.pin_b === hp.pin) || (w.item_b === from.comp.id && w.pin_b === from.pin && w.item_a === hp.comp.id && w.pin_a === hp.pin))) {
          S.wires.push({ id: uid(), item_a: from.comp.id, pin_a: from.pin, item_b: hp.comp.id, pin_b: hp.pin, orthogonal: true });
          pushUndo(before); afterEdit(false);
        }
        return;
      }
      if (!hp) {
        const hw = hitWire(p);
        if (hw) {
          const w = hw.wire;
          S.wires.push({ id: uid(), item_a: from.comp.id, pin_a: from.pin, item_b: w.item_a, pin_b: w.pin_a, branch: { wire: w.id, frac: hw.frac }, orthogonal: true });
          pushUndo(before); afterEdit(false);
        }
      }
    }
  }
  svg.addEventListener("pointerup", (e) => endDrag(e, false));
  svg.addEventListener("pointercancel", (e) => endDrag(e, true));
  svg.addEventListener("wheel", (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const r = svg.getBoundingClientRect();
    zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });

  window.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    if (!$("wizModal").hidden) { if (e.key === "Escape") closeWizard(); return; }
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && k === "y") { e.preventDefault(); redo(); }
    else if (k === "delete" || k === "backspace") { if (S.sel) { e.preventDefault(); deleteSelection(); } }
    else if (k === "r" && !e.ctrlKey && !e.metaKey) { rotateSelection(); }
    else if (k === "d" && !e.ctrlKey && !e.metaKey) { duplicateSelection(); }
    else if (k === "escape") { if (drag) endDrag(e, true); else select(null); }
    else if (k === "+" || k === "=") zoomAt(1.15);
    else if (k === "-") zoomAt(1 / 1.15);
  });

  // ================================================================== düzenleme işlemleri
  function nextPortNumber() { let n = 1; const used = new Set(S.comps.filter((c) => c.type === "port").map((c) => c.port_number)); while (used.has(n)) n++; return n; }
  function nextRef(type) {
    const pre = RF.REF_PREFIX[type]; let n = 1; const used = new Set(S.comps.map((c) => c.ref));
    while (used.has(pre + n)) n++; return pre + n;
  }
  function makeComp(type, x, y) {
    return {
      id: uid(), type, x: snap(x), y: snap(y), rotation: 0, ref: nextRef(type),
      value: RF.DEFAULT_VALUE[type] || 0, unit: RF.DEFAULT_UNIT[type] || "",
      port_number: type === "port" ? nextPortNumber() : null, params: RF.defaultParams(type),
    };
  }
  function addComp(type, x, y) {
    const before = snapshot();
    const c = makeComp(type, x, y);
    S.comps.push(c); S.sel = { kind: "comp", id: c.id };
    pushUndo(before); afterEdit(true);
  }
  function deleteSelection() {
    if (!S.sel) return;
    const before = snapshot();
    if (S.sel.kind === "comp") {
      const id = S.sel.id;
      S.comps = S.comps.filter((c) => c.id !== id);
      S.wires = S.wires.filter((w) => w.item_a !== id && w.item_b !== id);
    } else S.wires = S.wires.filter((w) => w.id !== S.sel.id);
    S.sel = null; pushUndo(before); afterEdit(true);
  }
  function rotateSelection() {
    if (!S.sel || S.sel.kind !== "comp") return;
    const c = byId(S.sel.id), before = snapshot();
    c.rotation = (c.rotation + 90) % 360; pushUndo(before); afterEdit(true);
  }
  function duplicateSelection() {
    if (!S.sel || S.sel.kind !== "comp") return;
    const c = byId(S.sel.id), before = snapshot();
    const n = JSON.parse(JSON.stringify(c)); n.id = uid(); n.ref = nextRef(c.type); n.x += 40; n.y += 40;
    if (c.type === "port") n.port_number = nextPortNumber();
    S.comps.push(n); S.sel = { kind: "comp", id: n.id }; pushUndo(before); afterEdit(true);
  }
  function clearAll() {
    const before = snapshot(); S.comps = []; S.wires = []; S.sel = null; pushUndo(before); S.presetId = "custom"; $("presetSel").value = "custom"; afterEdit(true); fitView();
  }
  $("tUndo").onclick = undo; $("tRedo").onclick = redo; $("tRotate").onclick = rotateSelection; $("tDup").onclick = duplicateSelection;
  $("tDel").onclick = deleteSelection; $("tFit").onclick = fitView; $("tClear").onclick = clearAll;
  $("tZoomIn").onclick = () => zoomAt(1.2); $("tZoomOut").onclick = () => zoomAt(1 / 1.2);

  // ================================================================== palet
  const PALETTE = [
    ["grpLumped", ["resistor", "capacitor", "inductor"]],
    ["grpMicro", ["tlin", "mlin", "mstep", "open_stub", "short_stub", "tee", "cross"]],
    ["grpSrc", ["ground"]],
    ["grpPorts", ["port"]],
  ];
  function buildPalette() {
    $("palItems").innerHTML = PALETTE.map(([g, items]) =>
      `<div class="pal-group"><h4 data-i18n="${g}">${t(g)}</h4>` +
      items.map((it) => `<div class="pal-item" data-type="${it}"><svg viewBox="-24 -24 48 48">${SYM[it].replace(/class="body fillbody"/g, 'class="body fillbody"')}</svg><span data-i18n="${it}">${t(it)}</span></div>`).join("") + "</div>"
    ).join("");
  }
  let palDrag = null;
  $("palette").addEventListener("pointerdown", (e) => {
    const item = e.target.closest(".pal-item");
    if (!item) return;
    palDrag = { type: item.dataset.type, x: e.clientX, y: e.clientY, ghost: null, moved: false };
    try { item.setPointerCapture(e.pointerId); } catch (err) {}
  });
  $("palette").addEventListener("pointermove", (e) => {
    if (!palDrag) return;
    if (!palDrag.moved && Math.hypot(e.clientX - palDrag.x, e.clientY - palDrag.y) > 6) {
      palDrag.moved = true;
      const gh = document.createElement("div");
      gh.style.cssText = "position:fixed;z-index:99;pointer-events:none;width:60px;height:40px;opacity:.85";
      gh.innerHTML = `<svg viewBox="-24 -24 48 48" style="width:60px;height:40px;overflow:visible"><style>.body{fill:none;stroke:#e2e8f0;stroke-width:2.2}.fillbody{fill:#8c8c96}</style>${SYM[palDrag.type]}</svg>`;
      document.body.appendChild(gh); palDrag.ghost = gh;
    }
    if (palDrag.ghost) { palDrag.ghost.style.left = e.clientX - 30 + "px"; palDrag.ghost.style.top = e.clientY - 20 + "px"; }
  });
  function endPalDrag(e) {
    if (!palDrag) return;
    const d = palDrag; palDrag = null;
    if (d.ghost) d.ghost.remove();
    const r = svg.getBoundingClientRect(), inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (d.moved && inside) {
      addComp(d.type, (e.clientX - r.left - S.view.tx) / S.view.k, (e.clientY - r.top - S.view.ty) / S.view.k);
    } else if (!d.moved) {
      const off = (S.comps.length % 6) * 20;                 // tıklayınca görünüm merkezine (kademeli) yerleştir
      addComp(d.type, (r.width / 2 - S.view.tx) / S.view.k + off, (r.height / 2 - S.view.ty) / S.view.k + off);
    }
  }
  $("palette").addEventListener("pointerup", endPalDrag);
  $("palette").addEventListener("pointercancel", () => { if (palDrag && palDrag.ghost) palDrag.ghost.remove(); palDrag = null; });

  // ================================================================== inspector
  function midFreq() { return (S.sweep.f_start + S.sweep.f_stop) / 2; }
  function fmtFreq(f) {
    if (!isFinite(f)) return "—";
    if (f >= 0.9995e9) return +(f / 1e9).toPrecision(4) + " GHz";
    if (f >= 0.9995e6) return +(f / 1e6).toPrecision(4) + " MHz";
    return +(f / 1e3).toPrecision(4) + " kHz";
  }
  const fx = (v, d) => { if (!isFinite(v)) return "—"; const s = v.toFixed(d === undefined ? 2 : d); return /^-0(\.0+)?$/.test(s) ? s.slice(1) : s; };
  let inspBefore = null;

  function renderInspector() {
    const el = $("inspBody");
    if (!S.sel) { el.innerHTML = `<div class="insp-hint">${esc(t("inspEmpty"))}</div>`; return; }
    if (S.sel.kind === "wire") {
      el.innerHTML = `<div class="insp-title">${esc(t("inspWire"))}</div><div class="insp-hint">${esc(t("wireInfo"))}</div><div class="insp-actions"><button class="btn small" id="inDelWire">${esc(t("delBtn"))}</button></div>`;
      $("inDelWire").onclick = deleteSelection; return;
    }
    const c = byId(S.sel.id); if (!c) { el.innerHTML = ""; return; }
    const lumped = ["resistor", "inductor", "capacitor", "port"].includes(c.type);
    let h = `<div class="insp-title">${esc(c.ref)} <small>${esc(t(c.type))}</small></div>`;
    h += `<div class="irow"><label>${esc(t("fRef"))}</label><input id="inRef" value="${esc(c.ref)}" maxlength="12"></div>`;
    if (c.type === "port") h += `<div class="irow"><label>${esc(t("fPort"))}</label><input value="${c.port_number}" disabled></div>`;
    if (lumped) {
      h += `<div class="irow"><label>${esc(c.type === "port" ? t("fPortZ") : t("fValue"))}</label><div class="vu"><input id="inVal" type="number" step="any" value="${fmtNum(c.value)}"><select id="inUnit">${RF.UNIT_OPTIONS[c.type].map((u) => `<option value="${u}"${u === c.unit ? " selected" : ""}>${unitShort(u)}</option>`).join("")}</select></div></div>`;
    }
    for (const spec of RF.PARAM_SPECS[c.type] || []) {
      h += `<div class="irow"><label>${esc(t(spec.label))}</label><input class="inP" data-key="${spec.key}" type="number" step="any" value="${fmtNum(c.params[spec.key])}"></div>`;
    }
    h += `<div class="irow"><label>${esc(t("fRot"))}</label><input value="${c.rotation}°" disabled></div>`;
    h += `<div id="inCalc"></div>`;
    if (c.type === "mstep") h += `<div class="note">${esc(t("noteStep"))}</div>`;
    if (c.type === "open_stub" || c.type === "short_stub") h += `<div class="note">${esc(t("noteStub", { end: t(c.type === "open_stub" ? "endOpen" : "endShort") }))}</div>`;
    if (c.type === "ground") h += `<div class="note">${esc(t("noteGnd"))}</div>`;
    if (c.type === "port") h += `<div class="note">${esc(t("notePort"))}</div>`;
    h += `<div class="insp-actions"><button class="btn small" id="inRot">${esc(t("rotBtn"))}</button><button class="btn small" id="inDup">⧉</button><button class="btn small" id="inDel">${esc(t("delBtn"))}</button></div>`;
    el.innerHTML = h;
    updateCalc();

    const snapOn = () => { inspBefore = snapshot(); };
    const ensureSnap = () => { if (inspBefore === null) inspBefore = snapshot(); };
    const commit = () => { if (inspBefore !== null) { pushUndo(inspBefore); inspBefore = null; renderToolbar(); } };
    el.querySelectorAll("input,select").forEach((i) => i.addEventListener("focus", snapOn));
    $("inRef").addEventListener("input", (e) => { ensureSnap(); c.ref = e.target.value || c.ref; renderSchematic(); persist(); });
    $("inRef").addEventListener("change", commit);
    if (lumped) {
      $("inVal").addEventListener("input", (e) => { const v = parseFloat(e.target.value); if (isFinite(v) && v >= 0) { ensureSnap(); c.value = v; liveChange(); } });
      $("inVal").addEventListener("change", commit);
      $("inUnit").addEventListener("change", (e) => { ensureSnap(); c.unit = e.target.value; liveChange(); commit(); });
    }
    el.querySelectorAll(".inP").forEach((i) => {
      i.addEventListener("input", (e) => { const v = parseFloat(e.target.value); if (isFinite(v)) { ensureSnap(); c.params[i.dataset.key] = v; liveChange(); } });
      i.addEventListener("change", commit);
    });
    $("inRot").onclick = rotateSelection; $("inDup").onclick = duplicateSelection; $("inDel").onclick = deleteSelection;
  }
  function liveChange() { renderSchematic(); updateCalc(); scheduleSim(); persist(); }

  function updateCalc() {
    const box = $("inCalc"); if (!box || !S.sel || S.sel.kind !== "comp") return;
    const c = byId(S.sel.id); if (!c) return;
    const f = midFreq(), ff = fmtFreq(f);
    let h = "";
    if (c.type === "mlin" || c.type === "open_stub" || c.type === "short_stub") {
      const p = c.params;
      if (p.width > 0 && p.h > 0) {
        const { eeff, z0 } = RF.effectiveDielectricAndZ0(p.width * 1e-3, p.h * 1e-3, p.er);
        const lam = RF.C0 / (f * Math.sqrt(eeff)) * 1e3;
        h += `<div class="calc">${t("calcZ0", { z0: fx(z0, 2), eeff: fx(eeff, 3) })}<br>${t("calcLen", { f: ff, deg: fx((360 * p.length) / lam, 1), qw: fx(lam / 4, 2) })}</div>`;
        h += `<div class="synth-row"><div class="irow" style="margin:0"><label style="grid-column:1/-1;margin-bottom:2px">${esc(t("setW"))}</label></div></div>`;
        h += `<div class="synth-row"><input id="inZt" type="number" step="any" value="${fx(z0, 1)}" style="padding:6px 8px;border-radius:8px;border:1px solid var(--line);background:rgba(0,0,0,.35)"><button class="btn small" id="inZtGo">${esc(t("apply"))}</button></div>`;
      }
    } else if (c.type === "mstep") {
      const p = c.params;
      if (p.width1 > 0 && p.width2 > 0 && p.h > 0) {
        const a = RF.effectiveDielectricAndZ0(p.width1 * 1e-3, p.h * 1e-3, p.er), b = RF.effectiveDielectricAndZ0(p.width2 * 1e-3, p.h * 1e-3, p.er);
        h += `<div class="calc">${t("calcStep", { z1: fx(a.z0, 1), z2: fx(b.z0, 1) })}</div>`;
      }
    } else if (c.type === "tlin") {
      const p = c.params;
      if (p.er_eff > 0) { const lam = RF.C0 / (f * Math.sqrt(p.er_eff)) * 1e3; h += `<div class="calc">${t("calcLenT", { f: ff, deg: fx((360 * p.length) / lam, 1) })}</div>`; }
    } else if (c.type === "inductor" || c.type === "capacitor") {
      const v = RF.baseValue(c), w = 2 * Math.PI * f;
      if (v > 0) h += `<div class="calc">${t("calcXL", { f: ff, x: c.type === "inductor" ? fx(w * v, 2) : fx(-1 / (w * v), 2) })}</div>`;
    }
    box.innerHTML = h;
    const go = $("inZtGo");
    if (go) go.onclick = () => {
      const zt = parseFloat($("inZt").value); if (!(zt > 0)) return;
      const before = snapshot();
      c.params.width = Math.round(RF.widthForZ0(zt, c.params.h * 1e-3, c.params.er) * 1e6) / 1e3;
      pushUndo(before); afterEdit(true);
    };
  }

  // ================================================================== simülasyon
  let simTimer = null;
  function scheduleSim() { clearTimeout(simTimer); simTimer = setTimeout(simulate, 140); }
  function readSweep() {
    const fa = parseFloat($("fStart").value) * 1e6, fb = parseFloat($("fStop").value) * 1e6, n = parseInt($("nPts").value, 10);
    return { f_start: fa, f_stop: fb, n_points: clamp(isFinite(n) ? n : 501, 2, 4001), sweep_type: $("sweepType").value };
  }
  function writeSweep() {
    $("fStart").value = +(S.sweep.f_start / 1e6).toPrecision(6); $("fStop").value = +(S.sweep.f_stop / 1e6).toPrecision(6);
    $("nPts").value = S.sweep.n_points; $("sweepType").value = S.sweep.sweep_type;
  }
  function simulate() {
    clearTimeout(simTimer);
    const sw = readSweep();
    S.err = null; S.res = null;
    if (!(sw.f_start > 0 && sw.f_stop > sw.f_start)) { S.err = { code: "badSweep" }; showResults(); return; }
    S.sweep = sw;
    const t0 = performance.now();
    try {
      const freqs = RF.frequencies(sw);
      S.res = RF.solveS(S.comps, S.wires, freqs);
      S.res.ms = Math.round(performance.now() - t0);
    } catch (e) {
      if (e instanceof RF.NetlistError) S.err = { code: e.code, info: e.info };
      else { S.err = { code: "internal", msg: String(e && e.message) }; console.error(e); }
    }
    showResults(); updateCalc(); persist();
  }

  function warnText(w) {
    const k = "w_" + w.code;
    return t(k, { ref: w.ref, pin: w.pin, port: w.port });
  }

  function measurements(res) {
    if (!res || res.ports.length < 2) return [];
    const f = res.freqs, db = res.S.map((s) => RF.sDb(s[1][0])), out = [];
    let pk = -Infinity, pi = 0;
    db.forEach((v, i) => { if (isFinite(v) && v > pk) { pk = v; pi = i; } });
    if (!isFinite(pk)) return [];
    out.push(`<span class="mchip">${esc(t("mPeak"))}: <b>${fx(pk, 2)} dB</b> @ <b>${fmtFreq(f[pi])}</b></span>`);
    const lvl = pk - 3.0103, cr = [];
    for (let i = 1; i < f.length; i++) {
      const a = db[i - 1] - lvl, b = db[i] - lvl;
      if (isFinite(a) && isFinite(b) && a * b < 0) cr.push(f[i - 1] + ((f[i] - f[i - 1]) * (0 - a)) / (b - a));
    }
    if (cr.length) {
      out.push(`<span class="mchip">${esc(t(cr.length > 1 ? "mCuts" : "mCut"))}: <b>${cr.slice(0, 4).map(fmtFreq).join(" · ")}</b></span>`);
      if (cr.length === 2) out.push(`<span class="mchip">${esc(t("mBw"))}: <b>${fmtFreq(cr[1] - cr[0])}</b></span>`);
    }
    let mn = Infinity, mi = 0;
    db.forEach((v, i) => { if (isFinite(v) && v < mn) { mn = v; mi = i; } });
    const edge = Math.max(2, Math.round(f.length * 0.03));
    if (mn < pk - 20 && mi >= edge && mi < f.length - edge && db[0] > mn + 10 && db[f.length - 1] > mn + 10) out.push(`<span class="mchip">${esc(t("mNotch"))}: <b>${fx(mn, 1)} dB</b> @ <b>${fmtFreq(f[mi])}</b></span>`);
    const rl = res.S.map((s) => RF.sDb(s[0][0])); let rb = Infinity, ri = 0;
    rl.forEach((v, i) => { if (isFinite(v) && v < rb) { rb = v; ri = i; } });
    if (isFinite(rb)) out.push(`<span class="mchip">${esc(t("mRl"))}: <b>${rb < -100 ? "&gt; 100" : fx(-rb, 1)} dB</b> @ <b>${fmtFreq(f[ri])}</b></span>`);
    return out;
  }

  function showResults() {
    const wEl = $("warnings"), mEl = $("measures"), msg = $("simMsg");
    let html = "";
    if (S.err) {
      const e = S.err;
      html += `<div class="warn err">${esc(e.code === "internal" ? e.msg : t("e_" + e.code, e.info || {}))}</div>`;
      msg.className = "msg err"; msg.textContent = "";
      mEl.innerHTML = "";
    } else if (S.res) {
      // Portlar zaten toprağa göre tanımlıdır: "toprak yok" uyarısı yalnızca toplu eleman (R/L/C) varken anlamlı
      const needsGnd = S.comps.some((c) => c.type === "resistor" || c.type === "inductor" || c.type === "capacitor");
      for (const w of S.res.warnings) if (w.code !== "noGround" || needsGnd) html += `<div class="warn">${esc(warnText(w))}</div>`;
      msg.className = "msg"; msg.textContent = t("okRun", { n: S.res.freqs.length, ms: S.res.ms });
      mEl.innerHTML = measurements(S.res).join("");
    }
    wEl.innerHTML = html;
    drawAllTiles();
  }

  // ================================================================== grafikler
  const TRACE_COLORS = { S11: "#f59e0b", S21: "#5ab4ff", S12: "#a78bfa", S22: "#34d17f" };
  const PARAMS = ["S11", "S21", "S12", "S22"];
  const FMTS = [["db", "fmtDb"], ["phase", "fmtPhase"], ["vswr", "fmtVswr"], ["gd", "fmtGd"], ["smith", "fmtSmith"]];
  const DPR = Math.min(2, window.devicePixelRatio || 1);

  function paramIdx(p) { return [parseInt(p[1], 10) - 1, parseInt(p[2], 10) - 1]; }
  function seriesFor(p, fmt) {
    const [k, i] = paramIdx(p), res = S.res;
    if (!res || k >= res.ports.length || i >= res.ports.length) return null;
    const col = res.S.map((s) => s[k][i]);
    if (fmt === "db") return col.map((c) => (isFinite(c[0]) ? RF.sDb(c) : NaN));
    if (fmt === "phase") return col.map((c) => (isFinite(c[0]) ? RF.sDeg(c) : NaN));
    if (fmt === "vswr") return col.map((c) => (isFinite(c[0]) ? RF.sVswr(c) : NaN));
    if (fmt === "gd") return res.S.every((s) => isFinite(s[k][i][0])) ? RF.groupDelay(res, k, i).map((v) => v * 1e9) : col.map(() => NaN);
    return null;
  }

  function niceStep(span, n) {
    const raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / mag;
    return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
  }

  function buildTile(tile) {
    const el = document.createElement("div");
    el.className = "tile" + (tile.fmt === "smith" ? " smith" : "");
    el.dataset.id = tile.id;
    el.innerHTML = `<div class="tile-head">
      <select class="fmtSel">${FMTS.map(([v, k]) => `<option value="${v}"${v === tile.fmt ? " selected" : ""}>${esc(t(k))}</option>`).join("")}</select>
      ${PARAMS.map((p) => `<span class="chip${tile.traces[p] ? " on" : ""}" data-p="${p}" style="${tile.traces[p] ? `background:${TRACE_COLORS[p]}33;border-color:${TRACE_COLORS[p]}` : ""}">${p}</span>`).join("")}
      ${S.tiles.length > 1 ? `<button class="tool tile-x" title="✕">✕</button>` : ""}
    </div>
    <canvas></canvas>
    <div class="readout"></div>`;
    const cv = el.querySelector("canvas");
    el.querySelector(".fmtSel").onchange = (e) => { tile.fmt = e.target.value; tile.hover = null; tile.marker = null; renderTiles(); };
    el.querySelectorAll(".chip").forEach((c) => (c.onclick = () => { tile.traces[c.dataset.p] = !tile.traces[c.dataset.p]; renderTiles(); }));
    const x = el.querySelector(".tile-x"); if (x) x.onclick = () => { S.tiles = S.tiles.filter((q) => q !== tile); renderTiles(); };
    const idxAt = (e) => {
      const r = cv.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * (cv.width / DPR), py = ((e.clientY - r.top) / r.height) * (cv.height / DPR);
      return tile._pick ? tile._pick(px, py) : null;
    };
    cv.addEventListener("pointermove", (e) => { const i = idxAt(e); if (i !== tile.hover) { tile.hover = i; drawTile(tile); } });
    cv.addEventListener("pointerleave", () => { tile.hover = null; drawTile(tile); });
    cv.addEventListener("click", (e) => { const i = idxAt(e); tile.marker = i === tile.marker ? null : i; drawTile(tile); });
    tile._el = el; tile._cv = cv;
    return el;
  }
  function renderTiles() {
    const host = $("tiles"); host.innerHTML = "";
    S.tiles.forEach((tile) => host.appendChild(buildTile(tile)));
    drawAllTiles();
  }
  function drawAllTiles() { S.tiles.forEach(drawTile); }

  function sizeCanvas(cv) {
    const r = cv.getBoundingClientRect(); const w = Math.max(200, Math.round(r.width || 400)), h = Math.max(120, Math.round(r.height || 250));
    if (cv.width !== w * DPR || cv.height !== h * DPR) { cv.width = w * DPR; cv.height = h * DPR; }
    const g = cv.getContext("2d"); g.setTransform(DPR, 0, 0, DPR, 0, 0);
    return { g, W: w, H: h };
  }

  function drawTile(tile) {
    const cv = tile._cv; if (!cv) return;
    const el = tile._el; el.classList.toggle("smith", tile.fmt === "smith");
    const { g, W, H } = sizeCanvas(cv);
    g.clearRect(0, 0, W, H);
    const ro = el.querySelector(".readout");
    if (!S.res) { g.fillStyle = "#64748b"; g.font = "13px Inter,sans-serif"; g.textAlign = "center"; g.fillText(S.err ? "—" : t("needSim"), W / 2, H / 2); ro.innerHTML = ""; tile._pick = null; return; }
    if (tile.fmt === "smith") drawSmith(tile, g, W, H, ro); else drawCartesian(tile, g, W, H, ro);
  }

  function drawCartesian(tile, g, W, H, ro) {
    const res = S.res, f = res.freqs;
    const unitDiv = f[f.length - 1] >= 1e9 ? 1e9 : 1e6, unit = unitDiv === 1e9 ? "GHz" : "MHz";
    const series = PARAMS.filter((p) => tile.traces[p]).map((p) => ({ p, y: seriesFor(p, tile.fmt) })).filter((s) => s.y);
    const L = 54, R = 12, T = 10, B = 34, pw = W - L - R, ph = H - T - B;
    let lo = Infinity, hi = -Infinity;
    for (const s of series) for (const v of s.y) if (isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (!isFinite(lo)) { lo = 0; hi = 1; }
    if (tile.fmt === "db") {
      // eksen tabanı iletim izlerinden (S21/S12) belirlenir; derin S11 dipleri alt çizgide kırpılır
      let loT = Infinity;
      for (const s of series) if (s.p === "S21" || s.p === "S12") for (const v of s.y) if (isFinite(v)) loT = Math.min(loT, v);
      if (isFinite(loT)) lo = loT;
      hi = hi > 0 ? Math.ceil(hi) : 0; lo = Math.max(lo, -100);
      const st = niceStep(hi - lo || 10, 6); lo = Math.floor(lo / st) * st; if (hi - lo < 10) lo = hi - 10;
    }
    else if (tile.fmt === "phase") { lo = -180; hi = 180; }
    else if (tile.fmt === "vswr") { lo = 1; hi = Math.min(Math.max(hi, 2), 20); }
    else { const pad = (hi - lo) * 0.1 || 1; lo -= pad; hi += pad; }
    const step = tile.fmt === "phase" ? 90 : niceStep(hi - lo, 6);
    const X = (i) => L + ((f[i] - f[0]) / (f[f.length - 1] - f[0] || 1)) * pw, Y = (v) => T + (1 - (clamp(v, lo, hi) - lo) / (hi - lo || 1)) * ph;
    // ızgara
    g.font = "11px Inter,sans-serif"; g.lineWidth = 1;
    g.textAlign = "right"; g.textBaseline = "middle";
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
      const y = Y(v); g.strokeStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke();
      g.fillStyle = "#64748b"; g.fillText(+v.toPrecision(5) + "", L - 6, y);
    }
    const fs = niceStep((f[f.length - 1] - f[0]) / unitDiv, 6) * unitDiv;
    g.textAlign = "center"; g.textBaseline = "top";
    for (let v = Math.ceil(f[0] / fs) * fs; v <= f[f.length - 1] + 1e-6; v += fs) {
      const x = L + ((v - f[0]) / (f[f.length - 1] - f[0] || 1)) * pw; g.strokeStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.moveTo(x, T); g.lineTo(x, T + ph); g.stroke();
      g.fillStyle = "#64748b"; g.fillText(+(v / unitDiv).toPrecision(4) + "", x, T + ph + 6);
    }
    g.fillStyle = "#94a3b8"; g.textAlign = "center"; g.fillText(`${t("freq")} (${unit})`, L + pw / 2, H - 14);
    if (tile.fmt === "db") { g.save(); g.translate(13, T + ph / 2); g.rotate(-Math.PI / 2); g.fillText("dB", 0, 0); g.restore(); }
    if (tile.fmt === "db") { const y0 = Y(-3.0103); if (lo < -3.0103 && hi > -3.0103) { g.save(); g.setLineDash([4, 4]); g.strokeStyle = "rgba(148,163,184,.35)"; g.beginPath(); g.moveTo(L, y0); g.lineTo(W - R, y0); g.stroke(); g.restore(); g.fillStyle = "#64748b"; g.textAlign = "left"; g.textBaseline = "bottom"; g.fillText("−3 dB", L + 4, y0 - 2); } }
    // izler
    g.save(); g.beginPath(); g.rect(L, T, pw, ph); g.clip();
    for (const s of series) {
      g.strokeStyle = TRACE_COLORS[s.p]; g.lineWidth = 2.2; g.lineJoin = "round"; g.beginPath();
      let pen = false;
      for (let i = 0; i < f.length; i++) { const v = s.y[i]; if (!isFinite(v)) { pen = false; continue; } if (!pen) { g.moveTo(X(i), Y(v)); pen = true; } else g.lineTo(X(i), Y(v)); }
      g.stroke();
    }
    g.restore();
    // imleç / işaretçi
    const mark = (idx, solid) => {
      if (idx == null) return;
      const x = X(idx); g.save(); g.strokeStyle = solid ? "rgba(255,255,255,.55)" : "rgba(255,255,255,.28)"; g.setLineDash(solid ? [] : [3, 3]); g.beginPath(); g.moveTo(x, T); g.lineTo(x, T + ph); g.stroke(); g.restore();
      for (const s of series) { const v = s.y[idx]; if (isFinite(v)) { g.fillStyle = TRACE_COLORS[s.p]; g.beginPath(); g.arc(x, Y(v), 3.6, 0, 7); g.fill(); } }
    };
    mark(tile.marker, true); mark(tile.hover, false);
    const fmtV = (v) => (tile.fmt === "db" ? fx(v, 2) + " dB" : tile.fmt === "phase" ? fx(v, 1) + "°" : tile.fmt === "vswr" ? (isFinite(v) ? fx(v, 2) : "∞") : fx(v, 3) + " ns");
    const line = (idx, lab) => idx == null ? "" : `<div>${lab} <b>${fmtFreq(f[idx])}</b> · ${series.map((s) => `<span style="color:${TRACE_COLORS[s.p]}">${s.p}</span> = <b>${isFinite(s.y[idx]) ? fmtV(s.y[idx]) : "—"}</b>`).join(" · ")}</div>`;
    ro.innerHTML = (tile.hover != null || tile.marker != null) ? line(tile.hover, "▸") + (tile.marker != null && tile.marker !== tile.hover ? line(tile.marker, "📍") : "") : `<span style="color:#64748b">${esc(t("hoverHint"))}</span>`;
    tile._pick = (px) => { if (px < L || px > L + pw) return null; const fq = f[0] + ((px - L) / pw) * (f[f.length - 1] - f[0]); let bi = 0, bd = Infinity; for (let i = 0; i < f.length; i++) { const d = Math.abs(f[i] - fq); if (d < bd) { bd = d; bi = i; } } return bi; };
  }

  function drawSmith(tile, g, W, H, ro) {
    const res = S.res, f = res.freqs;
    const cx = W / 2, cy = H / 2, Rr = Math.min(W, H) / 2 - 14;
    const P = (re, im) => [cx + re * Rr, cy - im * Rr];
    g.lineWidth = 1; g.strokeStyle = "rgba(255,255,255,.16)";
    g.beginPath(); g.arc(cx, cy, Rr, 0, Math.PI * 2); g.strokeStyle = "rgba(255,255,255,.4)"; g.lineWidth = 1.4; g.stroke(); g.lineWidth = 1;
    g.strokeStyle = "rgba(255,255,255,.14)";
    for (const r of [0.2, 0.5, 1, 2, 5]) { g.beginPath(); g.arc(cx + (r / (r + 1)) * Rr, cy, (1 / (r + 1)) * Rr, 0, Math.PI * 2); g.stroke(); }
    g.save(); g.beginPath(); g.arc(cx, cy, Rr, 0, Math.PI * 2); g.clip();
    for (const x of [0.2, 0.5, 1, 2, 5]) for (const sg of [1, -1]) { g.beginPath(); g.arc(cx + Rr, cy - (sg * Rr) / x, Rr / x, 0, Math.PI * 2); g.stroke(); }
    g.restore();
    g.beginPath(); g.moveTo(cx - Rr, cy); g.lineTo(cx + Rr, cy); g.stroke();
    g.fillStyle = "#64748b"; g.font = "10.5px Inter,sans-serif"; g.textAlign = "center"; g.textBaseline = "top";
    for (const r of [0.2, 0.5, 1, 2, 5]) { const x = cx + ((r - 1) / (r + 1)) * Rr; g.fillText(String(r), x, cy + 3); }
    const series = PARAMS.filter((p) => tile.traces[p]).map((p) => ({ p, k: paramIdx(p) })).filter((s) => s.k[0] < res.ports.length && s.k[1] < res.ports.length);
    const pts = {};
    g.save(); g.beginPath(); g.arc(cx, cy, Rr + 2, 0, Math.PI * 2); g.clip();
    for (const s of series) {
      g.strokeStyle = TRACE_COLORS[s.p]; g.lineWidth = 2.2; g.beginPath(); let pen = false; pts[s.p] = [];
      for (let i = 0; i < f.length; i++) {
        const c = res.S[i][s.k[0]][s.k[1]];
        if (!isFinite(c[0])) { pen = false; pts[s.p].push(null); continue; }
        const [x, y] = P(c[0], c[1]); pts[s.p].push([x, y]);
        if (!pen) { g.moveTo(x, y); pen = true; } else g.lineTo(x, y);
      }
      g.stroke();
      const a = pts[s.p][0], b = pts[s.p][f.length - 1];
      if (a) { g.fillStyle = TRACE_COLORS[s.p]; g.beginPath(); g.arc(a[0], a[1], 4, 0, 7); g.fill(); }
      if (b) { g.fillStyle = TRACE_COLORS[s.p]; g.fillRect(b[0] - 3.5, b[1] - 3.5, 7, 7); }
    }
    g.restore();
    const drawIdx = (idx, solid) => { if (idx == null) return; for (const s of series) { const q = pts[s.p] && pts[s.p][idx]; if (q) { g.strokeStyle = "#fff"; g.lineWidth = solid ? 2 : 1.4; g.fillStyle = TRACE_COLORS[s.p]; g.beginPath(); g.arc(q[0], q[1], 5, 0, 7); g.fill(); g.stroke(); } } };
    drawIdx(tile.marker, true); drawIdx(tile.hover, false);
    const info = (idx, lab) => {
      if (idx == null) return "";
      return `<div>${lab} <b>${fmtFreq(f[idx])}</b> · ` + series.map((s) => {
        const c = res.S[idx][s.k[0]][s.k[1]]; if (!isFinite(c[0])) return `${s.p} = —`;
        let txt = `<span style="color:${TRACE_COLORS[s.p]}">${s.p}</span> = <b>${fx(RF.sMag(c), 3)} ∠ ${fx(RF.sDeg(c), 1)}°</b>`;
        if (s.k[0] === s.k[1]) { // yansıma: empedans z = (1+Γ)/(1−Γ)·Z0
          const d = (1 - c[0]) * (1 - c[0]) + c[1] * c[1], zr = ((1 - c[0] * c[0] - c[1] * c[1]) / d) * res.z0[s.k[0]], zi = ((2 * c[1]) / d) * res.z0[s.k[0]];
          txt += ` → Z = <b>${fx(zr, 1)} ${zi < 0 ? "−" : "+"} j${fx(Math.abs(zi), 1)} Ω</b>`;
        }
        return txt;
      }).join(" · ") + "</div>";
    };
    ro.innerHTML = (tile.hover != null || tile.marker != null) ? info(tile.hover, "▸") + (tile.marker != null && tile.marker !== tile.hover ? info(tile.marker, "📍") : "") : `<span style="color:#64748b">${esc(t("hoverHint"))} · ● start ■ stop</span>`;
    tile._pick = (px, py) => {
      let bi = null, bd = 28 * 28;
      for (const s of series) (pts[s.p] || []).forEach((q, i) => { if (q) { const d = (q[0] - px) ** 2 + (q[1] - py) ** 2; if (d < bd) { bd = d; bi = i; } } });
      return bi;
    };
  }

  $("addPlot").onclick = () => {
    if (S.tiles.length >= 6) return;
    S.tiles.push({ id: tileSeq++, fmt: S.tiles.length % 2 ? "phase" : "vswr", traces: { S11: false, S21: true, S12: false, S22: false }, hover: null, marker: null });
    renderTiles();
  };

  // ================================================================== örnek devreler / sihirbaz
  function loadCircuit(c, sweep, presetId) {
    const before = snapshot();
    S.comps = JSON.parse(JSON.stringify(c.components)); S.wires = JSON.parse(JSON.stringify(c.wires)); S.sel = null;
    if (sweep) { S.sweep = Object.assign({}, sweep); writeSweep(); }
    S.presetId = presetId || "custom";
    $("presetSel").value = SY.PRESET_IDS.includes(S.presetId) ? S.presetId : "custom";
    pushUndo(before); afterEdit(true); fitView(); simulate();
  }
  function buildPresetSelect() {
    const sel = $("presetSel"), cur = S.presetId;
    sel.innerHTML = `<option value="custom">${esc(t("ex_custom"))}</option>` + SY.PRESET_IDS.map((id) => `<option value="${id}">${esc(t("pre_" + id))}</option>`).join("");
    sel.value = cur;
  }
  $("presetSel").onchange = (e) => {
    const id = e.target.value;
    if (id === "custom") return;
    const p = SY.preset(id);
    loadCircuit(p, p.sweep, id);
  };

  let wizSpec = null;
  function readWizard() {
    const fam = $("wFamily").value, resp = $("wResp").value;
    const n = clamp(parseInt($("wN").value, 10) || 3, 1, 9);
    const spec = { family: fam, response: resp, n, rippleDb: clamp(parseFloat($("wRipple").value) || 0.5, 0.01, 3), z0: Math.max(parseFloat($("wZ0").value) || 50, 0.1) };
    if (resp === "bp") { spec.f1 = (parseFloat($("wF1").value) || 0.9) * 1e9; spec.f2 = (parseFloat($("wF2").value) || 1.1) * 1e9; if (spec.f2 <= spec.f1) spec.f2 = spec.f1 * 1.2; }
    else spec.fc = Math.max(parseFloat($("wFc").value) || 1, 1e-3) * 1e9;
    return spec;
  }
  function updateWizard() {
    const spec = readWizard(); wizSpec = spec;
    $("wRippleF").hidden = spec.family !== "chebyshev";
    $("wFcF").hidden = spec.response === "bp"; $("wF1F").hidden = spec.response !== "bp"; $("wF2F").hidden = spec.response !== "bp";
    const lad = SY.ladder(spec), n = spec.n;
    let rows = "";
    lad.sections.forEach((sec, i) => {
      sec.parts.forEach((p, j) => {
        const unit = SY.pickUnit(p.type, p.value), val = p.value / RF.UNIT_MULTIPLIERS[unit];
        const role = (sec.kind === "series" ? "series" : "shunt") + (p.type === "inductor" ? "L" : "C");
        rows += `<tr><td>${p.type === "inductor" ? "L" : "C"}${i + 1}${sec.parts.length > 1 ? "ab"[j] : ""}</td><td>${j === 0 ? fx(lad.g[i], 4) : ""}</td><td><b>${fx(val, 4)} ${unit}</b></td><td>${esc(t(role))}</td></tr>`;
      });
    });
    rows += `<tr><td>${esc(t("load"))}</td><td>${fx(lad.g[n], 4)}</td><td><b>${fx(lad.loadZ0, 2)} Ω</b></td><td></td></tr>`;
    $("wizPreview").innerHTML = `<table><thead><tr><th>${esc(t("thElem"))}</th><th>${esc(t("thG"))}</th><th>${esc(t("thValue"))}</th><th>${esc(t("thType"))}</th></tr></thead><tbody>${rows}</tbody></table>`;
    let hint = spec.family === "chebyshev" ? t("hintCheb") : t("hintBut");
    if (spec.family === "chebyshev" && n % 2 === 0) hint += " " + t("hintEven", { rl: fx(lad.loadZ0, 2) });
    if (spec.response === "bp") { const f0 = Math.sqrt(spec.f1 * spec.f2); hint += " " + t("hintBp", { f0: fx(f0 / 1e9, 4), d: fx((spec.f2 - spec.f1) / f0, 4) }); }
    $("wizHint").textContent = hint;
  }
  function openWizard() { $("wizModal").hidden = false; updateWizard(); }
  function closeWizard() { $("wizModal").hidden = true; }
  $("wizardBtn").onclick = openWizard; $("wizClose").onclick = closeWizard; $("wizCancel").onclick = closeWizard;
  $("wizModal").addEventListener("pointerdown", (e) => { if (e.target === $("wizModal")) closeWizard(); });
  ["wFamily", "wResp", "wN", "wRipple", "wZ0", "wFc", "wF1", "wF2"].forEach((id) => { $(id).addEventListener("input", updateWizard); $(id).addEventListener("change", updateWizard); });
  $("wizGo").onclick = () => {
    const spec = readWizard();
    if (S.comps.length && !confirm(t("confirmReplace"))) return;
    const b = SY.buildLadderCircuit(spec);
    closeWizard();
    loadCircuit(b, SY.defaultSweep(spec), "custom");
  };

  // ================================================================== dosya işlemleri
  function download(name, text, mime) {
    const url = URL.createObjectURL(new Blob([text], { type: mime || "text/plain" }));
    const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  function exportSvg() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of S.comps) { x0 = Math.min(x0, c.x - 40); x1 = Math.max(x1, c.x + 60); y0 = Math.min(y0, c.y - 40); y1 = Math.max(y1, c.y + 50); }
    if (!isFinite(x0)) { x0 = y0 = 0; x1 = y1 = 100; }
    const css = ".body{fill:none;stroke:#e2e8f0;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.fillbody{fill:#8c8c96}.pin{fill:#ffc83c}.wire{fill:none;stroke:#34d17f;stroke-width:2}.junction{fill:#34d17f}.lbl{font:11px Consolas,Menlo,monospace;fill:#e2e8f0}.pnum{font:bold 10px Consolas,Menlo,monospace;fill:#e2e8f0}";
    const wires = S.wires.map(wireMarkup).join(""), comps = S.comps.map((c) => compMarkup(c, { noSel: true })).join("").replace(/ sel"/g, '"');
    const w = x1 - x0, h = y1 - y0;
    download("schematic.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" width="${w * 1.5}" height="${h * 1.5}"><style>${css}</style><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#0a0f1d"/>${wires.replace(/ sel"/g, '"')}${comps}</svg>`, "image/svg+xml");
  }
  function loadProject(o) {
    if (!o || !Array.isArray(o.components) || !Array.isArray(o.wires)) throw new Error("bad");
    const comps = o.components.map((c) => ({ id: String(c.id), type: c.type, x: +c.x || 0, y: +c.y || 0, rotation: ((+c.rotation || 0) % 360 + 360) % 360, ref: String(c.ref || ""), value: +c.value || 0, unit: c.unit || "", port_number: c.port_number == null ? null : +c.port_number, params: Object.assign(RF.defaultParams(c.type), c.params || {}) }));
    if (comps.some((c) => !RF.PIN_COUNT[c.type])) throw new Error("bad type");
    const wires = o.wires.map((w) => ({ id: String(w.id), item_a: w.item_a, pin_a: +w.pin_a, item_b: w.item_b, pin_b: +w.pin_b, orthogonal: true, branch: w.branch }));
    const sw = o.sweep ? { f_start: +o.sweep.f_start, f_stop: +o.sweep.f_stop, n_points: +o.sweep.n_points || 501, sweep_type: o.sweep.sweep_type === "log" ? "log" : "linear" } : null;
    loadCircuit({ components: comps, wires }, sw && sw.f_start > 0 ? sw : null, "custom");
  }
  $("fileBtn").onclick = (e) => { e.stopPropagation(); $("filePop").hidden = !$("filePop").hidden; };
  document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#fileMenu")) $("filePop").hidden = true; });
  $("filePop").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    $("filePop").hidden = true;
    const act = b.dataset.act;
    if (act === "save") download("rf-filter-project.json", JSON.stringify({ version: 1, components: S.comps, wires: S.wires, sweep: S.sweep }, null, 2), "application/json");
    else if (act === "open") $("fileIn").click();
    else if (act === "s2p") { if (S.res) download(`filter.s${S.res.ports.length}p`, RF.toTouchstone(S.res)); }
    else if (act === "svg") exportSvg();
    else if (act === "reset") { const p = SY.preset("butter3_lpf"); loadCircuit(p, p.sweep, "butter3_lpf"); }
  });
  $("fileIn").addEventListener("change", (e) => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { loadProject(JSON.parse(r.result)); } catch (err) { alert(t("badFile")); } };
    r.readAsText(f); e.target.value = "";
  });

  // ================================================================== kalıcılık
  let persistT = null;
  function persist() {
    clearTimeout(persistT);
    persistT = setTimeout(() => {
      try { localStorage.setItem(STORE, JSON.stringify({ comps: S.comps, wires: S.wires, sweep: S.sweep, presetId: S.presetId })); } catch (e) {}
    }, 400);
  }
  function restoreSaved() {
    try {
      const raw = localStorage.getItem(STORE); if (!raw) return false;
      const o = JSON.parse(raw);
      if (!o.comps || !o.comps.length || !o.sweep) return false;
      S.comps = o.comps; S.wires = o.wires || []; S.sweep = o.sweep; S.presetId = o.presetId || "custom";
      return true;
    } catch (e) { return false; }
  }

  // ================================================================== dil
  function applyLang() {
    document.documentElement.lang = LANG;
    document.title = LANG === "tr" ? "RF Filtre Tasarımcısı — tarayıcıda" : "RF Filter Designer — in the browser";
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = t(el.dataset.i18nTitle); });
    [...$("langSeg").children].forEach((b) => b.classList.toggle("on", b.dataset.lang === LANG));
    buildPreset();
    buildPalette(); renderInspector(); renderTiles(); showResults(); renderSchematic();
    if (!$("wizModal").hidden) updateWizard();
  }
  function buildPreset() { buildPresetSelect(); }
  function setLang(l, persistLang) {
    if (l !== "en" && l !== "tr") return;
    LANG = l; if (persistLang) { try { localStorage.setItem(LANG_STORE, l); } catch (e) {} }
    applyLang();
  }
  if (window.parent === window) {
    $("langSeg").hidden = false;
    $("langSeg").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setLang(b.dataset.lang, true); });
  }
  window.addEventListener("message", (e) => {
    if (e.origin !== window.location.origin) return;
    if (e.data && e.data.type === "set-lang") setLang(e.data.lang, false);
  });

  // ================================================================== iframe yüksekliği
  let lastH = 0;
  function reportHeight() {
    if (window.parent === window) return;
    const h = Math.ceil(document.body.getBoundingClientRect().height) + 4;
    if (h === lastH) return; lastH = h;
    window.parent.postMessage({ type: "iframe-height", height: h }, "*");
  }
  if (window.ResizeObserver) new ResizeObserver(reportHeight).observe(document.body);
  window.addEventListener("load", reportHeight);

  // sweep alanları
  ["fStart", "fStop", "nPts", "sweepType"].forEach((id) => $(id).addEventListener("change", scheduleSim));
  ["fStart", "fStop", "nPts"].forEach((id) => $(id).addEventListener("input", scheduleSim));
  $("runBtn").onclick = simulate;
  new ResizeObserver(() => { if (!S.fitted) fitView(); drawAllTiles(); }).observe($("canvasWrap"));
  window.addEventListener("resize", () => drawAllTiles());

  // ================================================================== başlat
  if (!restoreSaved()) {
    const p = SY.preset("butter3_lpf");
    S.comps = p.components; S.wires = p.wires; S.sweep = p.sweep; S.presetId = "butter3_lpf";
  }
  writeSweep();
  applyLang();
  fitView();
  simulate();

  // test/hata ayıklama için küçük bir kanca
  window.__rfd = { S, simulate, addComp, loadCircuit, fitView };
})();
