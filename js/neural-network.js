// =======================================
// NEURAL TISSUE BACKGROUND
// Neurons, curved axons and travelling action potentials.
// Activity rises around the pointer.
// =======================================

(function () {
"use strict";

const canvas = document.getElementById("network");
if (!canvas) return;
const ctx = canvas.getContext("2d");

const CELL = 54;            // average distance between neurons (smaller = denser)
const LINKS = 3;            // axons grown from each neuron
const REACH = 220;          // pointer influence radius
const MAX_PULSES = 260;
const GROW = 0.022;         // how fast a new connection extends (per frame)
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let width = 0, height = 0;
let neurons = [], axons = [], pulses = [];

const mouse = { x: -9999, y: -9999 };

window.addEventListener("pointermove", e => { mouse.x = e.clientX; mouse.y = e.clientY; });
window.addEventListener("pointerdown", e => { mouse.x = e.clientX; mouse.y = e.clientY; });
document.documentElement.addEventListener("mouseleave", () => { mouse.x = mouse.y = -9999; });
window.addEventListener("pointerup", e => { if (e.pointerType === "touch") mouse.x = mouse.y = -9999; });

/* pre-rendered glow dots (much cheaper than shadowBlur) */
function sprite(inner, mid) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.18, mid);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return c;
}
const GLOW_BLUE = sprite("rgba(191,219,254,1)", "rgba(59,130,246,.55)");
const GLOW_CYAN = sprite("rgba(255,255,255,1)", "rgba(34,211,238,.7)");
const GLOW_VIOLET = sprite("rgba(237,233,254,1)", "rgba(139,92,246,.6)");

function dot(img, x, y, size, alpha) {
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
    ctx.globalAlpha = 1;
}

/* ---------- build the tissue ---------- */
function build() {
    neurons = []; axons = []; pulses = [];

    // jittered grid: compact and even, without looking like a lattice
    for (let y = -CELL / 2; y < height + CELL; y += CELL) {
        for (let x = -CELL / 2; x < width + CELL; x += CELL) {
            const bx = x + (Math.random() - 0.5) * CELL * 0.95;
            const by = y + (Math.random() - 0.5) * CELL * 0.95;
            const hub = Math.random() < 0.05;
            const dendrites = [];
            for (let d = hub ? 6 : 3; d > 0; d--) {
                const a = Math.random() * Math.PI * 2;
                const len = 7 + Math.random() * (hub ? 18 : 11);
                const bend = (Math.random() - 0.5) * 1.3;
                dendrites.push({
                    mx: Math.cos(a) * len * 0.55, my: Math.sin(a) * len * 0.55,
                    ex: Math.cos(a + bend) * len, ey: Math.sin(a + bend) * len
                });
            }
            neurons.push({
                bx, by, x: bx, y: by, hub, dendrites,
                r: hub ? 2.6 : 1 + Math.random() * 1.1,
                phase: Math.random() * Math.PI * 2,
                speed: 0.25 + Math.random() * 0.35,
                violet: Math.random() < 0.22,
                charge: 0, rest: 0, near: 0, links: []
            });
        }
    }

    neurons.forEach(n => {
        // neurons this one is able to reach, nearest first
        n.around = neurons
            .map(m => ({ m, d: (m.bx - n.bx) ** 2 + (m.by - n.by) ** 2 }))
            .filter(o => o.m !== n && o.d < (CELL * 2.3) ** 2)
            .sort((p, q) => p.d - q.d)
            .map(o => o.m);
    });
    neurons.forEach(n => {
        n.around.slice(0, n.hub ? LINKS + 3 : LINKS).forEach(m => connect(n, m, 1));
    });
}

const linked = (n, m) => n.links.some(ax => ax.a === m || ax.b === m);

// growth: 1 = mature synapse, below 1 = still extending or retracting
function connect(n, m, growth) {
    if (linked(n, m)) return;
    const ax = {
        a: n, b: m, growth, dir: growth < 1 ? 1 : 0,
        bend: (Math.random() - 0.5) * 0.55,   // curvature of the fibre
        cx: 0, cy: 0
    };
    axons.push(ax);
    n.links.push(ax);
    m.links.push(ax);
}

/* ---------- plasticity: drop one connection, grow another ---------- */
function rewire(n) {
    const mature = n.links.filter(ax => ax.dir === 0);
    if (mature.length >= 2) {
        const old = mature[(Math.random() * mature.length) | 0];
        old.dir = -1;
    }
    const free = n.around.filter(m => !linked(n, m));
    if (free.length) connect(n, free[(Math.random() * free.length) | 0], 0);
}

function plasticity() {
    if (calm) return;
    // slow remodelling everywhere
    for (let k = neurons.length * 0.0005; k > 0; k--) {
        if (Math.random() < k) rewire(neurons[(Math.random() * neurons.length) | 0]);
    }
    // much faster around the pointer
    if (mouse.x > -999) {
        for (const n of neurons) {
            if (n.near > 0.25 && Math.random() < n.near * 0.016) rewire(n);
        }
    }
    for (let i = axons.length - 1; i >= 0; i--) {
        const ax = axons[i];
        if (ax.dir === 0) continue;
        ax.growth += ax.dir * GROW;
        if (ax.growth >= 1) {
            // synapse formed: flash at the target
            ax.growth = 1;
            ax.dir = 0;
            ax.b.charge = Math.max(ax.b.charge, 0.85);
        } else if (ax.growth <= 0) {
            axons.splice(i, 1);
            ax.a.links.splice(ax.a.links.indexOf(ax), 1);
            ax.b.links.splice(ax.b.links.indexOf(ax), 1);
        }
    }
}

function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    // mobile browsers resize while scrolling; do not regrow the tissue for that
    const rebuild = w !== width || Math.abs(h - height) > 140;
    width = w;
    height = rebuild ? h : height;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (rebuild) build();
}

/* ---------- signals ---------- */
function fire(n, from, hops) {
    if (n.rest > 0) return;
    n.charge = 1;
    n.rest = 26;
    if (hops <= 0) return;
    for (const ax of n.links) {
        if (ax === from || ax.dir !== 0 || pulses.length >= MAX_PULSES) continue;
        const chance = n.near > 0.15 ? 0.62 : 0.3;
        if (Math.random() > chance) continue;
        pulses.push({
            ax, forward: ax.a === n, t: 0, hops: hops - 1,
            v: (2.2 + Math.random() * 2.2 + n.near * 2) / (Math.hypot(ax.b.x - ax.a.x, ax.b.y - ax.a.y) || 1)
        });
    }
}

function spontaneous() {
    // background activity everywhere
    if (Math.random() < (calm ? 0.04 : 0.22)) {
        fire(neurons[(Math.random() * neurons.length) | 0], null, 3);
    }
    // extra firing around the pointer
    if (mouse.x > -999) {
        for (const n of neurons) {
            if (n.near > 0.2 && Math.random() < n.near * n.near * (calm ? 0.004 : 0.03)) {
                fire(n, null, 4);
            }
        }
    }
}

function pointOn(ax, t) {
    const u = 1 - t;
    return [
        u * u * ax.a.x + 2 * u * t * ax.cx + t * t * ax.b.x,
        u * u * ax.a.y + 2 * u * t * ax.cy + t * t * ax.b.y
    ];
}

/* ---------- draw ---------- */
const proximity = (x, y) => {
    const d = Math.hypot(x - mouse.x, y - mouse.y);
    return d < REACH ? 1 - d / REACH : 0;
};

function frame(time) {
    const s = time / 1000;
    ctx.clearRect(0, 0, width, height);

    for (const n of neurons) {
        if (!calm) {
            n.x = n.bx + Math.sin(s * n.speed + n.phase) * 4.5;
            n.y = n.by + Math.cos(s * n.speed * 0.8 + n.phase * 1.7) * 4.5;
        }
        n.near = proximity(n.x, n.y);
        n.charge *= 0.93;
        if (n.rest > 0) n.rest--;
    }

    // axons, batched by brightness so the whole web costs only a few strokes
    plasticity();
    const BUCKETS = 5;
    const changing = [new Path2D(), new Path2D()];   // [growing, retracting]
    const tips = [];
    const paths = [];
    for (let i = 0; i < BUCKETS; i++) paths.push(new Path2D());
    for (const ax of axons) {
        const dx = ax.b.x - ax.a.x, dy = ax.b.y - ax.a.y;
        ax.cx = (ax.a.x + ax.b.x) / 2 - dy * ax.bend;
        ax.cy = (ax.a.y + ax.b.y) / 2 + dx * ax.bend;
        const level = Math.min(1, proximity(ax.cx, ax.cy) + Math.max(ax.a.charge, ax.b.charge) * 0.45);
        if (ax.dir === 0) {
            const p = paths[Math.min(BUCKETS - 1, (level * BUCKETS) | 0)];
            p.moveTo(ax.a.x, ax.a.y);
            p.quadraticCurveTo(ax.cx, ax.cy, ax.b.x, ax.b.y);
        } else {
            // only the first "growth" part of the curve exists
            const g = ax.growth;
            const [ex, ey] = pointOn(ax, g);
            const p = changing[ax.dir > 0 ? 0 : 1];
            p.moveTo(ax.a.x, ax.a.y);
            p.quadraticCurveTo(ax.a.x + (ax.cx - ax.a.x) * g, ax.a.y + (ax.cy - ax.a.y) * g, ex, ey);
            if (ax.dir > 0) tips.push(ex, ey);
        }
    }
    paths.forEach((p, i) => {
        const k = i / (BUCKETS - 1);
        ctx.strokeStyle = `rgba(${Math.round(79 + 24 * k)},${Math.round(130 + 100 * k)},246,${0.13 + 0.55 * k})`;
        ctx.lineWidth = 0.7 + 0.8 * k;
        ctx.stroke(p);
    });

    ctx.lineWidth = 1.1;
    ctx.strokeStyle = "rgba(103,232,249,.5)";
    ctx.stroke(changing[0]);
    ctx.strokeStyle = "rgba(139,92,246,.38)";
    ctx.stroke(changing[1]);

    // dendrites
    const faint = new Path2D(), lit = new Path2D();
    for (const n of neurons) {
        const p = n.near > 0.25 || n.charge > 0.3 ? lit : faint;
        for (const d of n.dendrites) {
            p.moveTo(n.x, n.y);
            p.quadraticCurveTo(n.x + d.mx, n.y + d.my, n.x + d.ex, n.y + d.ey);
        }
    }
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = "rgba(99,102,241,.22)";
    ctx.stroke(faint);
    ctx.strokeStyle = "rgba(103,232,249,.55)";
    ctx.stroke(lit);

    ctx.globalCompositeOperation = "lighter";

    // cell bodies
    for (const n of neurons) {
        const e = Math.min(1, n.near * 0.85 + n.charge);
        dot(n.violet ? GLOW_VIOLET : GLOW_BLUE, n.x, n.y, n.r * 7 + e * 22, 0.42 + e * 0.58);
        if (n.charge > 0.35) dot(GLOW_CYAN, n.x, n.y, 10 + n.charge * 20, n.charge * 0.8);

        if (n.hub) {
            // small instrument-like ring: the "technological" layer
            const rot = s * (n.violet ? -0.6 : 0.6) + n.phase;
            ctx.strokeStyle = `rgba(103,232,249,${0.22 + e * 0.6})`;
            ctx.lineWidth = 1;
            for (let k = 0; k < 3; k++) {
                ctx.beginPath();
                ctx.arc(n.x, n.y, 9 + e * 3, rot + k * 2.094, rot + k * 2.094 + 1.15);
                ctx.stroke();
            }
        }
    }

    // growth cones at the tip of new connections
    for (let i = 0; i < tips.length; i += 2) dot(GLOW_CYAN, tips[i], tips[i + 1], 9, 0.85);

    // action potentials travelling along the fibres
    spontaneous();
    for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        if (p.ax.dir !== 0) { pulses.splice(i, 1); continue; }   // fibre is being removed
        p.t += p.v;
        const t = Math.min(1, p.t);
        for (let k = 3; k >= 0; k--) {
            const back = Math.max(0, t - k * 0.07);
            const [x, y] = pointOn(p.ax, p.forward ? back : 1 - back);
            dot(GLOW_CYAN, x, y, 13 - k * 2.4, 0.95 - k * 0.22);
        }
        if (p.t >= 1) {
            pulses.splice(i, 1);
            fire(p.forward ? p.ax.b : p.ax.a, p.ax, p.hops);
        }
    }

    ctx.globalCompositeOperation = "source-over";
    requestAnimationFrame(frame);
}

window.addEventListener("resize", resize);
resize();
requestAnimationFrame(frame);

})();
