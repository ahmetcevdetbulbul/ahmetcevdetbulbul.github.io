// What moves on its own: the sky, clouds, birds, windmill sails and the traffic.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ROADS, LIMIT, random } from "./town.js";

export function createLife(scene, world, fire) {
    const r = random(31), lambert = color => new THREE.MeshLambertMaterial({ color });

    const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 24, 12), new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { uHaze: { value: scene.fog.color } },
        vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `uniform vec3 uHaze; varying vec3 vDir; void main() {
            float h = normalize(vDir).y; vec3 c = mix(uHaze, vec3(0.12, 0.32, 0.74), smoothstep(0.02, 0.6, h));
            float sun = pow(max(dot(normalize(vDir), normalize(vec3(30.0, 50.0, 20.0))), 0.0), 300.0);
            gl_FragColor = vec4(c + vec3(1.0, 0.9, 0.6) * sun, 1.0); #include <colorspace_fragment> }`.replace("#include <colorspace_fragment>", "\n#include <colorspace_fragment>\n")
    }));
    sky.renderOrder = -1;
    scene.add(sky);

    const puffs = [];
    for (let i = 0; i < 34; i++) {
        const x = (r() - 0.5) * 650, z = (r() - 0.5) * 650, y = 95 + r() * 45;
        for (let k = 0; k < 6; k++) puffs.push(new THREE.IcosahedronGeometry(6 + r() * 8, 1).scale(1.3, 0.55, 1).translate(x + (k - 2.5) * 7 + r() * 5, y + r() * 4, z + (r() - 0.5) * 12));
    }
    const clouds = new THREE.Mesh(mergeGeometries(puffs), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false }));
    scene.add(clouds);

    const wing = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.18, 0, 0, -0.18, 0.75, 0, -0.1], 3));
    const birdMaterial = new THREE.MeshBasicMaterial({ color: 0x2b2f36, side: THREE.DoubleSide });
    const birds = Array.from({ length: 27 }, (_, i) => {
        const bird = new THREE.Group(), left = new THREE.Mesh(wing, birdMaterial), right = new THREE.Mesh(wing, birdMaterial);
        right.scale.x = -1;
        bird.add(left, right);
        scene.add(bird);
        const flock = Math.floor(i / 9);
        return { bird, left, right, cx: [-20, 90, -100][flock], cz: [10, -60, 100][flock], radius: 22 + (i % 9) * 1.6, y: 24 + flock * 5 + (i % 3), phase: i * 0.13 + flock * 2, flap: r() * 6 };
    });

    const sails = world.mills.map(m => {
        const group = new THREE.Group();
        group.position.set(m.x, m.y, m.z);
        for (let k = 0; k < 4; k++) {
            const arm = new THREE.Group();
            const spar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 6, 0.1), lambert(0x5a3b28));
            const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.6, 0.04), lambert(0xf1ead8));
            spar.position.y = 3;
            cloth.position.set(0.65, 3.4, 0);
            arm.add(spar, cloth);
            arm.rotation.z = k * Math.PI / 2;
            group.add(arm);
        }
        scene.add(group);
        return group;
    });

    /* ---------- traffic ---------- */
    // one mesh per car, its colours baked in
    function shell(paint, glass, tyre, lamp, tail) {
        const parts = [], color = new THREE.Color();
        const add = (g, c, x, y, z, sx = 1, sy = 1, sz = 1) => {
            const n = g.toNonIndexed().scale(sx, sy, sz).translate(x, y, z);
            color.set(c);
            n.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n.attributes.position.count }, () => color.toArray()).flat(), 3));
            parts.push(n);
        };
        const box = new THREE.BoxGeometry(1, 1, 1), wheel = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 10).rotateZ(Math.PI / 2);
        add(box, paint, 0, 0.66, 0, 1.75, 0.55, 3.9);
        add(box, glass, 0, 1.1, -0.25, 1.62, 0.36, 1.9);
        add(box, paint, 0, 1.32, -0.3, 1.66, 0.1, 1.8);
        for (const x of [-0.8, 0.8]) for (const z of [-1.16, -0.25, 0.66]) add(box, paint, x, 1.1, z, 0.09, 0.36, 0.1);
        for (const x of [-0.88, 0.88]) for (const z of [-1.25, 1.25]) add(wheel, tyre, x, 0.36, z);
        for (const x of [-0.6, 0.6]) { add(box, lamp, x, 0.72, 1.96, 0.35, 0.15, 0.04); add(box, tail, x, 0.72, -1.96, 0.35, 0.13, 0.04); }
        return mergeGeometries(parts);
    }
    const shells = [0xc0392b, 0x2766b0, 0xe8e8e8, 0x2b2f36, 0xe0a526, 0x2f8f6b].map(p => shell(p, 0x6f98b8, 0x17181b, 0xfff3c4, 0xc22b1f));
    const wreck = shell(0x1d1916, 0x0f0d0c, 0x12100f, 0x24201c, 0x24201c), paintwork = new THREE.MeshLambertMaterial({ vertexColors: true });
    const cars = Array.from({ length: 24 }, (_, i) => {
        const group = new THREE.Mesh(shells[i % 6], paintwork);
        group.castShadow = true;
        scene.add(group);
        const vertical = i % 2 === 0, road = ROADS[i % 5], dir = i % 4 < 2 ? 1 : -1;
        return { group, vertical, road, dir, start: -LIMIT + r() * LIMIT * 2, at: 0, speed: 6 + r() * 4, v: 0, damage: 0 };
    });
    cars.forEach(c => c.at = c.start);
    const spot = car => car.vertical ? [car.road - car.dir * 2, car.at] : [car.at, car.road + car.dir * 2];
    function char(car) {
        if (car.damage < 30) return;
        car.group.geometry = wreck;
        car.group.rotation.z = 0.06;
    }
    world.onBurn.push((p, radius, amount, hit) => {
        for (const car of cars) {
            const [x, z] = spot(car);
            if (hit.has(car) || p.y - radius > 1.4 || Math.hypot(p.x - x, p.z - z) > radius + 1.8) continue;
            hit.add(car);
            car.damage += amount;
            char(car);
        }
    });

    let time = 0, smokeTick = 0;
    return {
        cars,
        update(dt, player) {
            time += dt;
            sky.position.set(player.x, 0, player.z);
            clouds.position.x = (time * 1.2) % 200 - 100;
            for (const b of birds) {
                const a = time * 0.22 + b.phase;
                b.bird.position.set(b.cx + Math.cos(a) * b.radius, b.y + Math.sin(a * 3 + b.flap) * 0.8, b.cz + Math.sin(a) * b.radius);
                b.bird.rotation.y = -a;
                const flap = Math.sin(time * 8 + b.flap) * 0.55;
                b.left.rotation.z = flap;
                b.right.rotation.z = -flap;
            }
            for (const sail of sails) sail.rotation.z += dt * 0.6;
            smokeTick -= dt;
            for (const car of cars) {
                const [x, z] = spot(car);
                const dx = player.x - x, dz = player.z - z;
                const ahead = (car.vertical ? dz : dx) * car.dir, across = Math.abs(car.vertical ? dx : dz);
                const blocked = player.y < 3 && across < 2.6 && ahead > 0 && ahead < 9
                    || cars.some(o => o !== car && o.vertical === car.vertical && o.road === car.road && o.dir === car.dir && (o.at - car.at) * car.dir > 0 && (o.at - car.at) * car.dir < 7);
                const wanted = car.damage >= 30 || blocked ? 0 : car.speed;
                car.v += (wanted - car.v) * (1 - Math.exp(-4 * dt));
                car.at += car.v * car.dir * dt;
                if (car.at > LIMIT) car.at = -LIMIT;
                if (car.at < -LIMIT) car.at = LIMIT;
                const [nx, nz] = spot(car);
                car.group.position.set(nx, 0, nz);
                car.group.rotation.y = car.vertical ? (car.dir > 0 ? 0 : Math.PI) : car.dir * Math.PI / 2;
                car.group.visible = Math.hypot(nx - player.x, nz - player.z) < 150;
                if (car.damage >= 30 && smokeTick <= 0 && car.group.visible) fire.dust({ x: nx, y: 0.9, z: nz }, 1);
            }
            if (smokeTick <= 0) smokeTick = 0.5;
        },
        reset() {
            cars.forEach((car, i) => {
                car.damage = 0;
                car.group.geometry = shells[i % 6];
                car.group.rotation.z = 0;
            });
        }
    };
}
