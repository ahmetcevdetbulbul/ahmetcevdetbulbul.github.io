// What stands where. The roads cut the town into blocks of 48 m; each block gets a character of its own.
export const ROADS = [-96, -48, 0, 48, 96], ROAD = 8, WALK = 2.4, LIMIT = 165;

export function random(seed) {
    let s = (seed * 9301 + 49297) % 233280 || 1;
    const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
    next(); next(); next();
    return next;
}

const SPECIAL = { "24,24": "home", "-24,24": "park", "-24,-24": "plaza", "24,-24": "market", "72,24": "playground", "24,72": "station",
    "-72,-24": "flats", "-24,-72": "flats", "72,-72": "flats" };

export function layout() {
    const things = [], paths = [], water = [], signs = [], mills = [], r = random(11);
    const between = (a, b) => a + r() * (b - a);
    const add = o => { o.id = things.length + 1; o.damage = 0; things.push(o); return o; };
    const onRoad = (x, z, pad) => ROADS.some(c => Math.abs(x - c) < ROAD / 2 + WALK + pad && Math.abs(z) < LIMIT || Math.abs(z - c) < ROAD / 2 + WALK + pad && Math.abs(x) < LIMIT);
    const taken = [];                          // rectangles nothing else should grow into
    const reserve = (x, z, w, d) => taken.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    const free = (x, z, pad) => !onRoad(x, z, 1.2) && !taken.some(q => x > q.x0 - pad && x < q.x1 + pad && z > q.z0 - pad && z < q.z1 + pad);

    // a prop with its footprint: size [w, h, d] makes a box, radius a circle
    function prop(kind, x, z, extra = {}) {
        const o = add({ type: "prop", kind, x, z, ry: 0, ...extra });
        if (o.size) {
            const [w, h, d] = o.size, quarter = Math.abs(Math.sin(o.ry)) > 0.5, a = quarter ? d : w, b = quarter ? w : d;
            o.box = { x0: x - a / 2, x1: x + a / 2, z0: z - b / 2, z1: z + b / 2, h };
            reserve(x, z, a, b);
        }
        return o;
    }
    const tree = (x, z, s = between(0.85, 1.4), kind = Math.floor(r() * 4)) => add({ type: "tree", x, z, s, kind });

    function plot(x, z, ry) {                  // a house with its garden; "front" is local +z
        const w = between(6.5, 9), d = between(6, 7.5), h = r() < 0.35 ? 5.8 : 3.3;
        const cos = Math.cos(ry), sin = Math.sin(ry);
        const at = (lx, lz) => ({ x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos });
        const o = add({ type: "house", x, z, ry, w, d, h, rise: between(1.8, 2.6), wall: Math.floor(r() * 7), roof: Math.floor(r() * 4) });
        const quarter = Math.abs(sin) > 0.5;
        o.box = { x0: x - (quarter ? d : w) / 2, x1: x + (quarter ? d : w) / 2, z0: z - (quarter ? w : d) / 2, z1: z + (quarter ? w : d) / 2, h: h + o.rise };
        reserve(x, z, (quarter ? d : w) + 2, (quarter ? w : d) + 2);
        const front = 13.4 - 7.1;
        paths.push({ ...at(0, (d / 2 + 1.2 + front) / 2), ry, w: 1.2, len: front - d / 2 - 1.2 });
        for (const side of [-1, 1]) add({ type: "fence", ...at(side * 3.0, front), ry, len: 4.2 });
        add({ type: "small", what: "mailbox", ...at(-1.2, front + 0.25), ry });
        for (const lx of [-w / 2 + 0.6, -w / 2 + 1.9, w / 2 - 0.6]) if (r() < 0.8) add({ type: "bush", ...at(lx, d / 2 + 0.6), ry });
        if (r() < 0.7) prop("flowers", ...Object.values(at(-2.6, d / 2 + 1.7)), { ry });
        if (r() < 0.45) {
            const drive = at(w / 2 + 1.6, d / 2 - 0.5);
            paths.push({ ...at(w / 2 + 1.6, (d / 2 - 2.5 + front + 0.6) / 2), ry, w: 2.4, len: front + 3.1 - d / 2 });
            add({ type: "car", ...drive, ry });
        }
        if (r() < 0.6) prop("bin", ...Object.values(at(-w / 2 - 0.7, -d / 2 + 1)), { ry });
    }

    const blocks = {
        home(cx, cz) {
            reserve(cx, cz, 24, 20);
            paths.push({ x: cx, z: 11.4, ry: 0, w: 3, len: 10 });
            paths.push({ x: 38.5, z: 27, ry: Math.PI / 2, w: 5, len: 9 });
            for (const side of [-1, 1]) add({ type: "fence", x: cx + side * 9.5, z: 7.4, ry: 0, len: 15 });
            add({ type: "small", what: "mailbox", x: cx - 2.4, z: 8, ry: Math.PI });
            for (const dx of [-8.5, -6.8, -5.1, 5.1, 6.8, 8.5]) add({ type: "bush", x: cx + dx, z: 15.4 });
            prop("flowers", cx - 5, 11); prop("flowers", cx + 5, 11);
            add({ type: "car", x: 38.5, z: 34, ry: 0 });
            for (let i = 0; i < 9; i++) tree(8.5 + i * 4, 38.5, between(1, 1.3));
            tree(9, 12); tree(40, 12);
        },
        park(cx, cz) {
            water.push({ x: cx + 6, z: cz + 5, rx: 7, rz: 5 }); reserve(cx + 6, cz + 5, 15, 11);
            prop("fountain", cx - 5, cz - 5, { size: [4.6, 1, 4.6] });
            prop("gazebo", cx - 9, cz + 9, { size: [0.1, 0.1, 0.1] }); reserve(cx - 9, cz + 9, 6, 6);
            paths.push({ x: cx - 5, z: cz, ry: 0, w: 2.2, len: 35 }, { x: cx, z: cz - 5, ry: Math.PI / 2, w: 2.2, len: 35 });
            for (const [dx, dz, ry] of [[-9, -5, Math.PI / 2], [-1, -5, -Math.PI / 2], [-5, -9, 0], [-7.2, 3, Math.PI / 2], [-7.2, -13, Math.PI / 2]]) add({ type: "small", what: "bench", x: cx + dx, z: cz + dz, ry });
            for (let i = 0; i < 16; i++) prop("flowers", cx + between(-15, 15), cz + between(-15, 15));
            for (let i = 0; i < 60; i++) { const x = cx + between(-16, 16), z = cz + between(-16, 16); if (free(x, z, 1) && Math.abs(x - cx + 5) > 2.5 && Math.abs(z - cz + 5) > 2.5) tree(x, z); }
            prop("statue", cx + 8, cz - 10, { size: [1.6, 3.4, 1.6] });
        },
        plaza(cx, cz) {
            paths.push({ x: cx, z: cz, ry: 0, w: 34, len: 34 });
            prop("clock", cx, cz, { size: [4, 16, 4] });
            for (let i = 0; i < 4; i++) for (const side of [-1, 1]) prop("stall", cx - 10.5 + i * 7, cz + side * 11, { size: [3, 2.6, 2], ry: side > 0 ? Math.PI : 0, tint: i });
            for (const dx of [-12, 12]) for (const dz of [-3, 3]) { add({ type: "small", what: "bench", x: cx + dx, z: cz + dz, ry: dx > 0 ? -Math.PI / 2 : Math.PI / 2 }); prop("planter", cx + dx * 0.55, cz + dz * 1.6); }
            for (const dx of [-15, 15]) for (const dz of [-15, 15]) tree(cx + dx, cz + dz, 1.2, 1);
        },
        market(cx, cz) {
            const names = ["FIRIN", "KAFE", "KİTAPÇI", "ELEKTRONİK", "MANAV", "OYUNCAK", "BERBER", "ECZANE"];
            for (let i = 0; i < 8; i++) {
                const side = i < 4 ? -1 : 1, x = cx - 12 + (i % 4) * 8, z = cz + side * 11.5;
                const o = prop("shop", x, z, { size: [7.6, 4.6, 6.5], ry: side > 0 ? 0 : Math.PI, tint: i });
                signs.push({ owner: o, text: names[i], x, y: 3.55, z: z + side * 3.4, ry: o.ry });
            }
            paths.push({ x: cx, z: cz, ry: 0, w: 34, len: 16 });
            for (let i = 0; i < 4; i++) { prop("table", cx - 11 + i * 7.3, cz + between(-3, 3)); prop("planter", cx - 7.5 + i * 7.3, cz); }
        },
        playground(cx, cz) {
            paths.push({ x: cx, z: cz, ry: 0, w: 24, len: 24 });
            prop("swing", cx - 6, cz - 5); prop("slide", cx + 6, cz - 4, { size: [1.4, 2.4, 4] }); prop("sandbox", cx - 5, cz + 6); prop("swing", cx + 6, cz + 6, { ry: Math.PI / 2 });
            for (let i = -15; i <= 15; i += 6) { tree(cx + i, cz - 15.5); tree(cx + i, cz + 15.5); }
            for (const dz of [-8, 0, 8]) add({ type: "small", what: "bench", x: cx - 13.5, z: cz + dz, ry: Math.PI / 2 });
        },
        station(cx, cz) {
            paths.push({ x: cx, z: cz, ry: 0, w: 32, len: 28 });
            prop("canopy", cx, cz - 4);
            for (const dx of [-5, 0, 5]) prop("pump", cx + dx, cz - 4, { size: [0.7, 1.7, 1.1] });
            const o = prop("shop", cx, cz + 10, { size: [10, 4.6, 6], tint: 5, ry: Math.PI });
            signs.push({ owner: o, text: "BENZİNLİK", x: cx, y: 3.55, z: cz + 6.85, ry: Math.PI });
            add({ type: "car", x: cx - 2.5, z: cz - 4, ry: 0 }); add({ type: "car", x: cx + 2.5, z: cz - 4, ry: Math.PI });
            prop("billboard", cx - 13, cz + 10);
        },
        flats(cx, cz) {
            for (const [dx, dz] of [[-8.5, -8.5], [8.5, -8.5], [-8.5, 8.5], [8.5, 8.5]]) {
                const floors = 3 + Math.floor(r() * 4);
                prop("flats", cx + dx, cz + dz, { size: [11, floors * 2.8 + 0.4, 9], floors, tint: Math.floor(r() * 5), ry: dz > 0 ? 0 : Math.PI });
            }
            paths.push({ x: cx, z: cz, ry: 0, w: 4, len: 35 });
            for (const dz of [-14, -5, 5, 14]) { prop("planter", cx, cz + dz); tree(cx + 16, cz + dz, 1); }
        },
        houses(cx, cz) {
            for (const side of [-1, 1]) for (const dz of [-8.5, 8.5]) plot(cx + side * 10.6, cz + dz, side > 0 ? Math.PI / 2 : -Math.PI / 2);
            for (let i = 0; i < 14; i++) { const x = cx + between(-6, 6), z = cz + between(-16, 16); if (free(x, z, 0.5) && !things.some(t => t.type === "tree" && Math.hypot(t.x - x, t.z - z) < 3.4)) tree(x, z); }
            if (r() < 0.6) { water.push({ x: cx, z: cz + between(-4, 4), rx: 2.4, rz: 1.8, pool: true }); reserve(cx, cz, 6, 5); }
            if (r() < 0.7) prop("table", cx + between(-3, 3), cz + between(-14, 14));
        }
    };
    for (const cx of [-72, -24, 24, 72]) for (const cz of [-72, -24, 24, 72]) blocks[SPECIAL[cx + "," + cz] || "houses"](cx, cz);

    // houses facing the outermost roads from outside
    for (const c of [-96, 96]) for (let t = -84; t <= 84; t += 16) {
        if (ROADS.some(o => Math.abs(t - o) < 11)) continue;
        const out = c + Math.sign(c) * 13.4;
        plot(out, t, c > 0 ? -Math.PI / 2 : Math.PI / 2);
        if (!(c > 0 && Math.abs(t) < 45)) plot(t, out, c > 0 ? Math.PI : 0);
    }
    // farm to the north of the last road, lake to the south-west
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) prop("field", -44 + i * 24, 128 + j * 18, { tint: (i + j) % 3 }), reserve(-44 + i * 24, 128 + j * 18, 21, 15);
    prop("barn", 62, 130, { size: [10, 6.5, 13] }); prop("silo", 73, 128, { size: [4, 11, 4] });
    for (let i = 0; i < 14; i++) prop("hay", 56 + r() * 26, 142 + r() * 18);
    for (const [x, z] of [[-78, 135], [-100, 152], [100, 140]]) { prop("mill", x, z, { size: [4, 11, 4] }); mills.push({ x, y: 10.4, z: z - 2.6 }); }
    water.push({ x: -137, z: -135, rx: 24, rz: 19 }); reserve(-137, -135, 50, 40);
    for (let i = 0; i < 26; i++) prop("rock", -137 + Math.cos(i) * (25 + r() * 3), -135 + Math.sin(i) * (20 + r() * 3));

    // street furniture
    for (const c of ROADS) for (let t = -LIMIT + 9; t < LIMIT - 4; t += 16) {
        if (ROADS.some(o => Math.abs(t - o) < ROAD / 2 + WALK + 1)) continue;
        add({ type: "lamp", x: c + ROAD / 2 + WALK - 0.4, z: t });
        add({ type: "lamp", x: t + 7, z: c - ROAD / 2 - WALK + 0.4 });
        if (r() < 0.3) add({ type: "small", what: "hydrant", x: c - ROAD / 2 - 0.6, z: t + 3, ry: 0 });
        if (r() < 0.2) prop("bin", c - ROAD / 2 - WALK + 0.4, t - 4);
        if (r() < 0.08) prop("busstop", c - ROAD / 2 - WALK + 0.7, t + 5, { ry: Math.PI / 2 });
    }
    for (const c of ROADS) for (const o of ROADS) {       // signs at the crossings
        prop("sign", c + 6, o + 6, { tint: 0 });
        prop("sign", c - 6, o - 6, { tint: 1, ry: Math.PI });
    }
    for (let z = -150; z <= 150; z += 25) prop("pole", -112 - 14, z);

    // woods everywhere else
    for (let i = 0, count = 0; i < 9000 && count < 620; i++) {
        const x = between(-LIMIT - 25, LIMIT + 25), z = between(-LIMIT - 25, LIMIT + 25);
        if (Math.max(Math.abs(x), Math.abs(z)) < 122 || !free(x, z, 2) || things.some(t => t.type === "tree" && Math.hypot(t.x - x, t.z - z) < 3.4)) continue;
        tree(x, z, between(0.9, 1.7), r() < 0.6 ? 3 : Math.floor(r() * 3));
        count++;
    }
    for (const o of things) {                  // what you can bump into
        if (o.type === "tree") o.circle = { x: o.x, z: o.z, r: 0.3 * o.s, h: 4.6 * o.s };
        if (o.type === "lamp") o.circle = { x: o.x, z: o.z, r: 0.12, h: 4.2 };
        if (o.kind === "pole" || o.kind === "sign") o.circle = { x: o.x, z: o.z, r: 0.14, h: o.kind === "pole" ? 8 : 2.4 };
        if (o.type === "car") { const q = Math.abs(Math.sin(o.ry)) > 0.5; o.box = { x0: o.x - (q ? 1.95 : 0.9), x1: o.x + (q ? 1.95 : 0.9), z0: o.z - (q ? 0.9 : 1.95), z1: o.z + (q ? 0.9 : 1.95), h: 1.2 }; }
    }
    return { things, paths, water, signs, mills, free, onRoad };
}
