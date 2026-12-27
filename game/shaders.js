// Extra shading added to three.js materials: dissolving, dragon scales and wing veins.
import * as THREE from "three";

const NOISE = `
uniform float uGone; uniform vec3 uCenter;
varying vec3 vWorldP; varying vec3 vRest;
vec3 hash3(vec3 p) {
    p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
    return fract(sin(p) * 43758.5453);
}
float vnoise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i).x, hash3(i + vec3(1,0,0)).x, f.x), mix(hash3(i + vec3(0,1,0)).x, hash3(i + vec3(1,1,0)).x, f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)).x, hash3(i + vec3(1,0,1)).x, f.x), mix(hash3(i + vec3(0,1,1)).x, hash3(i + vec3(1,1,1)).x, f.x), f.y), f.z);
}`;

// overlapping-scale pattern: distance to the two nearest cell centres
const SCALES = `
vec2 cells(vec3 p) {
    vec3 i = floor(p - 0.5);
    float a = 8.0, b = 8.0;
    for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) for (int z = 0; z < 2; z++) {
        vec3 c = i + vec3(x, y, z);
        float d = length(c + 0.5 + (hash3(c) - 0.5) * 0.7 - p);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    return vec2(a, b);
}
vec3 bumped(vec3 pos, vec3 n, float height) {
    vec3 dx = dFdx(pos), dy = dFdy(pos);
    vec3 r1 = cross(dy, n), r2 = cross(n, dx);
    float det = dot(dx, r1);
    vec3 grad = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
    return normalize(abs(det) * n - grad);
}`;

// kind: "plain" (dissolve only), "scales" or "veins"
export function decorate(material, uniforms, kind = "plain") {
    material.onBeforeCompile = shader => {
        shader.uniforms.uGone = uniforms.uGone;
        shader.uniforms.uCenter = uniforms.uCenter;
        shader.vertexShader = "varying vec3 vWorldP; varying vec3 vRest;\n" + shader.vertexShader.replace("#include <project_vertex>",
            "#include <project_vertex>\n vRest = position; vWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
        let f = NOISE + (kind === "plain" ? "" : SCALES) + "\n" + shader.fragmentShader;
        f = f.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
            float grain = 0.0;
            if (uGone > 0.0) {
                vec3 q = vWorldP - uCenter;
                grain = vnoise(q * 3.2) * 0.65 + vnoise(q * 9.0) * 0.35;
                grain = clamp((grain - 0.2) * 1.65, 0.0, 0.999);
                if (grain < uGone) discard;
            }`);
        f = f.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
            if (uGone > 0.0) totalEmissiveRadiance += vec3(1.5, 0.55, 0.08) * smoothstep(0.06, 0.0, grain - uGone);`);
        if (kind === "scales") {
            f = f.replace("#include <color_fragment>", `#include <color_fragment>
                vec3 sp = vRest * 10.0;
                vec2 c = cells(sp);
                float near = 1.0 - smoothstep(0.25, 0.8, length(fwidth(sp)));
                float edge = smoothstep(0.02, 0.20, c.y - c.x);
                diffuseColor.rgb *= mix(1.0, (0.45 + 0.62 * edge) * (0.82 + 0.4 * vnoise(vRest * 7.0)), near);`);
            f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
                normal = bumped(-vViewPosition, normal, (1.0 - c.x) * 0.030 * edge * near);`);
        }
        if (kind === "veins") {
            f = f.replace("#include <color_fragment>", `#include <color_fragment>
                vec3 w = vRest * 1.7 + vec3(vnoise(vRest * 1.3), vnoise(vRest * 1.3 + 7.0), vnoise(vRest * 1.3 + 13.0)) * 1.6;
                float vein = smoothstep(0.07, 0.0, abs(vnoise(w) - 0.5)) + 0.6 * smoothstep(0.05, 0.0, abs(vnoise(w * 2.7) - 0.5));
                diffuseColor.rgb *= (1.0 - 0.45 * min(vein, 1.0)) * (0.8 + 0.45 * vnoise(vRest * 5.0));`);
        }
        shader.fragmentShader = f;
    };
    material.customProgramCacheKey = () => "town-" + kind;
}
