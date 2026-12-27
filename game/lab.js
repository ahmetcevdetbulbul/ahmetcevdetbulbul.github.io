// Our house: a living room in front, the engineering lab behind it. You can walk in; it cannot be damaged.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const HOME = { x0: 14, x1: 34, z0: 16.5, z1: 31.5, wall: 22.5, height: 4.2 };

function canvasTexture(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

const SCREENS = [
    ["LUNAR LANDER · RL", g => {
        g.strokeStyle = "#5ad7ff"; g.beginPath(); g.moveTo(0, 220);
        for (let x = 0; x <= 384; x += 32) g.lineTo(x, 200 + Math.sin(x * 0.07) * 18);
        g.stroke(); g.strokeRect(170, 90, 44, 30); g.beginPath(); g.moveTo(175, 120); g.lineTo(160, 145); g.moveTo(209, 120); g.lineTo(224, 145); g.stroke();
        g.fillStyle = "#ffb02e"; g.beginPath(); g.moveTo(182, 122); g.lineTo(192, 162); g.lineTo(202, 122); g.fill();
    }],
    ["TOKENIZER · EMBEDDING", g => {
        ["mühen", "dis", "lik", " atöl", "ye", "si"].forEach((t, i) => {
            g.fillStyle = ["#1f6f8b", "#8b5a1f", "#4a7d3a"][i % 3]; g.fillRect(16 + (i % 3) * 120, 66 + Math.floor(i / 3) * 44, 110, 34);
            g.fillStyle = "#fff"; g.fillText(t, 26 + (i % 3) * 120, 89 + Math.floor(i / 3) * 44);
        });
        g.fillStyle = "#7dffcb";
        for (let i = 0; i < 40; i++) g.fillRect(20 + Math.random() * 340, 165 + Math.random() * 70, 5, 5);
    }],
    ["ZIRH · PROTOTİP 01", g => {
        g.strokeStyle = "#7dffcb"; g.lineWidth = 2;
        g.strokeRect(170, 50, 44, 40); g.strokeRect(150, 96, 84, 72); g.strokeRect(120, 100, 24, 90); g.strokeRect(240, 100, 24, 90);
        g.strokeRect(156, 174, 30, 68); g.strokeRect(198, 174, 30, 68); g.strokeRect(182, 116, 20, 20);
        g.fillStyle = "#7dffcb"; g.fillText("itki 92%", 16, 90); g.fillText("hücre 4.1 kV", 272, 130); g.fillText("ağırlık 86 kg", 16, 200);
    }],
    ["FİLTRE UYGULAMASI", g => {
        for (let i = 0; i < 6; i++) {
            g.fillStyle = `hsl(${i * 60},70%,55%)`; g.fillRect(16 + (i % 3) * 120, 56 + Math.floor(i / 3) * 92, 110, 82);
            g.fillStyle = "#0b1a26"; g.beginPath(); g.arc(71 + (i % 3) * 120, 97 + Math.floor(i / 3) * 92, 24, 0, 7); g.fill();
        }
    }]
];

export function buildHome(scene) {
    const group = new THREE.Group(), roof = new THREE.Group();
    scene.add(group, roof);
    const boxes = [], materials = new Map(), blinkers = [], spinners = [];
    const mat = (color, extra) => {
        const key = color + JSON.stringify(extra || "");
        if (!materials.has(key)) materials.set(key, new THREE.MeshLambertMaterial({ color, ...extra }));
        return materials.get(key);
    };
    function add(geometry, material, x, y, z, parent = group) {
        const m = new THREE.Mesh(geometry, material);
        m.position.set(x, y, z);
        m.castShadow = m.receiveShadow = true;
        parent.add(m);
        return m;
    }
    // a box standing on y; `solid` also makes it something you bump into or stand on
    function box(color, x, y, z, w, h, d, solid = false, parent = group) {
        const m = add(new THREE.BoxGeometry(w, h, d), typeof color === "number" ? mat(color) : color, x, y + h / 2, z, parent);
        if (solid) boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h: y + h, y0: y > 1 ? y : 0, home: true });
        return m;
    }
    const cyl = (color, x, y, z, r, h, parent = group, r2 = r) => add(new THREE.CylinderGeometry(r2, r, h, 14), typeof color === "number" ? mat(color) : color, x, y + h / 2, z, parent);
    const glow = color => new THREE.MeshBasicMaterial({ color });

    const { x0, x1, z0, z1, wall, height: H } = HOME;
    const cx = (x0 + x1) / 2, T = 0.25, brick = 0xdad3c4, trim = 0x2f3b45;

    /* ---------- shell ---------- */
    box(0x8a6a48, cx, -0.09, (z0 + wall) / 2, x1 - x0, 0.12, wall - z0);       // wooden floor
    box(0x6d737b, cx, -0.09, (wall + z1) / 2, x1 - x0, 0.12, z1 - wall);       // concrete floor
    for (let x = x0 + 0.5; x < x1; x += 0.5) box(0x775a3d, x, 0.031, (z0 + wall) / 2, 0.02, 0.002, wall - z0 - 0.3);
    // walls with their openings: [from, to, bottom] per wall
    function run(axis, fixed, from, to, openings, color = brick) {
        const piece = (a, b, y, h) => {
            if (b - a < 0.02) return;
            if (axis === "x") box(color, (a + b) / 2, y, fixed, b - a, h, T, true);
            else box(color, fixed, y, (a + b) / 2, T, h, b - a, true);
        };
        let at = from;
        for (const [a, b, low, high] of openings) {
            piece(at, a, 0, H);
            piece(a, b, high, H - high);                                        // lintel
            if (low > 0) {                                                      // a window
                piece(a, b, 0, low);
                const glass = new THREE.MeshLambertMaterial({ color: 0x9fd0e8, transparent: true, opacity: 0.35 });
                if (axis === "x") { box(glass, (a + b) / 2, low, fixed, b - a, high - low, 0.05, true); box(trim, (a + b) / 2, low, fixed, 0.08, high - low, 0.1); }
                else { box(glass, fixed, low, (a + b) / 2, 0.05, high - low, b - a, true); box(trim, fixed, low, (a + b) / 2, 0.1, high - low, 0.08); }
            }
            at = b;
        }
        piece(at, to, 0, H);
    }
    run("x", z0, x0, x1, [[16, 19.5, 0.9, 2.8], [22.6, 25.4, 0, 3], [28.5, 32, 0.9, 2.8]]);
    run("x", z1, x0, x1, [[16, 19, 2.6, 3.6], [29, 32, 2.6, 3.6]]);
    run("z", x0, z0, z1, [[18, 21, 0.9, 2.8], [25, 29, 2.2, 3.4]]);
    run("z", x1, z0, z1, [[18, 21, 0.9, 2.8], [24, 30, 0, 3.6]]);              // the big lab door
    run("x", wall, x0 + T, x1 - T, [[22, 26, 0, 3.2]], 0xbfc4c9);
    box(trim, x1 + 0.3, 3.6, 27, 0.5, 0.45, 6.2);                               // rolled-up shutter
    for (const x of [22.5, 25.5]) box(trim, x, 0, z0 - 0.02, 0.18, 3.05, 0.34);
    box(0x9b9488, cx, -0.06, z0 - 0.9, 4.2, 0.1, 1.6);

    // roof: hidden while you are inside
    box(0x3d4650, cx, H, (z0 + z1) / 2, x1 - x0 + 0.5, 0.3, z1 - z0 + 0.5, false, roof);
    boxes.push({ x0: x0 - 0.25, x1: x1 + 0.25, z0: z0 - 0.25, z1: z1 + 0.25, h: H + 0.3, y0: H, home: true, roof: true });
    for (const [x, z, w, d] of [[cx, z0, x1 - x0 + 0.5, 0.2], [cx, z1, x1 - x0 + 0.5, 0.2], [x0, (z0 + z1) / 2, 0.2, z1 - z0], [x1, (z0 + z1) / 2, 0.2, z1 - z0]])
        box(0x2f3b45, x, H + 0.3, z, w, 0.35, d, false, roof);
    for (let i = 0; i < 8; i++) {                                               // solar panels
        const p = box(0x1d3557, 17 + (i % 4) * 3, H + 0.45, 19 + Math.floor(i / 4) * 2.4, 2.6, 0.08, 1.8, false, roof);
        p.rotation.x = -0.25;
    }
    cyl(0xb9bec6, 31, H + 0.3, 29, 0.05, 2.6, roof);
    spinners.push({ o: add(new THREE.SphereGeometry(0.7, 14, 8, 0, Math.PI * 2, 0, 1.1), mat(0xe8e8e8, { side: THREE.DoubleSide }), 31, H + 3, 29, roof), speed: 0.4 });

    // name board over the door
    const sign = canvasTexture(512, 96, g => {
        g.fillStyle = "#14232f"; g.fillRect(0, 0, 512, 96);
        g.fillStyle = "#7dffcb"; g.font = "700 40px system-ui"; g.textAlign = "center"; g.fillText("BÜLBÜL MÜHENDİSLİK", 256, 62);
    });
    const board = add(new THREE.PlaneGeometry(5.2, 0.95), new THREE.MeshBasicMaterial({ map: sign }), cx, 3.6, z0 - 0.15);
    board.rotation.y = Math.PI;

    /* ---------- living room ---------- */
    box(0x7a2e3a, 18.5, 0.035, 19.5, 4.2, 0.012, 3.2);                          // rug
    box(0x2f5d62, 17.2, 0, 19.5, 1.1, 0.5, 3, true); box(0x26494d, 16.8, 0.5, 19.5, 0.3, 0.6, 3);
    for (const z of [18.1, 20.9]) box(0x26494d, 17.2, 0.5, z, 1.1, 0.25, 0.25);
    for (const z of [18.8, 20.2]) box(0xe0a526, 17, 0.5, z, 0.25, 0.45, 0.6);
    box(0x5a3b28, 19, 0.35, 19.5, 0.9, 0.08, 1.6, false); for (const z of [18.9, 20.1]) box(0x3d2a1c, 19, 0, z, 0.1, 0.35, 0.1);
    cyl(0xf1efe8, 19, 0.43, 19.2, 0.07, 0.12);
    box(0x3a2c22, 21.4, 0, 19.5, 0.5, 0.55, 2.4, true); box(0x0c0f14, 21.4, 0.62, 19.5, 0.09, 1.1, 1.9);
    box(glow(0x2a6f97), 21.34, 0.68, 19.5, 0.02, 0.98, 1.78);
    box(0xf1efe8, 31.8, 0, 18.4, 2.4, 0.55, 2.2, true); box(0x3b6ea5, 31.5, 0.55, 18.4, 1.7, 0.1, 2.15); box(0xffffff, 32.7, 0.55, 18.4, 0.5, 0.16, 1.6); box(0x5a3b28, 33.1, 0, 18.4, 0.15, 1.3, 2.3);
    box(0xe8e4da, 28, 0, 21.9, 3.6, 0.9, 0.75, true); box(0x2b2f36, 28, 0.9, 21.9, 3.7, 0.06, 0.8);   // kitchen
    box(0xb9bec6, 30.3, 0, 21.9, 0.9, 2.1, 0.75, true); box(0x333740, 27.2, 0.97, 21.9, 0.7, 0.03, 0.55);
    for (let i = 0; i < 3; i++) box(0x8a5a34, 28.5 + i * 0.8, 1.9, 22.2, 0.7, 0.7, 0.3);
    box(0x5a3b28, 14.5, 0, 17.6, 0.45, 2.2, 1.6, true);                          // bookshelf
    for (let s = 0; s < 4; s++) for (let i = 0; i < 9; i++)
        box([0xc0392b, 0x2766b0, 0xe0a526, 0x2f8f6b, 0xf1efe8][(i + s * 2) % 5], 14.76, 0.18 + s * 0.52, 17 + i * 0.15, 0.08, 0.3 + (i * 7 + s) % 3 * 0.04, 0.12);
    for (const [x, z] of [[21.3, 17.2], [26.6, 17.2], [14.8, 21.8]]) {           // plants
        cyl(0xb4572f, x, 0, z, 0.22, 0.45, group, 0.3);
        for (let i = 0; i < 5; i++) add(new THREE.IcosahedronGeometry(0.25, 0), mat(0x3f7d3a), x + Math.cos(i * 1.3) * 0.18, 0.65 + i * 0.09, z + Math.sin(i * 1.3) * 0.18);
    }

    /* ---------- the lab ---------- */
    // suit stand: a ringed platform with a gantry
    const stand = new THREE.Vector3(24, 0.14, 28.2);
    cyl(0x2b2f36, stand.x, 0, stand.z, 1.25, 0.14);
    const halo = add(new THREE.TorusGeometry(1.05, 0.04, 8, 40), glow(0x7dffcb), stand.x, 0.16, stand.z);
    halo.rotation.x = Math.PI / 2;
    const halo2 = add(new THREE.TorusGeometry(0.85, 0.02, 8, 40), glow(0x7dffcb), stand.x, 2.7, stand.z);
    halo2.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) {
        box(0x3d4650, stand.x + s * 1.15, 0, stand.z + 0.75, 0.16, 2.9, 0.16, true);
        box(0x3d4650, stand.x + s * 0.55, 2.75, stand.z + 0.75, 1.3, 0.12, 0.12);
        box(0xe0a526, stand.x + s * 1.15, 1.5, stand.z + 0.64, 0.2, 0.3, 0.06);
    }

    // screens on the back wall, showing what we are working on
    SCREENS.forEach(([title, draw], i) => {
        const texture = canvasTexture(384, 256, g => {
            g.fillStyle = "#0b1a26"; g.fillRect(0, 0, 384, 256);
            g.strokeStyle = "rgba(125,255,203,.14)";
            for (let x = 0; x < 384; x += 24) g.strokeRect(x, -1, 24, 260);
            g.fillStyle = "#e8fff6"; g.font = "700 22px system-ui"; g.fillText(title, 14, 30);
            g.font = "600 17px ui-monospace,monospace"; draw(g);
        });
        const x = [17.2, 20.5, 27.5, 30.8][i];
        box(0x14181f, x, 1.55, z1 - 0.2, 2.6, 1.8, 0.08);
        const screen = add(new THREE.PlaneGeometry(2.45, 1.64), new THREE.MeshBasicMaterial({ map: texture }), x, 2.45, z1 - 0.25);
        screen.rotation.y = Math.PI;
    });
    // workbenches with tools
    for (const x of [18.8, 29.2]) {
        box(0x8a5a34, x, 0.9, 30.6, 5.2, 0.1, 1.1, false);
        boxes.push({ x0: x - 2.6, x1: x + 2.6, z0: 30.05, z1: 31.15, h: 1, y0: 0, home: true });
        for (const dx of [-2.45, 0, 2.45]) box(0x3d4650, x + dx, 0, 30.6, 0.12, 0.9, 1);
        box(0xc0392b, x - 1.9, 1, 30.7, 0.7, 0.35, 0.4); box(0x2b2f36, x - 1.9, 1.35, 30.7, 0.4, 0.06, 0.08);
        for (let i = 0; i < 7; i++) box([0xb9bec6, 0xe0a526, 0x2766b0][i % 3], x - 0.9 + i * 0.28, 1, 30.35, 0.07, 0.04, 0.42 - (i % 3) * 0.08);
        box(0x14181f, x + 1.2, 1, 30.8, 0.9, 0.04, 0.55); box(glow(0x7dffcb), x + 1.2, 1.045, 30.8, 0.75, 0.005, 0.42);
        cyl(0x2b2f36, x + 2.2, 1, 30.5, 0.14, 0.05); cyl(0xb9bec6, x + 2.2, 1.05, 30.5, 0.025, 0.55);
        add(new THREE.ConeGeometry(0.17, 0.2, 14), mat(0xe0a526), x + 2.05, 1.62, 30.45).rotation.z = -0.5;
    }
    // a drone we are building, hovering over the left bench
    const drone = new THREE.Group();
    drone.position.set(18.2, 1.55, 30.4);
    group.add(drone);
    box(0x2b2f36, 0, 0, 0, 0.34, 0.12, 0.34, false, drone);
    const props = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        box(0x8d939b, sx * 0.2, 0.06, sz * 0.2, 0.3, 0.04, 0.05, false, drone).rotation.y = -sx * sz * Math.PI / 4;
        props.push(box(0x7dffcb, sx * 0.32, 0.13, sz * 0.32, 0.34, 0.008, 0.035, false, drone));
    }
    // robot arm with two joints and a welder
    const arm = new THREE.Group();
    arm.position.set(26.6, 0, 28.6);
    group.add(arm);
    cyl(0x2b2f36, 0, 0, 0, 0.45, 0.5, arm, 0.35);
    boxes.push({ x0: 26.15, x1: 27.05, z0: 28.15, z1: 29.05, h: 1, y0: 0, home: true });
    const shoulder = new THREE.Group(); shoulder.position.y = 0.55; arm.add(shoulder);
    box(0xe0a526, 0, 0, 0, 0.22, 1.2, 0.22, false, shoulder);
    const elbow = new THREE.Group(); elbow.position.y = 1.2; shoulder.add(elbow);
    add(new THREE.SphereGeometry(0.17, 12, 8), mat(0x2b2f36), 0, 0, 0, elbow);
    box(0xe0a526, 0, 0, 0, 0.16, 0.95, 0.16, false, elbow);
    cyl(0x8d939b, 0, 0.95, 0, 0.07, 0.25, elbow, 0.02);
    const spark = add(new THREE.SphereGeometry(0.05, 8, 6), glow(0xfff2a8), 0, 1.24, 0, elbow);
    // thruster on its test rig
    box(0x3d4650, 16.2, 0, 26, 1.6, 0.8, 1, true);
    const nozzle = cyl(0x8d939b, 16.2, 0.95, 26, 0.34, 0.9, group, 0.2); nozzle.rotation.z = Math.PI / 2;
    cyl(0xb4572f, 16.2, 0.8, 26, 0.06, 0.25);
    const test = add(new THREE.ConeGeometry(0.2, 0.9, 12), new THREE.MeshBasicMaterial({ color: 0x66d9ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), 15.2, 1.25, 26);
    test.rotation.z = Math.PI / 2;
    // server racks
    for (let r = 0; r < 3; r++) {
        const z = 23.4 + r * 0.95;
        box(0x14181f, 32.9, 0, z - 0.05, 0.9, 2.3, 0.85, false);
        for (let i = 0; i < 18; i++) blinkers.push(box(glow(0x7dffcb), 32.43, 0.3 + Math.floor(i / 3) * 0.3, z - 0.25 + (i % 3) * 0.18, 0.02, 0.04, 0.06));
    }
    boxes.push({ x0: 32.4, x1: 33.4, z0: 22.9, z1: 25.7, h: 2.3, y0: 0, home: true });
    // whiteboard and parts shelves
    const notes = canvasTexture(512, 320, g => {
        g.fillStyle = "#f7f9fb"; g.fillRect(0, 0, 512, 320);
        g.fillStyle = "#1d3557"; g.font = "600 30px cursive";
        ["F = ṁ · vₑ + (pₑ − p₀)A", "V = I · R", "E = ½ m v²", "τ = I · α", "itki / ağırlık > 1  ✔"].forEach((t, i) => g.fillText(t, 26, 52 + i * 54));
        g.strokeStyle = "#c0392b"; g.lineWidth = 4; g.beginPath(); g.moveTo(360, 250); g.quadraticCurveTo(420, 40, 480, 200); g.stroke();
    });
    const whiteboard = add(new THREE.PlaneGeometry(3, 1.9), new THREE.MeshBasicMaterial({ map: notes }), x0 + 0.15, 2.1, 24);
    whiteboard.rotation.y = Math.PI / 2;
    for (let s = 0; s < 3; s++) {
        box(0x3d4650, 14.5, 0.6 + s * 0.65, 29.3, 0.55, 0.06, 2.6);
        for (let i = 0; i < 6; i++) box([0x2766b0, 0xe0a526, 0x8d939b, 0xc0392b][(i + s) % 4], 14.5, 0.66 + s * 0.65, 28.3 + i * 0.4, 0.34, 0.2 + (i + s) % 3 * 0.08, 0.28);
    }
    boxes.push({ x0: 14.2, x1: 14.8, z0: 28, z1: 30.6, h: 2.2, y0: 0, home: true });
    // cables and hazard stripes on the floor
    for (const [a, b] of [[[16.6, 26.3], [23, 28]], [[32.4, 24.4], [25.2, 27.8]], [[26.6, 29], [25, 28.6]]]) {
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(a[0], 0.06, a[1]), new THREE.Vector3((a[0] + b[0]) / 2, 0.05, (a[1] + b[1]) / 2 - 0.8), new THREE.Vector3(b[0], 0.06, b[1])]);
        add(new THREE.TubeGeometry(curve, 20, 0.04, 6), mat(0x17181b), 0, 0, 0);
    }
    for (let i = 0; i < 24; i++) box(i % 2 ? 0x17181b : 0xe0a526, x1 - 0.6, 0.032, 24.1 + i * 0.25, 0.3, 0.004, 0.25);
    // ceiling lamps
    for (const x of [19, 24, 29]) for (const z of [19.5, 27]) {
        box(glow(0xfff4d6), x, H - 0.08, z, 1.6, 0.06, 0.3, false, roof);
    }
    const lights = [new THREE.PointLight(0xfff0d8, 0, 14, 1.2), new THREE.PointLight(0x9fe8ff, 0, 14, 1.2)];
    lights[0].position.set(cx, 3.6, 19.5);
    lights[1].position.set(cx, 3.6, 27);
    scene.add(...lights);

    // everything that never moves becomes one mesh per material
    const moving = new Set([...blinkers, ...spinners.map(s => s.o), halo, halo2, test]);
    for (const parent of [group, roof]) {
        const batches = new Map();
        for (const m of [...parent.children]) {
            if (!m.isMesh || moving.has(m)) continue;
            m.updateMatrix();
            const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
            if (!batches.has(m.material)) batches.set(m.material, []);
            batches.get(m.material).push(g.applyMatrix4(m.matrix));
            parent.remove(m);
        }
        for (const [material, list] of batches) add(mergeGeometries(list), material, 0, 0, 0, parent);
    }

    let time = 0;
    return {
        boxes, stand,
        inside: p => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && p.y < H,
        update(dt, position) {
            time += dt;
            const distance = Math.hypot(position.x - cx, position.z - 24);
            group.visible = distance < 110;
            const inside = this.inside(position);
            roof.visible = !inside && distance < 140;
            lights[0].intensity = lights[1].intensity = distance < 25 ? 14 : 0;
            if (distance > 40) return;
            shoulder.rotation.z = 0.5 + Math.sin(time * 0.7) * 0.25;
            shoulder.rotation.y = Math.sin(time * 0.33) * 0.7 - 1.2;
            elbow.rotation.z = 1.1 + Math.sin(time * 1.3) * 0.35;
            spark.visible = Math.sin(time * 23) > 0.3 && Math.sin(time * 0.9) > 0;
            drone.position.y = 1.55 + Math.sin(time * 2) * 0.07;
            props.forEach((p, i) => p.rotation.y = time * 40 * (i % 2 ? 1 : -1));
            test.scale.set(1 + Math.random() * 0.15, 0.8 + Math.random() * 0.4, 1);
            blinkers.forEach((b, i) => b.visible = Math.sin(time * (2 + i % 5) + i * 7) > -0.3);
            halo.material.color.setHSL(0.44, 1, 0.55 + 0.2 * Math.sin(time * 2.5));
            spinners.forEach(s => s.o.rotation.y += dt * s.speed);
        }
    };
}
