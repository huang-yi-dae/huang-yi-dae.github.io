// Limit style invalidation to artwork. A long list never needs a layout read on pointer movement.
export function initRoom(scene) {
  const art = scene?.querySelector(".room-art");
  if (!art) return () => {};
  const motion = matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
  let frame = 0;
  let x = 0, y = 0;
  function paint() {
    frame = 0;
    art.style.setProperty("--scene-x", x.toFixed(3));
    art.style.setProperty("--scene-y", y.toFixed(3));
  }
  function move(event) {
    if (event.pointerType !== "mouse") return;
    x = event.clientX / innerWidth - .5;
    y = event.clientY / innerHeight - .5;
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function reset() {
    cancelAnimationFrame(frame);
    x = y = 0;
    paint();
  }
  function detach() {
    scene.removeEventListener("pointermove", move);
    scene.removeEventListener("pointerleave", reset);
    reset();
  }
  function sync() {
    if (!motion.matches) return detach();
    scene.addEventListener("pointermove", move, { passive: true });
    scene.addEventListener("pointerleave", reset);
  }
  motion.addEventListener("change", sync);
  sync();
  return () => { motion.removeEventListener("change", sync); detach(); };
}
