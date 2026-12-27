// Phone controls: a thumb stick and a few buttons that press the same keys a keyboard would.
export const touchDevice = matchMedia("(pointer: coarse)").matches;

export function createTouch() {
    if (!touchDevice) return;
    document.body.classList.add("touch");
    const held = new Set();
    const press = (code, on) => {
        if (on === held.has(code)) return;
        if (on) held.add(code); else held.delete(code);
        dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code, bubbles: true }));
    };

    const stick = document.getElementById("stick"), knob = stick.firstElementChild;
    let finger = null;
    function move(e) {
        const box = stick.getBoundingClientRect(), radius = box.width / 2;
        let x = (e.clientX - box.left - radius) / radius, y = (e.clientY - box.top - radius) / radius;
        const length = Math.hypot(x, y);
        if (length > 1) { x /= length; y /= length; }
        knob.style.transform = `translate(${x * radius * 0.6}px, ${y * radius * 0.6}px)`;
        press("KeyW", y < -0.35); press("KeyS", y > 0.35);
        press("KeyA", x < -0.35); press("KeyD", x > 0.35);
        press("ShiftLeft", length > 1.15);                // pushed past the rim: run
    }
    function drop() {
        finger = null;
        knob.style.transform = "";
        for (const code of ["KeyW", "KeyS", "KeyA", "KeyD", "ShiftLeft"]) press(code, false);
    }
    stick.addEventListener("pointerdown", e => { finger = e.pointerId; stick.setPointerCapture(finger); move(e); });
    stick.addEventListener("pointermove", e => { if (e.pointerId === finger) move(e); });
    for (const type of ["pointerup", "pointercancel"]) stick.addEventListener(type, drop);

    for (const button of document.querySelectorAll("#buttons button")) {
        const code = button.dataset.key;
        button.addEventListener("pointerdown", e => { e.preventDefault(); button.setPointerCapture(e.pointerId); press(code, true); });
        for (const type of ["pointerup", "pointercancel"]) button.addEventListener(type, () => press(code, false));
    }
    addEventListener("blur", () => { held.clear(); drop(); });
    addEventListener("contextmenu", e => e.preventDefault());
}
