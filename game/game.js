// Third-person walk around the town.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { buildWorld, collide, floorAt, ceilingAt, LIMIT } from "./world.js";
import { createSuit } from "./suit.js";
import { createLife } from "./life.js";
import { createTouch, touchDevice } from "./touch.js";
import { decorate } from "./shaders.js";
import { createFire } from "./fire.js";

const WALK_SPEED = 1.6, RUN_SPEED = 4.8, GRAVITY = 12, JUMP_SPEED = 4.2;
const DRAGON = { walk: 3.4, fly: 16, fast: 30, climb: 8, sink: 3.5, ceiling: 70, radius: 1.6 };
const MORPH_TIME = 1.8, FALL_LIMIT = 30;
const loading = document.getElementById("loading");

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, touchDevice ? 1.5 : 2));      // phones have more dots than power
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fcbee);
scene.fog = new THREE.Fog(0x9fcbee, 70, 150);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 700);
scene.add(new THREE.HemisphereLight(0xdcecff, 0x6b7a55, 1.7));
const sun = new THREE.DirectionalLight(0xfff0d8, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(touchDevice ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const world = buildWorld(scene);
const fire = createFire(scene, world);
let mouseFire = false, jaw = null, head = null, jawOpen = 0;
const jawRest = new THREE.Quaternion();
const life = createLife(scene, world, fire);
const home = world.home;

const player = new THREE.Group();
player.position.set(24, 0, 9);
player.rotation.y = 0;
scene.add(player);

/* ---------- character ---------- */
let mixer = null, current = "", vy = 0;
const actions = {}, velocity = new THREE.Vector3();

function play(name, fade = 0.2) {
    if (name === current) return;
    // the body and the suit move together; hover and fly exist only for the suit
    for (const set of [actions, suit.actions]) {
        const next = set[name] || (set === actions ? actions.jump : null);
        if (!next) continue;
        const before = set[current] || (set === actions && current ? actions.jump : null);
        if (next !== before) {
            next.reset().fadeIn(fade).play();
            if (before) before.fadeOut(fade);
        }
    }
    current = name;
}

/* ---------- dragon ---------- */
const dragonBody = new THREE.Group();       // tilts in flight
const human = new THREE.Group();
dragonBody.visible = false;
player.add(human, dragonBody);
const suit = createSuit(scene, renderer, human, home.stand);
let dragonMixer = null, dragonCurrent = "", isDragon = false, morph = 1;
const dragonActions = {};
const shape = { human: { uGone: { value: 0 }, uCenter: { value: new THREE.Vector3() } }, dragon: { uGone: { value: 0 }, uCenter: { value: new THREE.Vector3() } } };
function playDragon(name, fade = 0.35) {
    if (name === dragonCurrent) return;
    dragonActions[name].reset().fadeIn(fade).play();
    if (dragonActions[dragonCurrent]) dragonActions[dragonCurrent].fadeOut(fade);
    dragonCurrent = name;
}
new GLTFLoader().load("game/assets/dragon.glb", gltf => {
    gltf.scene.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.frustumCulled = false;
        o.material.side = THREE.DoubleSide;      // the wing membrane is a single sheet
        const name = o.material.name;
        decorate(o.material, shape.dragon, name === "scales" ? "scales" : name === "membrane" ? "veins" : "plain");
    });
    dragonBody.add(gltf.scene);
    head = gltf.scene.getObjectByName("head");
    jaw = gltf.scene.getObjectByName("jaw");
    jawRest.copy(jaw.quaternion);
    dragonMixer = new THREE.AnimationMixer(gltf.scene);
    for (const clip of gltf.animations) dragonActions[clip.name] = dragonMixer.clipAction(clip);
    playDragon("idle", 0);
}, undefined, error => console.error(error));

// changing shape: one body burns away while the other forms in its place, inside a swirl of embers
const SPARKS = 320;
const seeds = Array.from({ length: SPARKS }, () => ({ a: Math.random() * 6.283, h: Math.random(), r: 0.4 + Math.random(), s: 3 + Math.random() * 5 }));
const sparkGeometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
const glow = document.createElement("canvas");
glow.width = glow.height = 64;
const paint = glow.getContext("2d"), gradient = paint.createRadialGradient(32, 32, 0, 32, 32, 32);
gradient.addColorStop(0, "#fff"); gradient.addColorStop(0.25, "#ffd27a"); gradient.addColorStop(1, "rgba(255,90,0,0)");
paint.fillStyle = gradient;
paint.fillRect(0, 0, 64, 64);
const glowTexture = new THREE.CanvasTexture(glow);
const sparks = new THREE.Points(sparkGeometry, new THREE.PointsMaterial({ map: glowTexture, size: 0.17, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
const flash = new THREE.PointLight(0xff9a2a, 0, 45, 1.4);
sparks.frustumCulled = false;
sparks.visible = false;
scene.add(sparks, flash);

function transform() {
    if (!mixer || !dragonMixer || morph < 1) return;
    if (!isDragon && home.inside(player.position)) return say("Ejderhaya evin içinde dönüşemezsin, dışarı çık.");
    if (suit.on || suit.progress) { suit.wear(false, true); human.rotation.set(0, 0, 0); human.position.set(0, 0, 0); current = ""; play("idle", 0); }
    isDragon = !isDragon;
    morph = 0;
    human.visible = dragonBody.visible = true;
    jumpQueued = false;
    if (isDragon) {
        playDragon("fly", 0);
        distance = 15;
        pitch = 0.22;
    } else {
        current = "";
        play("idle", 0);
        distance = 4.6;
        vy = Math.min(vy, 0);
    }
    updateHelp();
}

function updateEffects(dt) {
    if (morph >= 1) return;
    morph = Math.min(1, morph + dt / MORPH_TIME);
    const t = morph, ease = t * t * (3 - 2 * t);
    const center = player.position;
    shape.human.uCenter.value.copy(center);
    shape.dragon.uCenter.value.copy(center);
    const coming = THREE.MathUtils.clamp((ease - 0.25) / 0.75, 0, 1), going = THREE.MathUtils.clamp(ease / 0.75, 0, 1);
    shape[isDragon ? "dragon" : "human"].uGone.value = 1 - coming;
    shape[isDragon ? "human" : "dragon"].uGone.value = going;
    dragonBody.scale.setScalar(isDragon ? 0.3 + 0.7 * ease : 1 - 0.7 * ease);
    human.scale.setScalar(isDragon ? 1 + 0.5 * ease : 1.5 - 0.5 * ease);

    const wave = Math.sin(Math.PI * t), p = sparkGeometry.attributes.position;
    seeds.forEach((e, i) => {
        const angle = e.a + t * e.s * 2.2, radius = (0.3 + 3.4 * wave) * e.r;
        p.setXYZ(i, center.x + Math.cos(angle) * radius, center.y + ((e.h * 5 + t * 3) % 5) * (0.4 + 0.6 * ease), center.z + Math.sin(angle) * radius);
    });
    p.needsUpdate = true;
    sparks.visible = true;
    sparks.material.opacity = Math.min(1, wave * 2);
    flash.position.set(center.x, center.y + 2, center.z);
    flash.intensity = wave * wave * 14;

    if (morph === 1) {                          // done: only one body remains
        sparks.visible = false;
        flash.intensity = 0;
        shape.human.uGone.value = shape.dragon.uGone.value = 0;
        human.visible = !isDragon;
        dragonBody.visible = isDragon;
        dragonBody.rotation.set(0, 0, 0);
        human.scale.setScalar(1);
        dragonBody.scale.setScalar(1);
    }
}

function updateHelp() {
    document.getElementById("helpHuman").hidden = isDragon || suit.on;
    document.getElementById("helpDragon").hidden = !isDragon;
    document.getElementById("helpSuit").hidden = !suit.on;
    document.body.dataset.mode = isDragon ? "dragon" : suit.on ? "suit" : "human";     // which buttons a phone shows
}

const promptBox = document.getElementById("prompt");
let message = "", messageTime = 0, shake = 0;
function say(text) { message = text; messageTime = 2.5; }

const nearStand = () => Math.hypot(player.position.x - home.stand.x, player.position.z - home.stand.z) < 2.4 && player.position.y < 1;
function toggleSuit() {
    if (!mixer || !suit.ready || isDragon || morph < 1) return;
    if (suit.on) {
        if (player.position.y > floorAt(world, player.position) + 0.1) return say("Zırhı çıkarmak için önce in.");
        suit.wear(false);
    } else {
        if (!nearStand()) return say("Zırh laboratuvarda, standının yanında giyilir.");
        player.position.set(home.stand.x, 0, home.stand.z);
        player.rotation.y = Math.PI;
        velocity.set(0, 0, 0);
        current = "";
        play("idle", 0);
        suit.wear(true);
        distance = Math.min(distance, 3.6);
    }
    updateHelp();
}

new GLTFLoader().load("game/assets/player.glb", gltf => {
    gltf.scene.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.frustumCulled = false;                       // skinned bounds do not follow the animation
        // the export marks most materials see-through; only hair-like ones need cut-outs
        const m = o.material, cutout = /short02|eyebrow|eyelashes|low-poly/.test(m.name);
        m.transparent = false;
        m.depthWrite = true;
        m.alphaTest = cutout ? 0.4 : 0;
        if (/short02|lockhair|eyebrow|eyelashes/.test(m.name)) m.side = THREE.DoubleSide;
        decorate(m, shape.human);
    });
    human.add(gltf.scene);
    mixer = new THREE.AnimationMixer(gltf.scene);
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
    actions.jump.setLoop(THREE.LoopOnce);
    actions.jump.clampWhenFinished = true;
    play("idle", 0);
    loading.remove();
}, e => {
    if (e.total) loading.textContent = `Yükleniyor… %${Math.round(100 * e.loaded / e.total)}`;
}, error => {
    console.error(error);
    loading.textContent = "Karakter yüklenemedi. Sayfayı yenilemeyi dene.";
});

/* ---------- input ---------- */
const keys = new Set();
let yaw = Math.PI, pitch = 0.28, distance = 6, jumpQueued = false;
addEventListener("keydown", e => {
    if (e.code === "Space") { e.preventDefault(); if (!e.repeat) jumpQueued = true; }
    if (e.code.startsWith("Arrow")) e.preventDefault();
    if (e.code === "KeyE" && !e.repeat) transform();
    if (e.code === "KeyQ" && !e.repeat) toggleSuit();
    keys.add(e.code);
});
addEventListener("keyup", e => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
const canvas = renderer.domElement;
function look(dx, dy) {
    yaw -= dx * 0.0032;
    pitch = THREE.MathUtils.clamp(pitch + dy * 0.0028, -0.9, 1.3);
}
canvas.addEventListener("pointerdown", e => {
    if (document.pointerLockElement) { if (e.button === 0) mouseFire = true; return; }   // already captured
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === "mouse") canvas.requestPointerLock()?.catch?.(() => {});
});
addEventListener("pointerup", e => { if (e.button === 0) mouseFire = false; });
addEventListener("blur", () => { mouseFire = false; });
const fingers = new Map();                  // where each finger was, as touch events report no movement everywhere
canvas.addEventListener("pointermove", e => {
    if (document.pointerLockElement !== canvas && !canvas.hasPointerCapture(e.pointerId)) return;
    if (e.pointerType === "mouse") return look(e.movementX, e.movementY);
    const last = fingers.get(e.pointerId);
    if (last) look((e.clientX - last[0]) * 1.6, (e.clientY - last[1]) * 1.6);
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, e => fingers.delete(e.pointerId));
createTouch();
canvas.addEventListener("wheel", e => {
    e.preventDefault();
    distance = THREE.MathUtils.clamp(distance * (1 + Math.sign(e.deltaY) * 0.12), isDragon ? 7 : 2, isDragon ? 40 : 14);
}, { passive: false });
addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    sizeParticles();
});
function sizeParticles() { fire.setScale(renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))); }
sizeParticles();

/* ---------- each frame ---------- */
const down = (...codes) => codes.some(c => keys.has(c));

function movePlayer(dt) {
    const forward = (down("KeyW", "ArrowUp") ? 1 : 0) - (down("KeyS", "ArrowDown") ? 1 : 0);
    const side = (down("KeyD", "ArrowRight") ? 1 : 0) - (down("KeyA", "ArrowLeft") ? 1 : 0);
    const moving = forward || side;
    const running = down("ShiftLeft", "ShiftRight");
    let floor = floorAt(world, player.position);
    const grounded = player.position.y <= floor + 0.001;
    const falling = !grounded && player.position.y > floor + 2.5;

    if (grounded) {                       // no steering in mid air
        const wanted = new THREE.Vector3(side, 0, -forward);
        if (moving) wanted.normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw).multiplyScalar(running ? RUN_SPEED : WALK_SPEED);
        velocity.lerp(wanted, 1 - Math.exp(-10 * dt));
        if (jumpQueued) {
            vy = JUMP_SPEED;
            play("jump", 0.08);
            actions.jump.time = 0.22;     // skip most of the crouch: we are already leaving the ground
            actions.jump.timeScale = 0.95;
        }
    }
    jumpQueued = false;

    if (vy || !grounded) {
        vy = Math.max(-FALL_LIMIT, vy - GRAVITY * dt);
        const before = player.position.y;
        player.position.y += vy * dt;
        floor = floorAt(world, { x: player.position.x, y: before, z: player.position.z });
        if (player.position.y <= floor) { player.position.y = floor; vy = 0; }
    }
    player.position.addScaledVector(velocity, dt);
    collide(world, player.position, 0.35);

    if (moving && velocity.lengthSq() > 0.04) {
        const goal = Math.atan2(velocity.x, velocity.z);
        const turn = Math.atan2(Math.sin(goal - player.rotation.y), Math.cos(goal - player.rotation.y));
        player.rotation.y += turn * (1 - Math.exp(-12 * dt));
    }
    if (falling && (vy < -5 || current !== "jump")) {          // hold the airborne pose while dropping
        play("jump", 0.25);
        actions.jump.time = 0.55;
        actions.jump.paused = true;
    }
    if (!vy) play(moving ? (running ? "run" : "walk") : "idle");
}

/* ---------- in the suit: heavy on foot, boots that push ---------- */
const boot = new THREE.Vector3(), push = new THREE.Vector3();
let thrusting = false, clock_ = 0;

function moveSuit(dt) {
    const forward = (down("KeyW", "ArrowUp") ? 1 : 0) - (down("KeyS", "ArrowDown") ? 1 : 0);
    const side = (down("KeyD", "ArrowRight") ? 1 : 0) - (down("KeyA", "ArrowLeft") ? 1 : 0);
    const moving = forward || side, fast = down("ShiftLeft", "ShiftRight");
    let floor = floorAt(world, player.position);
    const grounded = player.position.y <= floor + 0.001;
    if (suit.empty && suit.energy >= 25) suit.empty = false;
    thrusting = down("Space") && !suit.empty && suit.energy > 0 && suit.progress === 1;
    jumpQueued = false;
    clock_ += dt;
    if (thrusting) {
        suit.energy = Math.max(0, suit.energy - 7 * dt);
        if (!suit.energy) { suit.empty = true; say("Hücre boşaldı!"); }
    } else if (grounded) suit.energy = Math.min(100, suit.energy + 18 * dt);
    const airborne = !grounded || thrusting;

    const wanted = new THREE.Vector3(side, 0, -forward);
    if (moving) wanted.normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw).multiplyScalar(airborne ? (fast ? 24 : 15) : (fast ? 3.6 : 1.5));
    // on the ground it stops at once; in the air it has all that weight behind it
    if (!airborne) velocity.lerp(wanted, 1 - Math.exp(-9 * dt));
    else if (thrusting) velocity.lerp(wanted, 1 - Math.exp(-1.3 * dt));
    else velocity.multiplyScalar(Math.exp(-0.25 * dt));

    if (airborne) {
        const kick = grounded && thrusting ? 3 : 0;
        if (kick) vy = Math.max(vy, kick);
        vy += (thrusting ? 9 : -GRAVITY) * dt;
        if (thrusting) vy = Math.min(vy + Math.sin(clock_ * 17) * 0.05, down("ShiftLeft", "ShiftRight") && !moving ? 14 : 8);
        vy = Math.max(-FALL_LIMIT, vy);
        const before = player.position.y;
        player.position.y = Math.min(DRAGON.ceiling, before + vy * dt);
        const roof = ceilingAt(world, { x: player.position.x, y: before, z: player.position.z });
        if (player.position.y + 1.9 > roof) { player.position.y = roof - 1.9; vy = Math.min(vy, 0); }
        floor = floorAt(world, { x: player.position.x, y: before, z: player.position.z });
        if (player.position.y <= floor) {
            if (vy < -11) { shake = 0.5; fire.dust(player.position.clone().setY(floor), 40); }
            player.position.y = floor;
            vy = 0;
        }
    }
    player.position.addScaledVector(velocity, dt);
    collide(world, player.position, 0.45, 1.9);

    const speed = Math.hypot(velocity.x, velocity.z);
    if (moving && speed > 0.2) {
        const goal = Math.atan2(velocity.x, velocity.z);
        const turn = Math.atan2(Math.sin(goal - player.rotation.y), Math.cos(goal - player.rotation.y));
        player.rotation.y += turn * (1 - Math.exp(-7 * dt));
    }
    // lean into the flight, about the middle of the body, with a nervous wobble
    const high = player.position.y > floorAt(world, player.position) + 0.3;
    const lean = high ? Math.min(1.15, speed / 16) : 0;
    const ease = 1 - Math.exp(-5 * dt);
    human.rotation.x += (lean - human.rotation.x) * ease;
    human.rotation.z = thrusting ? Math.sin(clock_ * 13) * 0.025 + Math.sin(clock_ * 7.3) * 0.02 : human.rotation.z * (1 - ease);
    human.position.set(0, 1 - Math.cos(human.rotation.x), -Math.sin(human.rotation.x));

    if (high || thrusting) play(speed > 7 ? "fly" : thrusting ? "hover" : "jump", 0.3);
    else play(moving ? (fast ? "run" : "walk") : "idle");
    if (current === "jump") { suit.actions.jump.time = actions.jump.time = 0.55; suit.actions.jump.paused = actions.jump.paused = true; }
}

// flames from both boots and the two pipes on the back
function exhaust(dt) {
    if (!thrusting || !suit.bones.foot_l) return;
    player.updateMatrixWorld(true);
    human.getWorldQuaternion(turnQ);
    push.set(0, -1, 0).applyQuaternion(turnQ);
    const count = Math.ceil(dt * 110);
    for (const name of ["foot_l", "foot_r", "spine_03", "spine_03"].entries()) {
        const [i, bone] = name;
        suit.bones[bone].getWorldPosition(boot);
        if (i > 1) boot.add(axis.set(i === 2 ? 0.09 : -0.09, -0.22, -0.3).applyQuaternion(turnQ));
        else boot.addScaledVector(push, 0.12);
        for (let n = 0; n < (i > 1 ? count / 2 : count); n++) {
            axis.copy(push).multiplyScalar(7 + Math.random() * 5);
            axis.x += (Math.random() - 0.5) * 1.4;
            axis.z += (Math.random() - 0.5) * 1.4;
            fire.jet(boot, axis);
        }
    }
    const floor = floorAt(world, player.position);
    if (player.position.y - floor < 2.5 && Math.random() < 0.5) fire.dust(player.position.clone().setY(floor), 1);
}

// how steeply the view is aimed; the usual camera height counts as level flight
const aim = () => THREE.MathUtils.clamp((0.22 - pitch) * 1.35, -1.35, 1.2);

function moveDragon(dt) {
    const forward = (down("KeyW", "ArrowUp") ? 1 : 0) - (down("KeyS", "ArrowDown") ? 1 : 0);
    const side = (down("KeyD", "ArrowRight") ? 1 : 0) - (down("KeyA", "ArrowLeft") ? 1 : 0);
    const lift = (down("Space") ? 1 : 0) - (down("KeyC") ? 1 : 0);
    let floor = floorAt(world, player.position);
    const up = aim();
    const takeOff = lift > 0 || (forward > 0 && up > 0.3);
    const flying = player.position.y > floor + 0.05 || takeOff;
    const fast = down("ShiftLeft", "ShiftRight");
    const speed = flying ? (fast ? DRAGON.fast : DRAGON.fly) : DRAGON.walk;
    jumpQueued = false;

    const flat = flying && forward > 0 ? Math.cos(up) : 1;
    const wanted = new THREE.Vector3(side, 0, -forward);
    if (forward || side) wanted.normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw).multiplyScalar(speed * flat);
    // forward follows the view up and down; with nothing held, glide down to the ground
    let climb = 0;
    if (flying) {
        if (forward > 0) climb = Math.sin(up) * speed;
        else if (!lift) climb = -DRAGON.sink;
        climb += lift * DRAGON.climb;
    }
    const drag = !flying ? 7 : forward || side ? 1.8 : 0.7;
    velocity.lerp(wanted, 1 - Math.exp(-drag * dt));
    vy += (climb - vy) * (1 - Math.exp(-3 * dt));
    if (!flying) vy = 0;

    player.position.addScaledVector(velocity, dt);
    const before = player.position.y;             // a roof counts if the feet were above it a moment ago
    player.position.y = Math.min(DRAGON.ceiling, before + vy * dt);
    floor = floorAt(world, { x: player.position.x, y: before, z: player.position.z });
    if (player.position.y <= floor) { player.position.y = floor; if (vy < 0) vy = 0; }
    collide(world, player.position, DRAGON.radius, 4.5);

    const airborne = player.position.y > floor + 0.05;
    const ground = Math.hypot(velocity.x, velocity.z);
    let bank = 0;
    if (ground > 0.5 && (forward || side || airborne)) {
        const goal = Math.atan2(velocity.x, velocity.z);
        const turn = Math.atan2(Math.sin(goal - player.rotation.y), Math.cos(goal - player.rotation.y));
        player.rotation.y += turn * (1 - Math.exp(-5 * dt));
        if (airborne) bank = THREE.MathUtils.clamp(-turn * 0.9, -0.6, 0.6);
    }
    const tilt = airborne ? THREE.MathUtils.clamp(-Math.atan2(vy, Math.max(ground, 6)), -0.8, 1.0) : 0;
    const ease = 1 - Math.exp(-4 * dt);
    dragonBody.rotation.z += (bank - dragonBody.rotation.z) * ease;
    dragonBody.rotation.x += (tilt - dragonBody.rotation.x) * ease;

    if (!airborne) playDragon((forward || side) && ground > 0.5 ? "walk" : "idle");
    else playDragon(lift > 0 || climb > 3 || (ground < 6 && player.position.y - floor < 4) ? "fly" : ground > 9 || vy < -1 ? "glide" : "fly");
}

// while changing shape you hang where you are, drifting to a stop
function drift(dt) {
    const floor = floorAt(world, player.position);
    velocity.multiplyScalar(Math.exp(-3 * dt));
    vy *= Math.exp(-5 * dt);
    player.position.addScaledVector(velocity, dt);
    player.position.y = Math.max(floor, player.position.y + vy * dt);
}

const focus = new THREE.Vector3(), eye = new THREE.Vector3();
/* ---------- fire ---------- */
const rest = new Map(), boneQ = new THREE.Quaternion(), along = new THREE.Vector3(), towards = new THREE.Vector3();
const powerBar = document.getElementById("power");
// turns a bone so that it points along a world direction; the animation pose is restored next frame
function pointBone(bone, child, direction) {
    if (!rest.has(bone)) rest.set(bone, new THREE.Quaternion());
    bone.getWorldQuaternion(boneQ).invert();
    towards.copy(direction).applyQuaternion(boneQ);
    along.copy(child.position).normalize();
    bone.quaternion.multiply(boneQ.setFromUnitVectors(along, towards));
    bone.updateMatrixWorld(true);
}
function savePose() {
    for (const name of ["upperarm_r", "lowerarm_r"]) {
        const bone = suit.bones[name];
        if (bone && rest.has(bone)) rest.get(bone).copy(bone.quaternion);
    }
}
function restorePose() { for (const [bone, q] of rest) bone.quaternion.copy(q); }
const mouth = new THREE.Vector3(), target = new THREE.Vector3(), heading = new THREE.Vector3(), view = new THREE.Vector3();
const axis = new THREE.Vector3(), turnQ = new THREE.Quaternion(), parentQ = new THREE.Quaternion();
const fuelBar = document.getElementById("fuel"), ruinedText = document.getElementById("ruined");

function breathe(dt) {
    const gauntlet = suit.on && suit.progress === 1;
    const wants = (isDragon && morph >= 1 || gauntlet) && (mouseFire || down("KeyF"));
    if (wants && (head || gauntlet)) {
        // aim at whatever is under the middle of the screen
        camera.getWorldDirection(view);
        const skip = camera.position.distanceTo(player.position);
        let s = skip + 2;
        while (s < skip + 45 && !world.solidAt(target.copy(camera.position).addScaledVector(view, s))) s += 1;
        target.copy(camera.position).addScaledVector(view, s);
        const goal = Math.atan2(view.x, view.z);                  // the body turns towards it
        const turn = Math.atan2(Math.sin(goal - player.rotation.y), Math.cos(goal - player.rotation.y));
        player.rotation.y += turn * (1 - Math.exp(-9 * dt));
        player.updateMatrixWorld(true);
        heading.set(Math.sin(player.rotation.y), 0, Math.cos(player.rotation.y));
        if (gauntlet) {                                        // raise the right arm and fire from the wrist
            heading.subVectors(target, suit.bones.upperarm_r.getWorldPosition(mouth)).normalize();
            pointBone(suit.bones.upperarm_r, suit.bones.lowerarm_r, heading);
            pointBone(suit.bones.lowerarm_r, suit.bones.hand_r, heading);
            suit.bones.hand_r.getWorldPosition(mouth).addScaledVector(heading, 0.2);
        } else {
            head.getWorldPosition(mouth);
            mouth.addScaledVector(heading, 1.25).y -= 0.15;
        }
        heading.subVectors(target, mouth).normalize();
    }
    const breathing = fire.update(dt, wants && (!!head || gauntlet), mouth, heading, gauntlet ? 0.6 : 1);
    jawOpen += ((breathing ? 0.42 : 0) - jawOpen) * (1 - Math.exp(-12 * dt));
    if (jaw && isDragon && jawOpen > 0.01) {
        dragonBody.getWorldQuaternion(turnQ);
        axis.set(1, 0, 0).applyQuaternion(turnQ);
        jaw.parent.getWorldQuaternion(parentQ);
        axis.applyQuaternion(parentQ.invert());
        jaw.quaternion.premultiply(turnQ.setFromAxisAngle(axis, jawOpen));
    }
    fuelBar.closest(".gauge").hidden = !isDragon && !suit.on;
    fuelBar.style.width = fire.fuel + "%";
    fuelBar.closest(".gauge").classList.toggle("empty", fire.empty);
    powerBar.closest(".gauge").hidden = !suit.on;
    powerBar.style.width = suit.energy + "%";
    powerBar.closest(".gauge").classList.toggle("empty", suit.empty);
}

const shown = { distance: 4.6, height: 1.5 };
function moveCamera(dt) {
    const ease = 1 - Math.exp(-3.5 * dt);
    shown.distance += (distance - shown.distance) * ease;
    const indoors = !isDragon && home.inside(player.position);
    if (indoors) shown.distance = Math.min(shown.distance, 5.5);
    shown.height += ((isDragon ? 3 + shown.distance * 0.27 : suit.on ? 1.75 : 1.5) - shown.height) * ease;
    focus.set(player.position.x, player.position.y + shown.height, player.position.z);
    const flat = Math.cos(pitch), dir = eye.set(Math.sin(yaw) * flat, Math.sin(pitch), Math.cos(yaw) * flat);
    // pull the camera in front of a house instead of looking through it
    let reach = shown.distance;
    for (let s = 0.4; s <= shown.distance; s += 0.2) {
        const x = focus.x + dir.x * s, y = focus.y + dir.y * s, z = focus.z + dir.z * s;
        if (world.boxes.some(b => y < b.h && y > (b.y0 || 0) - 0.15 && !(indoors && b.roof) && x > b.x0 - 0.25 && x < b.x1 + 0.25 && z > b.z0 - 0.25 && z < b.z1 + 0.25) ||
            world.circles.some(c => c.h > 4.3 && y > 1.2 && y < c.h && Math.hypot(x - c.x, z - c.z) < c.r * 5.5)) { reach = s - 0.3; break; }
    }
    camera.position.copy(focus).addScaledVector(dir, Math.max(0.6, reach));
    camera.position.y = Math.max(0.3, camera.position.y);
    camera.lookAt(focus);
    if (shake > 0) {
        shake = Math.max(0, shake - dt);
        camera.position.y += Math.sin(shake * 70) * shake * 0.3;
    }
    sun.position.set(player.position.x + 30, 50, player.position.z + 20);
    sun.target.position.copy(player.position);
}

function step(dt) {
    if (mixer) {
        thrusting = false;
        if (morph < 1) drift(dt);
        else if (isDragon) moveDragon(dt);
        else if (suit.on && suit.progress === 1) moveSuit(dt);
        else if (suit.progress === 0 || suit.on === false && suit.progress === 0) movePlayer(dt);
        else { velocity.set(0, 0, 0); jumpQueued = false; play("idle"); }      // standing still while the plates move
        if (!suit.on) { human.rotation.set(0, 0, 0); human.position.set(0, 0, 0); }
        if (isDragon || morph < 1) {
            jaw?.quaternion.copy(jawRest);                // undo last frame's extra opening
            dragonMixer?.update(dt);
            if (jaw) jawRest.copy(jaw.quaternion);
        }
        if (!isDragon || morph < 1) {
            mixer.update(dt);
            restorePose();
            suit.mixer?.update(dt);
            savePose();
        }
        suit.update(dt);
        mixer.getRoot().visible = suit.progress < 0.9;
        updateEffects(dt);
        exhaust(dt);
    }
    moveCamera(dt);
    camera.updateMatrixWorld();
    if (mixer) breathe(dt);
    crosshair.hidden = !isDragon && !suit.on;
    home.update(dt, player.position);
    life.update(dt, player.position);
    messageTime -= dt;
    const hint = messageTime > 0 ? message : !isDragon && !suit.on && suit.ready && nearStand() ? touchDevice ? "Zırh düğmesine dokun" : "Q: zırhı giy" : "";
    promptBox.textContent = hint;
    promptBox.hidden = !hint;
    // load what can be seen; the higher you are, the further that is
    const sight = (touchDevice ? 100 : 140) + Math.min(player.position.y * 1.5, 90);
    world.update(player.position, sight);
    scene.fog.near = sight * 0.5;
    scene.fog.far = sight;
    ruinedText.textContent = world.ruined();
    renderer.render(scene, camera);
}
const crosshair = document.getElementById("crosshair");
world.update(player.position, 200, Infinity);          // everything nearby before the first frame
document.getElementById("reset").onclick = e => {
    e.currentTarget.blur();
    world.reset();
    life.reset();
    fire.refill();
    suit.energy = 100;
};
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => step(Math.min(clock.getDelta(), 0.05)));

// for checking from the console
window.town = { player, keys, world, step, fire, renderer, suit, toggleSuit, get dragon() { return isDragon; }, get animation() { return isDragon ? dragonCurrent : current; }, get ready() { return !!mixer && !!dragonMixer; }, transform,
    jump: () => { jumpQueued = true; }, look: (y, p, d) => { yaw = y; pitch = p; distance = d ?? distance; } };
