// The workshop suit: waiting on its stand in the lab, or worn. Plates slide on from the feet up.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export function createSuit(scene, renderer, parent, stand) {
    const environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    const assembled = { value: 0 }, actions = {}, bones = {};
    const worn = new THREE.Group(), display = new THREE.Group();
    worn.visible = false;
    display.position.copy(stand);
    display.rotation.y = Math.PI;                       // facing the door
    parent.add(worn);
    scene.add(display);
    const suit = { actions, bones, mixer: null, on: false, progress: 0, energy: 100, empty: false, ready: false };

    function assemble(material) {
        material.onBeforeCompile = shader => {
            shader.uniforms.uOn = assembled;
            shader.vertexShader = "uniform float uOn;\nvarying float vShow;\n" + shader.vertexShader.replace("#include <begin_vertex>",
                `#include <begin_vertex>
                vShow = clamp((uOn * 1.4 - position.y / 1.9) / 0.4, 0.0, 1.0);
                transformed += normalize(objectNormal) * (1.0 - vShow) * (1.0 - vShow) * 0.22;`);
            shader.fragmentShader = "varying float vShow;\n" + shader.fragmentShader
                .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n if (vShow <= 0.001) discard;")
                .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n if (vShow < 0.999) totalEmissiveRadiance += vec3(0.2, 1.0, 0.75) * (1.0 - vShow) * 0.7;");
        };
        material.customProgramCacheKey = () => "suit-worn";
    }

    new GLTFLoader().load("game/assets/suit.glb", gltf => {
        gltf.scene.traverse(o => {
            if (!o.isMesh) return;
            o.castShadow = o.receiveShadow = true;
            o.frustumCulled = false;
            o.material.envMap = environment;
            o.material.envMapIntensity = 0.9;
        });
        const copy = clone(gltf.scene);                  // the one on the stand keeps plain materials
        display.add(copy);
        const still = new THREE.AnimationMixer(copy);
        still.clipAction(gltf.animations.find(c => c.name === "idle")).play();
        still.update(0);
        gltf.scene.traverse(o => {
            if (o.isBone) bones[o.name] = o;
            if (o.isMesh) { o.material = o.material.clone(); assemble(o.material); }
        });
        worn.add(gltf.scene);
        suit.mixer = new THREE.AnimationMixer(gltf.scene);
        for (const clip of gltf.animations) actions[clip.name] = suit.mixer.clipAction(clip);
        actions.jump.setLoop(THREE.LoopOnce);
        actions.jump.clampWhenFinished = true;
        suit.ready = true;
    }, undefined, error => console.error(error));

    // wear: true to put it on; instant: no animation (used when something else takes over)
    suit.wear = (wear, instant = false) => {
        suit.on = wear;
        if (wear) { worn.visible = true; display.visible = false; }
        if (instant) {
            suit.progress = wear ? 1 : 0;
            worn.visible = wear;
            display.visible = !wear;
        }
        assembled.value = suit.progress;
    };
    suit.update = dt => {
        const goal = suit.on ? 1 : 0;
        if (suit.progress !== goal) {
            suit.progress = THREE.MathUtils.clamp(suit.progress + (suit.on ? dt : -dt) / 1.6, 0, 1);
            if (suit.progress === 0) { worn.visible = false; display.visible = true; }
        }
        assembled.value = suit.progress;
    };
    return suit;
}
