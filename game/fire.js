// Fire and smoke particles, and the dragon's breath with its fuel.
import * as THREE from "three";

// a pool of soft round particles with their own size, colour and life
function pool(scene, count, blending, colors) {
    const position = new Float32Array(count * 3), size = new Float32Array(count), color = new Float32Array(count * 4);
    const items = Array.from({ length: count }, () => ({ age: 1, life: 1, v: new THREE.Vector3(), from: 1, to: 1 }));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
    geometry.setAttribute("size", new THREE.BufferAttribute(size, 1));
    geometry.setAttribute("tint", new THREE.BufferAttribute(color, 4));
    const material = new THREE.ShaderMaterial({
        uniforms: { uScale: { value: 500 } },
        vertexShader: `attribute float size; attribute vec4 tint; uniform float uScale; varying vec4 vTint;
            void main() { vTint = tint; vec4 mv = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = min(size * uScale / -mv.z, 420.0); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying vec4 vTint;
            void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.1, d);
                gl_FragColor = vec4(vTint.rgb, vTint.a * a); }`,
        transparent: true, depthWrite: false, blending
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);
    const stops = colors.map(c => ({ c: new THREE.Color(c[0]), a: c[1] })), mixed = new THREE.Color();
    let next = 0;
    return {
        material,
        emit(at, velocity, life, from, to) {
            const p = items[next];
            position.set([at.x, at.y, at.z], next * 3);
            p.v.copy(velocity); p.age = 0; p.life = life; p.from = from; p.to = to;
            next = (next + 1) % count;
        },
        update(dt, rise) {
            items.forEach((p, i) => {
                if (p.age >= p.life) { size[i] = 0; return; }
                p.age += dt;
                const t = Math.min(1, p.age / p.life), x = t * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(x)), f = x - k;
                p.v.y += rise * dt;
                p.v.multiplyScalar(Math.exp(-0.9 * dt));
                position[i * 3] += p.v.x * dt;
                position[i * 3 + 1] = Math.max(0.1, position[i * 3 + 1] + p.v.y * dt);
                position[i * 3 + 2] += p.v.z * dt;
                size[i] = p.from + (p.to - p.from) * t;
                mixed.copy(stops[k].c).lerp(stops[k + 1].c, f);
                color.set([mixed.r, mixed.g, mixed.b, stops[k].a + (stops[k + 1].a - stops[k].a) * f], i * 4);
            });
            for (const name of ["position", "size", "tint"]) geometry.attributes[name].needsUpdate = true;
        }
    };
}

const RANGE = 34, FULL = 100, DRAIN = 26, REFILL = 13;

export function createFire(scene, world) {
    const flame = pool(scene, 1400, THREE.AdditiveBlending, [[0xfff4c0, 0.9], [0xffa31a, 0.85], [0xe8400a, 0.6], [0x7a1202, 0]]);
    const smoke = pool(scene, 450, THREE.NormalBlending, [[0x2a2420, 0], [0x35302c, 0.5], [0x5a5550, 0.3], [0x77736e, 0]]);
    const light = new THREE.PointLight(0xff7a18, 0, 40, 1.3);
    scene.add(light);
    const at = new THREE.Vector3(), v = new THREE.Vector3(), jitter = () => Math.random() - 0.5;
    let fuel = FULL, rest = 0, empty = false, tick = 0, emberTick = 0;

    return {
        get fuel() { return fuel; },
        get empty() { return empty; },
        setScale(height) { flame.material.uniforms.uScale.value = smoke.material.uniforms.uScale.value = height; },
        refill() { fuel = FULL; empty = false; },
        // one puff of thruster flame, or of dust
        jet(from, velocity) {
            flame.emit(from, velocity, 0.12 + Math.random() * 0.1, 0.34, 0.08);
            if (Math.random() < 0.08) smoke.emit(from, v.copy(velocity).multiplyScalar(0.18), 1.4, 0.3, 1.8);
        },
        dust(where, amount) {
            for (let i = 0; i < amount; i++) {
                const a = Math.random() * 6.283;
                v.set(Math.cos(a) * (2 + Math.random() * 4), Math.random() * 1.2, Math.sin(a) * (2 + Math.random() * 4));
                smoke.emit(at.set(where.x, where.y + 0.2, where.z), v, 1 + Math.random(), 0.5, 2.6);
            }
        },
        // wants: the player is holding the fire key. mouth/direction are only needed then. Returns true while breathing.
        update(dt, wants, mouth, direction, power = 1) {
            if (empty && fuel >= 25) empty = false;
            const on = wants && !empty && fuel > 0;
            let reach = 0;
            if (on) {
                fuel = Math.max(0, fuel - DRAIN * dt);
                if (!fuel) empty = true;
                rest = 0.8;
                for (reach = 1; reach < RANGE * power; reach += 1) if (world.solidAt(at.copy(mouth).addScaledVector(direction, reach))) break;
                for (let i = 0, n = Math.ceil(dt * 520); i < n; i++) {
                    const speed = (34 + Math.random() * 10) * power;
                    v.set(direction.x + jitter() * 0.17, direction.y + jitter() * 0.17, direction.z + jitter() * 0.17).multiplyScalar(speed);
                    flame.emit(at.copy(mouth).addScaledVector(direction, Math.random() * speed * dt), v, Math.min(reach / speed * 1.5, 1.05) * (0.8 + Math.random() * 0.35), 0.35 * power * power, 3.2 * power * power);
                }
                tick -= dt;
                if (tick <= 0) {                      // damage ten times a second, along the stream
                    tick = 0.1;
                    const hit = new Set();
                    for (let s = 2; s <= reach + 0.5; s += 2) world.burn(at.copy(mouth).addScaledVector(direction, Math.min(s, reach)), 0.8 + s * 0.09, 7 * power, hit);
                    at.copy(mouth).addScaledVector(direction, reach);
                    if (at.y < 0.8) world.scorch(at.x + jitter() * 2, at.z + jitter() * 2, 1.4 + Math.random() * 1.6);
                    v.set(jitter() * 2, 2 + Math.random() * 2, jitter() * 2);
                    smoke.emit(at, v, 1.8, 1.5, 5);
                }
                light.position.copy(mouth).addScaledVector(direction, Math.max(1, reach - 3));
            } else {
                rest -= dt;
                if (rest <= 0) fuel = Math.min(FULL, fuel + REFILL * dt);
            }
            light.intensity = on ? 70 + Math.random() * 40 : Math.max(0, light.intensity - dt * 300);

            emberTick -= dt;
            const burning = world.tick(dt);
            if (emberTick <= 0) {                     // flames and smoke over whatever is still burning
                emberTick = 0.07;
                for (const b of burning.slice(-24)) {
                    at.set(b.x + jitter() * b.spread * 1.6, b.y * (0.55 + Math.random() * 0.5), b.z + jitter() * b.spread * 1.6);
                    v.set(jitter(), 1.5 + Math.random() * 2, jitter());
                    flame.emit(at, v, 0.5 + Math.random() * 0.5, 1.3 * b.strength + 0.3, 0.4);
                    if (Math.random() < 0.3) smoke.emit(at.setY(at.y + 0.8), v.multiplyScalar(0.8), 2.6, 1.2, 5.5);
                }
            }
            flame.update(dt, 2.5);
            smoke.update(dt, 1.2);
            return on;
        }
    };
}
