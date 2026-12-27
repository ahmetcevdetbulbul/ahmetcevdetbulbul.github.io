// How the extra things look. Each draws into the chunk's builder around (o.x, o.z), turned by o.ry.
import * as THREE from "three";

const WALLS = [0xe8d9b5, 0xd98e73, 0x9fb8c9, 0xf1efe8, 0xc9b3d1, 0xe6c35c, 0xa8c3a0, 0x7f93a8];
const AWNINGS = [0xc0392b, 0x2766b0, 0x2f8f6b, 0xe0a526, 0x7a4fa0, 0x1f8a8a];

export function prop(b, o, stage, random) {
    const r = random(o.id), root = new THREE.Matrix4().makeRotationY(o.ry).setPosition(o.x, 0, o.z);
    const part = (shape, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => b.add(shape, color, x, y, z, sx, sy, sz, rx, ry, rz, root);
    const box = (color, x, y, z, sx, sy, sz, rx, ry, rz) => part("box", color, x, y, z, sx, sy, sz, rx, ry, rz);
    const post = (color, x, y, z, d, h) => part("post", color, x, y + h / 2, z, d, h, d);
    const tint = o.tint ?? 0;
    const windows = (w, y, z, count, turn = 0) => {
        for (let i = 0; i < count; i++) {
            const x = -w / 2 + (i + 0.5) * w / count;
            box(0xf4f1ea, x, y, z, 1.15, 1.35, 0.08);
            box(stage && r() < 0.4 * stage ? 0x0c0b0a : r() < 0.2 ? 0xf2d27a : 0x41698f, x, y, z + (turn ? -0.03 : 0.03), 0.95, 1.15, 0.05);
            box(0xf4f1ea, x, y, z + (turn ? -0.06 : 0.06), 0.06, 1.15, 0.03);
            box(0x9a938a, x, y - 0.75, z + (turn ? -0.08 : 0.08), 1.3, 0.1, 0.2);
        }
    };
    switch (o.kind) {
        case "flats": {
            const [w, h, d] = o.size, wall = WALLS[(tint * 2 + 1) % 8];
            box(wall, 0, h / 2, 0, w, h, d);
            box(0x55504a, 0, 0.3, 0, w + 0.2, 0.6, d + 0.2);
            for (let f = 0; f < o.floors; f++) {
                const y = 1.6 + f * 2.8;
                box(0xd8d2c6, 0, y + 1.35, 0, w + 0.14, 0.14, d + 0.14);
                if (f) windows(w, y, d / 2, 4); else { box(0x3a2c22, 0, 1.25, d / 2 + 0.04, 1.7, 2.4, 0.1); for (const x of [-3.6, 3.6]) box(0x41698f, x, 1.5, d / 2 + 0.04, 2.4, 1.7, 0.1); box(0x8b3a2f, 0, 2.7, d / 2 + 0.5, 3, 0.12, 1.1); }
                windows(w, y, -d / 2, 4, 1);
                for (const s of [-1, 1]) for (const z of [-2, 2]) box(0x41698f, s * w / 2, y, z, 0.08, 1.2, 1.1);
                if (f) for (const x of [-w / 4 - 0.6, w / 4 + 0.6]) { box(0xb9b2a6, x, y - 0.85, d / 2 + 0.55, 2.2, 0.12, 1.1); box(0x2c3038, x, y - 0.25, d / 2 + 1.07, 2.2, 0.07, 0.07); for (let i = 0; i < 9; i++) box(0x2c3038, x - 1.05 + i * 0.26, y - 0.55, d / 2 + 1.07, 0.04, 0.6, 0.04); }
            }
            box(0x6b665e, 0, h + 0.25, 0, w + 0.3, 0.5, d + 0.3);
            box(0x8d939b, -w / 4, h + 0.85, -d / 5, 1.6, 0.7, 1.2); box(0x8d939b, w / 5, h + 0.75, d / 4, 0.9, 0.5, 0.9);
            post(0x6b4a35, w / 3.2, h + 1.1, -d / 4, 1.8, 1.5); part("cone", 0x4a3524, w / 3.2, h + 2.9, -d / 4, 2.1, 0.7, 2.1);
            post(0x2c3038, -w / 3, h + 0.5, d / 4, 0.07, 2.2);
            break;
        }
        case "shop": {
            const [w, , d] = o.size, wall = WALLS[(tint + 3) % 8], awn = AWNINGS[tint % 6];
            box(wall, 0, 2.2, 0, w, 4.4, d);
            box(0x55504a, 0, 4.55, 0, w + 0.3, 0.35, d + 0.3);
            box(0x22303a, 0, 3.55, d / 2 + 0.05, w * 0.8, 0.75, 0.1);
            box(0xf4f1ea, -w * 0.14, 1.4, d / 2 + 0.03, w * 0.58, 2.3, 0.08);
            box(stage ? 0x14110f : 0x7fb4d4, -w * 0.14, 1.4, d / 2 + 0.07, w * 0.54, 2.1, 0.05);
            for (let i = 0; i < 5; i++) part("blob", AWNINGS[(i + tint) % 6], -w * 0.36 + i * w * 0.11, 0.75, d / 2 + 0.11, 0.17, 0.17, 0.05);
            box(0x5a3b28, w * 0.3, 1.25, d / 2 + 0.06, 1.2, 2.5, 0.08); box(0x7fb4d4, w * 0.3, 1.6, d / 2 + 0.11, 0.85, 1.4, 0.03);
            for (let i = 0; i < 10; i++) box(i % 2 ? 0xf4f1ea : awn, -w / 2 + (i + 0.5) * w / 10, 2.85, d / 2 + 0.55, w / 10, 0.08, 1.15, 0.32);
            windows(w, 2.2, -d / 2, 3, 1);
            box(0x8d939b, w / 4, 4.95, 0, 1.3, 0.5, 1);
            break;
        }
        case "clock": {
            box(0xb8ad97, 0, 0.4, 0, 4.4, 0.8, 4.4);
            box(0xc9b48a, 0, 6, 0, 3, 11, 3);
            for (const y of [3, 6, 9]) box(0x8b7a58, 0, y, 0, 3.2, 0.2, 3.2);
            box(0xd8c9a3, 0, 12.6, 0, 3.6, 2.6, 3.6);
            for (let k = 0; k < 4; k++) {
                const at = new THREE.Matrix4().makeRotationY(k * Math.PI / 2).setPosition(0, 12.6, 0).premultiply(root);
                const face = (shape, color, x, y, z, sx, sy, sz, rx = 0, rz = 0) => b.add(shape, color, x, y, z, sx, sy, sz, rx, 0, rz, at);
                face("post", 0xf7f4ea, 0, 0, 1.83, 2.1, 0.08, 2.1, Math.PI / 2);
                face("box", 0x17181b, 0, 0.36, 1.9, 0.1, 0.75, 0.03);
                face("box", 0x17181b, 0.25, 0, 1.9, 0.55, 0.11, 0.03);
                face("box", 0x41372a, 0, -5.4, -0.29, 0.7, 1.3, 0.08);
            }
            part("cone", 0x2f5d62, 0, 15.6, 0, 5.2, 3.4, 5.2, 0, Math.PI / 4);
            post(0xe0c060, 0, 17.2, 0, 0.12, 1);
            box(0x3a2c22, 0, 1.6, 1.53, 1.3, 2.4, 0.08);
            break;
        }
        case "stall":
            box(0x8a5a34, 0, 0.55, 0, 2.8, 1.1, 1.3);
            for (const x of [-1.4, 1.4]) for (const z of [-0.7, 0.7]) post(0x5a3b28, x, 0, z, 0.1, 2.3);
            for (let i = 0; i < 8; i++) box(i % 2 ? 0xf4f1ea : AWNINGS[tint], -1.4 + i * 0.4, 2.42, 0, 0.4, 0.08, 1.9, 0.22);
            for (let i = 0; i < 40; i++) part("blob", [0xd8342a, 0xf2a62b, 0x6fae3d, 0x8a3f7a][Math.floor(i / 10)], -1.2 + Math.floor(i / 10) * 0.68 + r() * 0.4, 1.18 + r() * 0.08, (r() - 0.5) * 0.8, 0.1, 0.1, 0.1);
            box(0x9b7446, 1.8, 0.25, 0.3, 0.55, 0.5, 0.55, 0, 0.3);
            break;
        case "fountain":
            post(0xb8b4ab, 0, 0, 0, 4.6, 0.6); post(0x5fb4d9, 0, 0.56, 0, 4.1, 0.06);
            post(0xaeaaa0, 0, 0.5, 0, 0.7, 1.4); post(0xb8b4ab, 0, 1.8, 0, 1.8, 0.22); post(0x8fd3ee, 0, 2, 0, 1.55, 0.05);
            post(0xaeaaa0, 0, 2, 0, 0.3, 0.8);
            if (!stage) for (let i = 0; i < 26; i++) { const a = i * 2.4, k = (i % 9) / 9; part("blob", 0xd6f1ff, Math.cos(a) * (0.2 + k * 1.3), 2.9 - k * k * 2.2, Math.sin(a) * (0.2 + k * 1.3), 0.07, 0.11, 0.07); }
            break;
        case "gazebo":
            post(0xb8ad97, 0, 0, 0, 5.4, 0.25);
            for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; post(0xf4f1ea, Math.cos(a) * 2.3, 0.2, Math.sin(a) * 2.3, 0.18, 2.8); if (i) for (let k = 1; k < 5; k++) post(0xf4f1ea, Math.cos(a + k / 5 * 1.047) * 2.2, 0.25, Math.sin(a + k / 5 * 1.047) * 2.2, 0.07, 0.8); }
            part("cone", 0x8b3a2f, 0, 3.75, 0, 6.2, 1.6, 6.2); part("blob", 0xe0c060, 0, 4.65, 0, 0.2, 0.2, 0.2);
            break;
        case "statue":
            box(0xaeaaa0, 0, 0.7, 0, 1.5, 1.4, 1.5); box(0x8b8780, 0, 1.45, 0, 1.7, 0.15, 1.7);
            post(0x5d8a78, 0, 1.5, 0, 0.55, 1.1); part("blob", 0x5d8a78, 0, 2.85, 0, 0.24, 0.26, 0.24); box(0x5d8a78, 0.35, 2.4, 0, 0.14, 0.9, 0.14, 0, 0, -0.9);
            break;
        case "swing":
            for (const x of [-1.8, 1.8]) for (const z of [-0.7, 0.7]) part("post", 0xc0392b, x, 1.25, z / 2, 0.12, 2.65, 0.12, -z * 0.4);
            part("post", 0xc0392b, 0, 2.5, 0, 0.14, 3.8, 0.14, 0, 0, Math.PI / 2);
            for (const x of [-0.8, 0.8]) { for (const s of [-0.3, 0.3]) post(0x8d939b, x + s, 0.6, 0, 0.04, 1.9); box(0x2b2f36, x, 0.6, 0, 0.7, 0.08, 0.3); }
            break;
        case "slide":
            box(0x2766b0, 0, 1.6, -1.4, 1.2, 0.14, 1.1);
            for (const x of [-0.55, 0.55]) for (const z of [-1.85, -0.95]) post(0x8d939b, x, 0, z, 0.1, 1.6);
            box(0xe0a526, 0, 0.92, 0.5, 0.9, 0.08, 2.9, 0.5); for (const x of [-0.5, 0.5]) box(0xd8342a, x, 1.06, 0.5, 0.1, 0.25, 2.9, 0.5);
            for (let i = 0; i < 5; i++) box(0x8d939b, 0, 0.25 + i * 0.3, -2.45 + i * 0.12, 0.9, 0.06, 0.18);
            break;
        case "sandbox":
            box(0xe4cf94, 0, 0.12, 0, 4, 0.2, 4);
            for (const s of [-2, 2]) { box(0x8a5a34, s, 0.18, 0, 0.25, 0.36, 4.2); box(0x8a5a34, 0, 0.18, s, 4.2, 0.36, 0.25); }
            part("cone", 0xd8bd7a, 0.6, 0.45, -0.5, 1.1, 0.6, 1.1); post(0xc0392b, -0.9, 0.2, 0.6, 0.4, 0.4);
            break;
        case "table":
            post(0x8d939b, 0, 0, 0, 0.1, 0.75); post(0xf4f1ea, 0, 0.75, 0, 1.2, 0.06);
            for (let i = 0; i < 4; i++) { const a = i * 1.571; post(0x8a5a34, Math.cos(a) * 1, 0, Math.sin(a) * 1, 0.42, 0.45); box(0x8a5a34, Math.cos(a) * 1.22, 0.7, Math.sin(a) * 1.22, 0.06, 0.5, 0.42, 0, -a); }
            post(0x8d939b, 0, 0.8, 0, 0.05, 1.5); part("cone", AWNINGS[o.id % 6], 0, 2.4, 0, 2.4, 0.55, 2.4);
            break;
        case "planter":
            box(0x9a938a, 0, 0.25, 0, 1.4, 0.5, 1.4); box(0x4a3524, 0, 0.5, 0, 1.2, 0.04, 1.2);
            for (let i = 0; i < 6; i++) part("blob", 0x437f37, (r() - 0.5) * 0.8, 0.7, (r() - 0.5) * 0.8, 0.28, 0.25, 0.28);
            for (let i = 0; i < 16; i++) part("blob", AWNINGS[(o.id + (i & 1)) % 6], (r() - 0.5) * 1.1, 0.78 + r() * 0.22, (r() - 0.5) * 1.1, 0.07, 0.07, 0.07);
            break;
        case "flowers":
            for (let i = 0; i < 26; i++) {
                const x = (r() - 0.5) * 2.4, z = (r() - 0.5) * 1.4, h = 0.2 + r() * 0.25;
                post(0x3f7d3a, x, 0, z, 0.03, h);
                part("blob", [0xe86a8a, 0xf2d64b, 0xf4f4f4, 0x9b6fd6, 0xe05a3a][(o.id + (i % 3)) % 5], x, h + 0.03, z, 0.09, 0.06, 0.09);
            }
            break;
        case "bin":
            post(0x2f6140, 0, 0, 0, 0.6, 0.95); post(0x24492f, 0, 0.95, 0, 0.68, 0.12); box(0xf4f1ea, 0, 0.6, 0.3, 0.2, 0.2, 0.02);
            break;
        case "busstop":
            for (const x of [-1.4, 1.4]) post(0x2c3038, x, 0, -0.4, 0.1, 2.4);
            box(0x2766b0, 0, 2.45, 0, 3.2, 0.12, 1.4); box(0x9fd0e8, 0, 1.35, -0.45, 2.7, 1.7, 0.05);
            box(0x8a5a34, 0, 0.5, -0.2, 2.2, 0.08, 0.4); post(0x8d939b, 1.9, 0, 0.4, 0.07, 2.5); box(0xe0a526, 1.9, 2.55, 0.4, 0.55, 0.4, 0.05);
            break;
        case "sign":
            post(0x8d939b, 0, 0, 0, 0.09, 2.3);
            if (tint) { part("post", 0xc62d22, 0, 2.45, 0, 0.7, 0.06, 0.7, Math.PI / 2); box(0xf4f1ea, 0, 2.45, 0.04, 0.42, 0.09, 0.02); }
            else { box(0x2766b0, 0, 2.4, 0, 0.62, 0.62, 0.06); part("gable", 0xf4f1ea, 0, 2.24, 0.04, 0.36, 0.34, 0.02); }
            break;
        case "pole":
            part("trunk", 0x6b4a33, 0, 4, 0, 0.36, 8, 0.36);
            box(0x6b4a33, 0, 7.6, 0, 1.8, 0.14, 0.14);
            for (const x of [-0.8, 0, 0.8]) { post(0x9fd0e8, x, 7.67, 0, 0.09, 0.16); box(0x17181b, x, 7.6, 12.5, 0.025, 0.025, 25); }
            break;
        case "pump":
            box(0xd8342a, 0, 0.8, 0, 0.6, 1.6, 0.9); box(0x22303a, 0, 1.2, 0.46, 0.4, 0.4, 0.03); box(0xf4f1ea, 0, 1.68, 0, 0.66, 0.16, 0.96); box(0x17181b, 0.36, 0.9, 0.1, 0.1, 0.5, 0.1); box(0xb8b4ab, 0, 0.08, 0, 1.3, 0.16, 1.8);
            break;
        case "canopy":
            for (const x of [-7.5, 7.5]) post(0xd8d2c6, x, 0, 0, 0.35, 4.6);
            box(0xf4f1ea, 0, 4.8, 0, 17, 0.5, 8); box(0xd8342a, 0, 4.8, 0, 17.1, 0.22, 8.1);
            break;
        case "billboard":
            for (const x of [-2, 2]) post(0x6b665e, x, 0, 0, 0.3, 4.5);
            box(0x14232f, 0, 5.6, 0, 6, 2.6, 0.2);
            for (let i = 0; i < 5; i++) box(AWNINGS[i], -2.2 + i * 1.1, 4.9 + i * 0.28, 0.12, 0.7, 0.4 + i * 0.3, 0.03);
            break;
        case "field":
            box(0x6e4b2c, 0, 0.04, 0, 20, 0.08, 14);
            for (let i = 0; i < 11; i++) for (let j = 0; j < 30; j++) {
                const x = -9.4 + j * 0.65 + r() * 0.1, z = -6.3 + i * 1.26;
                if (tint === 0) part("cone", 0xd9b84a, x, 0.45, z, 0.22, 0.8, 0.22);
                else if (tint === 1) part("tuft", 0x55a03c, x, 0.05, z, 0.5, 0.5, 0.5, 0, r() * 6);
                else if (j % 2 === 0) { post(0x4f8a35, x, 0, z, 0.06, 1); part("blob", 0xf2c21b, x, 1.05, z, 0.2, 0.2, 0.08); }
            }
            break;
        case "barn":
            box(0xa83a2c, 0, 2.2, 0, 10, 4.4, 13);
            for (const z of [-6.45, 6.45]) part("gable", 0xa83a2c, 0, 4.4, z, 10, 2.6, 0.12);
            for (const s of [-1, 1]) box(0x4a4f5c, s * 2.6, 5.75, 0, 5.9, 0.16, 13.6, 0, 0, -s * 0.48);
            box(0xf4f1ea, 0, 1.7, -6.53, 3.6, 3.4, 0.06); box(0x7a2a20, 0, 1.65, -6.57, 3.2, 3.1, 0.04);
            for (const k of [-1, 1]) box(0xf4f1ea, 0, 1.65, -6.6, 0.14, 4.3, 0.03, 0, 0, k * 0.8);
            break;
        case "silo":
            post(0xb9bec6, 0, 0, 0, 4, 9.5); part("blob", 0x8d939b, 0, 9.5, 0, 2.05, 1.4, 2.05);
            for (let y = 1.5; y < 9; y += 1.5) post(0x8d939b, 0, y, 0, 4.08, 0.12);
            break;
        case "hay":
            part("post", 0xd9b84a, 0, 0.6, 0, 1.2, 1.1, 1.2, 0, r() * 3, Math.PI / 2);
            break;
        case "mill":
            part("trunk", 0xd8c9a3, 0, 5, 0, 5, 10, 5); part("cone", 0x6b4a35, 0, 11, 0, 4, 2.2, 4);
            box(0x3a2c22, 0, 1.2, -2.3, 1.2, 2.2, 0.3); post(0x3a2c22, 0, 10.1, 0, 0.7, 0.7); part("post", 0x3a2c22, 0, 10.4, -1.6, 0.4, 2.2, 0.4, Math.PI / 2);
            break;
        case "rock":
            for (let i = 0; i < 3; i++) { const s = 0.4 + r() * 0.9; part("rock", [0x8b8780, 0x9a958c, 0x77726a][i], (r() - 0.5) * 2, s * 0.35, (r() - 0.5) * 2, s, s * 0.65, s, r(), r() * 3, 0); }
            break;
    }
}
