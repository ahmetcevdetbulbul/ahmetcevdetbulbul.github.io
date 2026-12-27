// The town. Everything that can be damaged is data; only the chunks near the player are turned into meshes,
// and damage lives in the data (and in localStorage), so a chunk that is rebuilt looks the way you left it.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { ROADS, ROAD, WALK, LIMIT, random, layout } from "./town.js";
import { prop } from "./props.js";
import { buildHome, HOME } from "./lab.js";

export { LIMIT };
const CHUNK = 40, SAVE_KEY = "town-damage-v2";

// damage at which each kind changes its look
const STAGES = { house: [20, 70, 140], tree: [12, 40], lamp: [30], car: [20, 60], fence: [8, 30], bush: [6, 20], small: [10, 35], prop: [25, 80] };

/* ---------- geometry builder: many coloured shapes into one buffer ---------- */
const flatten = g => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return { p: n.attributes.position.array, n: n.attributes.normal.array }; };
const SHAPES = {
    box: flatten(new THREE.BoxGeometry(1, 1, 1)),
    post: flatten(new THREE.CylinderGeometry(0.5, 0.5, 1, 7)),
    trunk: flatten(new THREE.CylinderGeometry(0.32, 0.5, 1, 7)),
    cone: flatten(new THREE.ConeGeometry(0.5, 1, 7)),
    blob: flatten(new THREE.IcosahedronGeometry(1, 1)),
    rock: flatten(new THREE.DodecahedronGeometry(1, 0)),
    tuft: flatten((() => {                   // three blades of grass, seen from both sides
        const p = [];
        for (let i = 0; i < 3; i++) {
            const a = i * 2.1, x = Math.cos(a), z = Math.sin(a), tip = [x * 0.45, 0.6 + i * 0.2, z * 0.45], l = [-z * 0.09, 0, x * 0.09], k = [z * 0.09, 0, -x * 0.09];
            p.push(...l, ...k, ...tip, ...k, ...l, ...tip);
        }
        return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    })()),
    disc: flatten(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2)),
    gable: flatten((() => {                  // triangular prism: 1 wide, 1 high, 1 deep
        const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
        return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
    })())
};
const M = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, "YXZ");
const P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3(), C = new THREE.Color();

class Builder {
    constructor() { this.p = []; this.n = []; this.c = []; this.burn = 0; this.squash = 1; }
    add(shape, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, parent = null) {
        M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
        if (parent) M.premultiply(parent);
        N.getNormalMatrix(M);
        C.set(color);
        if (this.burn) C.lerp(ASH, this.burn);
        const { p, n } = SHAPES[shape];
        for (let i = 0; i < p.length; i += 3) {
            V.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(M);
            this.p.push(V.x, V.y * this.squash, V.z);
            V.set(n[i], n[i + 1], n[i + 2]).applyMatrix3(N).normalize();
            this.n.push(V.x, V.y, V.z);
            this.c.push(C.r, C.g, C.b);
        }
    }
    mesh(material) {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
        g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
        g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
        g.computeBoundingSphere();
        return new THREE.Mesh(g, material);
    }
}

const ASH = new THREE.Color(0x1a1613);
const char = (color, amount) => new THREE.Color(color).lerp(ASH, amount).getHex();

/* ---------- the things ---------- */
function house(b, o, stage) {
    const r = random(o.id), { w, d, h, rise } = o;
    const root = new THREE.Matrix4().makeRotationY(o.ry).setPosition(o.x, 0, o.z);
    const burnt = [0, 0.3, 0.55, 0.72][stage];
    const col = c => char(c, burnt * (0.8 + r() * 0.35));
    const part = (shape, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => b.add(shape, color, x, y, z, sx, sy, sz, rx, ry, rz, root);
    const box = (color, x, y, z, sx, sy, sz, rx, ry, rz) => part("box", color, x, y, z, sx, sy, sz, rx, ry, rz);
    const wall = [0xe8d9b5, 0xd98e73, 0x9fb8c9, 0xf1efe8, 0xc9b3d1, 0xe6c35c, 0xa8c3a0][o.wall];
    const roof = [0x8b3a2f, 0x4a4f5c, 0x6b4a35, 0x2f5d62][o.roof];
    const trim = 0xf4f1ea, wood = 0x5a3b28;

    box(col(0x77726a), 0, 0.2, 0, w + 0.18, 0.4, d + 0.18);
    if (stage === 3) {                       // a ruin: broken walls, rubble and fallen beams
        for (const side of [-1, 1]) {
            for (let i = 0; i < 7; i++) {
                const tall = 0.3 + r() * r() * h * 0.85;
                box(col(wall), -w / 2 + (i + 0.5) * w / 7, tall / 2, side * (d / 2 - 0.12), w / 7 + 0.02, tall, 0.24, 0, 0, (r() - 0.5) * 0.05);
                const tall2 = 0.3 + r() * r() * h * 0.85;
                box(col(wall), side * (w / 2 - 0.12), tall2 / 2, -d / 2 + (i + 0.5) * d / 7, 0.24, tall2, d / 7 + 0.02);
            }
        }
        for (let i = 0; i < 46; i++)
            part("rock", char(r() < 0.5 ? wall : roof, 0.6 + r() * 0.3), (r() - 0.5) * w * 1.15, 0.3 + r() * 0.45, (r() - 0.5) * d * 1.15, 0.2 + r() * 0.55, 0.12 + r() * 0.35, 0.2 + r() * 0.55, r() * 3, r() * 3, r() * 3);
        for (let i = 0; i < 9; i++)
            box(0x17110d, (r() - 0.5) * w * 0.8, 0.7 + r() * 0.9, (r() - 0.5) * d * 0.8, 0.17, 0.17, 2 + r() * 3, (r() - 0.5) * 0.9, r() * 6.3, 0);
        box(col(0x7a4b3a), w * 0.25, h * 0.55, -d * 0.2, 0.65, h * 1.1, 0.65);      // the chimney stays standing
        return;
    }

    box(col(wall), 0, 0.4 + (h - 0.4) / 2, 0, w, h - 0.4, d);
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) box(col(trim), x, h / 2 + 0.2, z, 0.2, h - 0.4, 0.2);
    if (h > 4) box(col(trim), 0, 3.1, 0, w + 0.08, 0.16, d + 0.08);
    box(col(trim), 0, h - 0.05, 0, w + 0.14, 0.2, d + 0.14);

    // roof: gable walls, then slates in rows so that holes can burn through it
    for (const z of [-d / 2 + 0.06, d / 2 - 0.06]) part("gable", col(wall), 0, h, z, w, rise, 0.12);
    const half = w / 2 + 0.5, slope = Math.hypot(half, rise), angle = Math.atan2(rise, half);
    const rows = 7, cols = 5;
    for (const side of [-1, 1]) for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
        const u = (i + 0.5) / rows, z = -(d + 0.8) / 2 + (j + 0.5) * (d + 0.8) / cols;
        const x = side * half * (1 - u), y = h + rise * u + 0.06;
        if (stage === 2 && r() < 0.42) { if (r() < 0.6) box(0x1c130d, x, y - 0.08, z, slope / rows, 0.07, 0.09, 0, 0, -side * angle); continue; }
        const shade = new THREE.Color(roof).multiplyScalar(0.88 + r() * 0.24 - (i % 2) * 0.05).getHex();
        box(col(shade), x, y + i * 0.004, z, slope / rows + 0.09, 0.09, (d + 0.8) / cols + 0.01, 0, 0, -side * angle);
    }
    if (stage < 2) box(col(char(roof, 0.25)), 0, h + rise + 0.1, 0, 0.3, 0.14, d + 0.86);
    box(col(0x7a4b3a), w * 0.25, h + rise * 0.55, -d * 0.2, 0.6, 1.7, 0.6);
    box(col(0x55433a), w * 0.25, h + rise * 0.55 + 0.9, -d * 0.2, 0.76, 0.14, 0.76);

    // door with frame, canopy, step and lamp
    box(col(trim), 0, 1.54, d / 2 + 0.03, 1.4, 2.32, 0.08);
    box(col(wood), 0, 1.5, d / 2 + 0.08, 1.12, 2.2, 0.06, 0, 0, stage === 2 ? 0.08 : 0);
    for (const y of [1.05, 1.95]) box(col(0x4a2f20), 0, y, d / 2 + 0.12, 0.8, 0.62, 0.03);
    part("blob", col(0xe0c060), 0.4, 1.45, d / 2 + 0.16, 0.06, 0.06, 0.06);
    box(col(roof), 0, 2.92, d / 2 + 0.5, 2.0, 0.1, 1.1, 0.25);
    for (const x of [-0.85, 0.85]) box(col(wood), x, 2.62, d / 2 + 0.28, 0.09, 0.09, 0.75, -0.7);
    box(col(0x8d877c), 0, 0.14, d / 2 + 0.55, 1.9, 0.28, 0.9);
    box(col(0x8d877c), 0, 0.06, d / 2 + 1.15, 2.2, 0.12, 0.4);

    // windows: frame, glass, bars, sill and shutters
    const floors = h > 4 ? 2 : 1;
    const glass = () => stage > 0 && r() < 0.35 * stage ? 0x0c0b0a : char(r() < 0.25 ? 0xf2d27a : 0x4d7ea8, burnt);
    const window_ = (x, y, z, turn) => {
        const at = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z).premultiply(root);
        const piece = (color, px, py, pz, sx, sy, sz) => b.add("box", color, px, py, pz, sx, sy, sz, 0, 0, 0, at);
        piece(col(trim), 0, 0, 0.03, 1.3, 1.3, 0.08);
        piece(glass(), 0, 0, 0.06, 1.08, 1.08, 0.05);
        piece(col(trim), 0, 0, 0.1, 0.07, 1.08, 0.03);
        piece(col(trim), 0, 0, 0.1, 1.08, 0.07, 0.03);
        piece(col(0x9a938a), 0, -0.72, 0.1, 1.5, 0.11, 0.22);
        for (const sx of [-0.88, 0.88]) if (!(stage && r() < 0.3 * stage)) piece(col(roof), sx, 0, 0.05, 0.36, 1.3, 0.07);
    };
    for (let f = 0; f < floors; f++) {
        const y = 1.7 + f * 2.65;
        for (const x of f ? [-w * 0.31, 0, w * 0.31] : [-w * 0.31, w * 0.31]) window_(x, y, d / 2, 0);
        for (const x of [-w * 0.26, w * 0.26]) window_(x, y, -d / 2, Math.PI);
        window_(w / 2, y, 0, Math.PI / 2);
        window_(-w / 2, y, 0, -Math.PI / 2);
    }
    if (stage === 2) for (let i = 0; i < 14; i++)
        part("rock", char(roof, 0.75), (r() - 0.5) * (w + 2), 0.12, (r() - 0.5) * (d + 2), 0.15 + r() * 0.25, 0.08, 0.15 + r() * 0.25, r() * 3, r() * 3, 0);
}

function tree(b, o, stage) {
    const r = random(o.id), s = o.s, green = [0x3f7d3a, 0x4e8f3c, 0x357045][o.kind % 3];
    const bark = char(0x6b4a33, [0, 0.45, 0.85][stage]);
    if (o.kind === 3 && stage < 2) {          // a pine
        b.add("trunk", bark, o.x, 0.8 * s, o.z, 0.45 * s, 1.6 * s, 0.45 * s);
        for (let i = 0; i < 4; i++)
            b.add("cone", char(0x2f6140, stage * 0.45), o.x, (1.7 + i * 0.85) * s, o.z, (2.9 - i * 0.55) * s, 1.5 * s, (2.9 - i * 0.55) * s, 0, i, 0);
        return;
    }
    b.add("trunk", bark, o.x, 1.1 * s, o.z, 0.55 * s, 2.2 * s, 0.55 * s);
    for (let i = 0; i < 5; i++) {             // branches, which is all a burnt tree has left
        const a = i * 2.5 + r(), lean = 0.5 + r() * 0.6, len = (1 + r() * 0.8) * s;
        b.add("trunk", bark, o.x + Math.cos(a) * Math.sin(lean) * len / 2, (1.9 + i * 0.22) * s + Math.cos(lean) * len / 2, o.z + Math.sin(a) * Math.sin(lean) * len / 2,
            0.16 * s, len, 0.16 * s, Math.sin(a) * lean, 0, -Math.cos(a) * lean);
    }
    if (stage === 2) return;
    for (let i = 0; i < 9; i++) {
        if (stage === 1 && r() < 0.45) continue;
        const a = i * 2.4, out = i ? 0.55 + r() * 0.55 : 0, size = (i ? 0.62 + r() * 0.3 : 1.15) * s;
        const tint = new THREE.Color(green).multiplyScalar(0.85 + r() * 0.3).getHex();
        b.add("blob", char(tint, stage * 0.5), o.x + Math.cos(a) * out * s, (2.8 + (i > 4 ? 0.75 : 0) + r() * 0.4) * s, o.z + Math.sin(a) * out * s, size, size * 0.85, size, r(), r() * 3, 0);
    }
}

function lamp(b, o, stage) {
    const tilt = stage ? 0.55 : 0, dark = stage ? 0.6 : 0;
    const at = new THREE.Matrix4().makeRotationY(o.id).multiply(new THREE.Matrix4().makeRotationZ(tilt)).setPosition(o.x, 0, o.z);
    const part = (shape, color, x, y, z, sx, sy, sz) => b.add(shape, color, x, y, z, sx, sy, sz, 0, 0, 0, at);
    part("post", char(0x2c3038, dark), 0, 0.2, 0, 0.32, 0.4, 0.32);
    part("post", char(0x2c3038, dark), 0, 2, 0, 0.14, 3.6, 0.14);
    part("box", char(0x2c3038, dark), 0.28, 3.75, 0, 0.7, 0.08, 0.08);
    part("box", stage ? 0x24201c : 0xffedb0, 0.6, 3.6, 0, 0.3, 0.22, 0.3);
    part("cone", char(0x2c3038, dark), 0.6, 3.82, 0, 0.46, 0.2, 0.46);
}

function car(b, o, stage) {
    const r = random(o.id), root = new THREE.Matrix4().makeRotationY(o.ry).setPosition(o.x, 0, o.z);
    const paint = [0xc0392b, 0x2766b0, 0xe8e8e8, 0x2b2f36, 0xe0a526, 0x2f8f6b][Math.floor(r() * 6)];
    const burnt = [0, 0.5, 0.92][stage];
    const part = (shape, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => b.add(shape, color, x, y - (stage === 2 ? 0.14 : 0), z, sx, sy, sz, rx, ry, rz, root);
    const body = char(paint, burnt), glass = stage === 2 ? 0x0b0a09 : char(0x8fb6d4, burnt);
    part("box", body, 0, 0.62, 0, 1.75, 0.55, 3.9);
    part("box", body, 0, 1.12, -0.25, 1.62, 0.1, 1.9);
    part("box", glass, 0, 0.98, -0.25, 1.64, 0.3, 1.9);
    part("box", glass, 0, 0.98, 0.82, 1.5, 0.08, 0.6, 0.55);
    for (const x of [-0.8, 0.8]) for (const z of [-1.15, -0.25, 0.65]) part("box", body, x, 0.98, z, 0.08, 0.32, 0.1);
    for (const x of [-0.9, 0.9]) for (const z of [-1.25, 1.25]) {
        part("post", stage === 2 ? 0x1b1714 : 0x17181b, x, 0.36, z, 0.72, 0.24, 0.72, 0, 0, Math.PI / 2);
        part("post", char(0xb9bec6, burnt), x * 1.02, 0.36, z, 0.36, 0.25, 0.36, 0, 0, Math.PI / 2);
    }
    for (const x of [-0.6, 0.6]) {
        part("box", char(0xfff3c4, burnt), x, 0.68, 1.96, 0.35, 0.16, 0.05);
        part("box", char(0xc22b1f, burnt), x, 0.68, -1.96, 0.35, 0.14, 0.05);
    }
}

function fence(b, o, stage) {
    const r = random(o.id), root = new THREE.Matrix4().makeRotationY(o.ry).setPosition(o.x, 0, o.z);
    const color = char(0xf1ead8, [0, 0.65, 0.9][stage]);
    for (let x = -o.len / 2; x <= o.len / 2 + 0.01; x += 0.32) {
        if (stage === 2 && r() < 0.75) continue;
        const tall = stage === 2 ? 0.2 + r() * 0.3 : 0.85;
        b.add("box", color, x, tall / 2, 0, 0.09, tall, 0.05, 0, 0, stage ? (r() - 0.5) * 0.35 * stage : 0, root);
        if (stage < 2) b.add("cone", color, x, tall + 0.06, 0, 0.12, 0.12, 0.07, 0, 0, 0, root);
    }
    if (stage < 2) for (const y of [0.3, 0.68]) b.add("box", color, 0, y, -0.04, o.len, 0.07, 0.04, 0, 0, 0, root);
}

function bush(b, o, stage) {
    const r = random(o.id);
    if (stage === 2) return b.add("disc", 0x1a1613, o.x, 0.05, o.z, 0.6, 1, 0.6);
    for (let i = 0; i < 4; i++) {
        const size = 0.25 + r() * 0.2;
        b.add("blob", char(0x437f37, stage * 0.7), o.x + (r() - 0.5) * 0.6, size * 0.8, o.z + (r() - 0.5) * 0.6, size, size, size, r(), r(), 0);
    }
    if (!stage) for (let i = 0; i < 9; i++)
        b.add("blob", [0xe86a8a, 0xf2d64b, 0xf4f4f4, 0x9b6fd6][o.id % 4], o.x + (r() - 0.5) * 0.8, 0.3 + r() * 0.3, o.z + (r() - 0.5) * 0.8, 0.06, 0.06, 0.06);
}

function small(b, o, stage) {                 // mailbox, hydrant, bench
    const dark = [0, 0.55, 0.85][stage];
    const at = new THREE.Matrix4().makeRotationY(o.ry).multiply(new THREE.Matrix4().makeRotationZ(stage === 2 ? 0.9 : 0)).setPosition(o.x, 0, o.z);
    const part = (shape, color, x, y, z, sx, sy, sz, rx = 0) => b.add(shape, char(color, dark), x, y, z, sx, sy, sz, rx, 0, 0, at);
    if (o.what === "mailbox") {
        part("box", 0x6b4a33, 0, 0.5, 0, 0.1, 1, 0.1);
        part("box", 0x2f5f9e, 0, 1.12, 0, 0.3, 0.26, 0.5);
        part("post", 0x2f5f9e, 0, 1.25, 0, 0.3, 0.5, 0.3, Math.PI / 2);
        part("box", 0xd8342a, 0.18, 1.3, 0.1, 0.03, 0.22, 0.1);
    } else if (o.what === "hydrant") {
        part("post", 0xc62d22, 0, 0.3, 0, 0.34, 0.6, 0.34);
        part("blob", 0xc62d22, 0, 0.62, 0, 0.18, 0.14, 0.18);
        part("post", 0xc62d22, 0, 0.4, 0, 0.16, 0.56, 0.16, Math.PI / 2);
    } else {
        for (const z of [-0.14, 0.06]) part("box", 0x8a5a34, 0, 0.48, z, 1.6, 0.07, 0.17);
        for (const y of [0.68, 0.9]) part("box", 0x8a5a34, 0, y, -0.28, 1.6, 0.15, 0.06, -0.15);
        for (const x of [-0.7, 0.7]) part("box", 0x2c3038, x, 0.25, -0.08, 0.09, 0.5, 0.44);
    }
}
const DRAW = { house, tree, lamp, car, fence, bush, small, prop: (b, o, stage) => prop(b, o, stage, random) };
function draw(b, o, stage) {
    if (o.type === "prop") { b.burn = [0, 0.45, 0.82][stage]; b.squash = stage === 2 && o.kind !== "field" ? 0.35 : 1; }
    DRAW[o.type](b, o, stage);
    b.burn = 0;
    b.squash = 1;
}

// grain on flat colours, so that walls, asphalt and grass do not look like plastic
function grain(material) {
    material.onBeforeCompile = shader => {
        shader.vertexShader = "varying vec3 vSpot;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;");
        shader.fragmentShader = `varying vec3 vSpot;
            float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
            float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                           mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + 1.0), f.x), f.y), f.z); }
            ` + shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
            diffuseColor.rgb *= 0.82 + 0.2 * noise(vSpot * 9.0) + 0.16 * noise(vSpot * 0.6);`);
    };
    return material;
}

export function buildWorld(scene) {
    const { things, paths, water, signs, mills, free } = layout();
    const home = buildHome(scene);
    const solid = grain(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const boxes = [...things.filter(o => o.box).map(o => o.box), ...home.boxes], circles = things.filter(o => o.circle).map(o => o.circle);
    const fullHeight = new Map(things.filter(o => o.box).map(o => [o, o.box.h]));

    // ground, roads and hills are cheap and always there
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), grain(new THREE.MeshLambertMaterial({ color: 0x6f9e4c })));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const flat = new Builder(), span = LIMIT * 2, r = random(5);
    const slab = (color, x, y, z, w, h, d, ry = 0) => flat.add("box", color, x, y, z, w, h, d, 0, ry, 0);
    ROADS.forEach((c, i) => {
        slab(0x3b3f46, c, 0.02 + i * 0.0005, 0, ROAD, 0.04, span);
        slab(0x3b3f46, 0, 0.022 + i * 0.0005, c, span, 0.04, ROAD);
        const stops = [-LIMIT, ...ROADS.flatMap(o => [o - ROAD / 2, o + ROAD / 2]), LIMIT];
        for (const side of [-1, 1]) for (let k = 0; k < stops.length; k += 2) {
            const off = c + side * (ROAD + WALK) / 2;
            for (let t = stops[k]; t < stops[k + 1] - 0.1; t += 2.4) {       // paving stones
                const len = Math.min(2.4, stops[k + 1] - t), tone = r() < 0.5 ? 0xb8b4ab : 0xaeaaa0;
                slab(tone, off, 0.035, t + len / 2, WALK, 0.07, len - 0.05);
                slab(tone, t + len / 2, 0.036, off, len - 0.05, 0.07, WALK);
            }
        }
        for (let t = -LIMIT + 2; t < LIMIT; t += 6) {
            if (ROADS.some(o => Math.abs(t - o) < ROAD / 2 + 2)) continue;
            slab(0xf0e6b0, c, 0.052, t, 0.18, 0.02, 2.6);
            slab(0xf0e6b0, t, 0.052, c, 2.6, 0.02, 0.18);
        }
        for (const o of ROADS) for (const side of [-1, 1]) for (let s = -3; s <= 3; s += 1) {   // zebra crossings
            slab(0xe8e8e8, c + s, 0.053, o + side * (ROAD / 2 + 1.2), 0.5, 0.02, 1.9);
            slab(0xe8e8e8, c + side * (ROAD / 2 + 1.2), 0.053, o + s, 1.9, 0.02, 0.5);
        }
    });
    for (const p of paths) slab(0xa39c8e, p.x, 0.03, p.z, p.w, 0.04, p.len, p.ry);
    for (const c of ROADS) for (const o of ROADS) for (const d of [-2, 2]) flat.add("disc", 0x2b2e33, c + d, 0.055, o - d, 0.45, 1, 0.45);   // manholes
    for (const w of water) {                  // ponds, pools and the lake
        flat.add("disc", w.pool ? 0xe8e4da : 0xc9b78a, w.x, 0.06, w.z, w.rx + 0.5, 1, w.rz + 0.5);
        flat.add("disc", w.pool ? 0x49c6e8 : 0x3f86b0, w.x, 0.075, w.z, w.rx, 1, w.rz);
        for (let i = 0; i < w.rx * 3; i++) if (!w.pool) flat.add("disc", 0x4f8a35, w.x + (r() - 0.5) * w.rx * 1.3, 0.085, w.z + (r() - 0.5) * w.rz * 1.3, 0.25, 1, 0.25);
    }
    const roads = flat.mesh(solid);
    roads.receiveShadow = true;
    scene.add(roads);

    const hills = [];
    for (let i = 0; i < 26; i++) {
        const a = i / 26 * Math.PI * 2, far = 300 + r() * 70, size = 65 + r() * 45;
        const g = new THREE.SphereGeometry(size, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.28 + r() * 0.27, 1);
        hills.push(g.translate(Math.cos(a) * far, -1, Math.sin(a) * far));
    }
    scene.add(new THREE.Mesh(mergeGeometries(hills), new THREE.MeshBasicMaterial({ color: 0x93b8bc, fog: false })));

    for (const sign of signs) {
        const c = document.createElement("canvas");
        c.width = 384; c.height = 64;
        const g = c.getContext("2d");
        g.fillStyle = "#fff4d6"; g.font = "700 44px system-ui"; g.textAlign = "center"; g.fillText(sign.text, 192, 49);
        const texture = new THREE.CanvasTexture(c);
        texture.colorSpace = THREE.SRGBColorSpace;
        sign.mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.7), new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
        sign.mesh.position.set(sign.x, sign.y, sign.z);
        sign.mesh.rotation.y = sign.ry;
        scene.add(sign.mesh);
    }

    /* ---------- chunks ---------- */
    const chunks = new Map();
    const chunkAt = (x, z) => {
        const i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK), key = i + "," + j;
        if (!chunks.has(key)) chunks.set(key, { x: (i + 0.5) * CHUNK, z: (j + 0.5) * CHUNK, things: [], marks: [], mesh: null, burns: null, fine: null, dirty: false, burnsDirty: false });
        return chunks.get(key);
    };
    for (const o of things) { o.chunk = chunkAt(o.x, o.z); o.chunk.things.push(o); }
    const stageOf = o => STAGES[o.type].filter(limit => o.damage >= limit).length;

    function settle(o) {                      // what a ruin does to collisions
        if (o.type === "house") o.box.h = stageOf(o) === 3 ? 1.3 : fullHeight.get(o);
        if (o.type === "tree") o.circle.h = stageOf(o) === 2 ? 3 * o.s : 4.6 * o.s;
        if (o.type === "prop" && o.box) o.box.h = fullHeight.get(o) * (stageOf(o) === 2 ? 0.35 : 1);
    }
    const scorchMaterial = new THREE.MeshBasicMaterial({ color: 0x0d0a08, transparent: true, opacity: 0.6, depthWrite: false });

    function dispose(chunk, field) {
        if (!chunk[field]) return;
        scene.remove(chunk[field]);
        chunk[field].geometry.dispose();
        chunk[field] = null;
    }
    function buildThings(chunk) {
        dispose(chunk, "mesh");
        const b = new Builder();
        for (const o of chunk.things) draw(b, o, stageOf(o));
        chunk.mesh = b.mesh(solid);
        chunk.mesh.castShadow = chunk.mesh.receiveShadow = true;
        chunk.dirty = false;
        scene.add(chunk.mesh);
    }
    function buildFine(chunk) {                // grass, pebbles and wild flowers, only close by
        const b = new Builder(), rand = random(Math.round(chunk.x * 7 + chunk.z * 131));
        for (let i = 0; i < 520; i++) {
            const x = chunk.x + (rand() - 0.5) * CHUNK, z = chunk.z + (rand() - 0.5) * CHUNK, k = rand();
            if (!free(x, z, 0.4) || water.some(w => Math.hypot((x - w.x) / (w.rx + 0.6), (z - w.z) / (w.rz + 0.6)) < 1)) continue;
            if (paths.some(p => Math.abs(x - p.x) < (Math.abs(Math.sin(p.ry)) > 0.5 ? p.len : p.w) / 2 && Math.abs(z - p.z) < (Math.abs(Math.sin(p.ry)) > 0.5 ? p.w : p.len) / 2)) continue;
            if (k < 0.86) b.add("tuft", k < 0.3 ? 0x5f9440 : k < 0.6 ? 0x74a84a : 0x86b355, x, 0, z, 0.3 + rand() * 0.2, 0.2 + rand() * 0.18, 0.3 + rand() * 0.2, 0, rand() * 6);
            else if (k < 0.93) b.add("rock", 0x8b8780, x, 0.04, z, 0.07 + rand() * 0.08, 0.05, 0.08, rand(), rand() * 3, 0);
            else {
                b.add("post", 0x3f7d3a, x, 0.12, z, 0.025, 0.24, 0.025);
                b.add("blob", rand() < 0.5 ? 0xf2d64b : 0xf4f4f4, x, 0.26, z, 0.07, 0.04, 0.07);
            }
        }
        chunk.fine = b.mesh(solid);
        chunk.fine.receiveShadow = true;
        scene.add(chunk.fine);
    }
    for (let x = -LIMIT; x <= LIMIT; x += CHUNK) for (let z = -LIMIT; z <= LIMIT; z += CHUNK) chunkAt(x, z);
    function buildMarks(chunk) {
        dispose(chunk, "burns");
        chunk.burnsDirty = false;
        if (!chunk.marks.length) return;
        const b = new Builder();
        chunk.marks.forEach(([x, z, size], i) => {
            b.add("disc", 0x000000, x, 0.078 + (i % 10) * 0.0006, z, size, 1, size * 0.85, 0, i * 1.7, 0);
            b.add("disc", 0x000000, x + size * 0.45, 0.086, z - size * 0.3, size * 0.55, 1, size * 0.6, 0, i, 0);
        });
        chunk.burns = b.mesh(scorchMaterial);
        scene.add(chunk.burns);
    }

    /* ---------- saving ---------- */
    let unsaved = false;
    function save() {
        if (!unsaved) return;
        unsaved = false;
        const damage = {};
        for (const o of things) if (o.damage > 0) damage[o.id] = Math.round(o.damage);
        const marks = [...chunks.values()].flatMap(c => c.marks);
        try { localStorage.setItem(SAVE_KEY, JSON.stringify({ damage, marks })); } catch (e) { /* private mode or full */ }
    }
    try {
        const data = JSON.parse(localStorage.getItem(SAVE_KEY));
        if (data) {
            for (const [id, value] of Object.entries(data.damage)) if (things[id - 1]) { things[id - 1].damage = value; settle(things[id - 1]); }
            for (const m of data.marks) chunkAt(m[0], m[1]).marks.push(m);
        }
    } catch (e) { /* nothing saved, or unreadable */ }
    addEventListener("pagehide", save);
    setInterval(save, 1500);

    const burning = new Map();                // thing -> seconds of fire left

    function hurt(o, amount) {
        const before = stageOf(o);
        o.damage = Math.min(o.damage + amount, 200);
        unsaved = true;
        if (stageOf(o) !== before) { o.chunk.dirty = true; settle(o); }
    }
    const centre = o => ({ x: o.x, z: o.z, y: o.type === "house" ? Math.min(o.box.h, o.h) : o.type === "tree" ? 2.6 * o.s : o.box ? Math.min(o.box.h * 0.7, 6) : 0.8 });

    return {
        boxes, circles, home, mills, onBurn: [],
        // shows the chunks within `view` metres, building at most a few per frame
        update(position, view, budget = 2) {
            for (const chunk of chunks.values()) {
                const distance = Math.hypot(chunk.x - position.x, chunk.z - position.z) - CHUNK * 0.7;
                const near = distance < 45;
                if (near && !chunk.fine && budget > 0) { budget--; buildFine(chunk); }
                if (chunk.fine) { chunk.fine.visible = distance < 55; if (distance > 100) dispose(chunk, "fine"); }
                if (distance > view) {
                    if (chunk.mesh) chunk.mesh.visible = false;
                    if (chunk.burns) chunk.burns.visible = false;
                    if (distance > view + 50) { dispose(chunk, "mesh"); dispose(chunk, "burns"); }
                    continue;
                }
                if ((!chunk.mesh || chunk.dirty) && budget > 0) { budget--; buildThings(chunk); }
                if ((chunk.marks.length && !chunk.burns) || chunk.burnsDirty) buildMarks(chunk);
                if (chunk.mesh) chunk.mesh.visible = true;
                if (chunk.burns) chunk.burns.visible = true;
            }
            for (const s of signs) s.mesh.visible = stageOf(s.owner) < 1 && Math.hypot(s.x - position.x, s.z - position.z) < view;
        },
        // is there something solid at this point?
        solidAt(p) {
            if (p.y <= 0.05) return true;
            if (boxes.some(q => p.y < q.h && p.y >= (q.y0 || 0) && p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1)) return true;
            return things.some(o => o.type === "tree" && p.y < o.circle.h && p.y > 1.4 && Math.hypot(p.x - o.x, p.z - o.z) < 1.2 * o.s);
        },
        // fire reaching a ball of `radius` around p; `hit` collects what was already burnt this tick
        burn(p, radius, amount, hit) {
            for (const listener of this.onBurn) listener(p, radius, amount, hit);
            for (const o of things) {
                if (hit.has(o) || Math.abs(o.x - p.x) > 14 || Math.abs(o.z - p.z) > 14 || o.kind === "field" && p.y > 2) continue;
                let touched;
                if (o.box) touched = p.y - radius < o.box.h && Math.hypot(p.x - Math.max(o.box.x0, Math.min(p.x, o.box.x1)), p.z - Math.max(o.box.z0, Math.min(p.z, o.box.z1))) < radius;
                else {
                    const height = o.type === "tree" ? 4.6 * o.s : o.type === "lamp" ? 4 : 1.2;
                    const spread = o.type === "tree" ? 1.3 * o.s : o.type === "fence" ? o.len / 2 : o.kind === "field" ? 8 : o.kind === "gazebo" || o.kind === "canopy" ? 3 : o.kind ? 1.2 : 0.4;
                    touched = p.y - radius < height && Math.hypot(p.x - o.x, p.z - o.z) < radius + spread;
                }
                if (!touched) continue;
                hit.add(o);
                hurt(o, amount);
                burning.set(o, o.type === "house" ? 7 : 4);
            }
        },
        scorch(x, z, size) {
            const chunk = chunkAt(x, z);
            if (chunk.marks.length > 70 || chunk.marks.some(m => Math.hypot(m[0] - x, m[1] - z) < 1.6)) return;
            chunk.marks.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round(size * 10) / 10]);
            chunk.burnsDirty = unsaved = true;
        },
        // things keep burning for a while; returns where to draw flames
        tick(dt) {
            const flames = [];
            for (const [o, left] of burning) {
                if (left <= dt) { burning.delete(o); continue; }
                burning.set(o, left - dt);
                hurt(o, (o.type === "house" ? 5 : 3) * dt);
                const c = centre(o), spread = o.box ? (o.box.x1 - o.box.x0) / 2 : 0.6;
                flames.push({ x: c.x, y: c.y, z: c.z, spread, strength: Math.min(1, left / 3) });
            }
            return flames;
        },
        ruined: () => things.filter(o => o.type === "house" && stageOf(o) === 3 || (o.kind === "flats" || o.kind === "shop") && stageOf(o) === 2).length,
        reset() {
            burning.clear();
            for (const o of things) { if (o.damage) { o.damage = 0; settle(o); o.chunk.dirty = true; } }
            for (const chunk of chunks.values()) { chunk.marks.length = 0; dispose(chunk, "burns"); }
            unsaved = false;
            try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* private mode */ }
        }
    };
}

// height of what there is to stand on at this spot, for something whose feet are at position.y
export function floorAt(world, position) {
    let floor = 0;
    for (const b of world.boxes)
        if (position.y >= b.h - 0.05 && position.x > b.x0 && position.x < b.x1 && position.z > b.z0 && position.z < b.z1) floor = Math.max(floor, b.h);
    return floor;
}

// lowest thing overhead at this spot, or Infinity
export function ceilingAt(world, position) {
    let ceiling = Infinity;
    for (const b of world.boxes)
        if (b.y0 > position.y && position.x > b.x0 && position.x < b.x1 && position.z > b.z0 && position.z < b.z1) ceiling = Math.min(ceiling, b.y0);
    return ceiling;
}

// pushes a circle of radius r out of every obstacle it overlaps and is neither above nor below
export function collide(world, position, r, tall = 1.8) {
    for (const b of world.boxes) {
        if (position.y >= b.h - 0.05 || (b.y0 && position.y + tall <= b.y0)) continue;
        const nx = Math.max(b.x0, Math.min(position.x, b.x1)), nz = Math.max(b.z0, Math.min(position.z, b.z1));
        const dx = position.x - nx, dz = position.z - nz, d = Math.hypot(dx, dz);
        if (d >= r) continue;
        if (d > 1e-6) { position.x = nx + dx / d * r; position.z = nz + dz / d * r; }
        else {                                   // centre is inside: leave by the nearest side
            const out = [[position.x - b.x0, "x", b.x0 - r], [b.x1 - position.x, "x", b.x1 + r],
                [position.z - b.z0, "z", b.z0 - r], [b.z1 - position.z, "z", b.z1 + r]].sort((a, c) => a[0] - c[0])[0];
            position[out[1]] = out[2];
        }
    }
    for (const c of world.circles) {
        if (position.y >= c.h) continue;
        const dx = position.x - c.x, dz = position.z - c.z, d = Math.hypot(dx, dz), min = r + c.r;
        if (d < min && d > 1e-6) { position.x = c.x + dx / d * min; position.z = c.z + dz / d * min; }
    }
    position.x = Math.max(-LIMIT, Math.min(LIMIT, position.x));
    position.z = Math.max(-LIMIT, Math.min(LIMIT, position.z));
}
