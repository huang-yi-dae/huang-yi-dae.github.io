// The same controller runs on Pages and Next. Project the original 1672×941 artwork into its CSS crop.
export function projectArtwork(width, height, x, y, dpr) {
  const scale = Math.max(width / 1672, height / 941);
  const ox = (1672 * scale - width) * x, oy = (941 * scale - height) * y;
  const left = Math.max(0, Math.floor(1060 * scale - ox));
  const top = Math.max(0, Math.floor(104 * scale - oy));
  const w = Math.max(0, width - left), h = Math.max(0, height - top);
  const ratio = Math.min(dpr, 1.6, 1 / scale);
  return {
    canvas: [left, top, w, h],
    buffer: [Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio))],
    view: [(left + ox) / scale, (top + oy) / scale, w / scale, h / scale],
    hair: [1195 * scale - ox, 180 * scale - oy, 320 * scale, 134 * scale]
  };
}

function position(node, [left, top, width, height]) {
  node.style.left = left + "px";
  node.style.top = top + "px";
  node.style.width = width + "px";
  node.style.height = height + "px";
}

function loadImage(name) {
  const image = new Image();
  image.decoding = "async";
  image.src = "/scene-assets/" + name;
  return image.decode().then(() => image);
}

function onIdle(run) {
  if (window.requestIdleCallback) {
    const id = window.requestIdleCallback(run, { timeout: 750 });
    return () => window.cancelIdleCallback(id);
  }
  const timer = setTimeout(run, 60);
  return () => clearTimeout(timer);
}

export function initSceneEffects(scene) {
  const routes = { "#projects": "legacyProjects", "#writing": "legacyWriting", "#about": "legacyAbout" };
  function redirect() {
    const key = routes[location.hash];
    if (key && scene.dataset[key]) location.replace(scene.dataset[key]);
  }
  redirect();

  const art = scene.querySelector(".night-image"), canvas = art?.querySelector("canvas");
  const button = scene.querySelector(".pet-head"), feedback = scene.querySelector(".pet-feedback");
  const toggle = scene.querySelector(".night-motion-toggle");
  if (!art || !canvas || !button || !toggle) return () => {};

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const listeners = new AbortController();
  const listen = (node, type, fn) => node.addEventListener(type, fn, { signal: listeners.signal, passive: true });
  let paused = false, away = false, disposed = false;
  let visible = !window.IntersectionObserver;
  let gl, assets, renderer, projection, cancelIdle;
  let loading = false, lost = false, failed = false, portraitMissing = false;
  let frame = 0, last = 0, next = 0, elapsed = 0, petAt = -10;
  let x = 0, y = 0, moved = false;
  let lastPoint, petTimer, lastPet = -Infinity;
  try { paused = sessionStorage.getItem("dae-motion-paused") === "1"; } catch {}

  function layout() {
    const { width, height } = art.getBoundingClientRect();
    if (!width || !height) return;
    const css = getComputedStyle(art);
    const px = parseFloat(css.backgroundPositionX) / 100;
    const py = parseFloat(css.backgroundPositionY) / 100;
    projection = projectArtwork(width, height, px, py, window.devicePixelRatio || 1);
    const [a, b, w, h] = projection.hair;
    const left = a + art.offsetLeft, top = b + art.offsetTop;
    const x1 = Math.max(0, left), y1 = Math.max(0, top);
    const x2 = Math.min(scene.clientWidth, left + w), y2 = Math.min(scene.clientHeight, top + h);
    button.hidden = portraitMissing || x2 - x1 < 44 || y2 - y1 < 44;
    if (!button.hidden) position(button, [x1, y1, x2 - x1, y2 - y1]);
    if (gl && !lost && !failed) resize();
  }
  function resize() {
    const [width, height] = projection.buffer;
    position(canvas, projection.canvas);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    renderer?.resize(projection.view);
  }
  function paintPointer() {
    art.style.setProperty("--scene-x", x.toFixed(3));
    art.style.setProperty("--scene-y", y.toFixed(3));
    moved = false;
  }
  function canPlay() {
    // React may remove the canvas one animation frame before effect cleanup.
    return canvas.isConnected && !disposed && !paused && !reduced.matches && !away &&
      !document.hidden && visible && !lost && !failed;
  }
  function stop() {
    if (frame) cancelAnimationFrame(frame);
    cancelIdle?.();
    cancelIdle = null;
    frame = last = next = x = y = 0;
    petAt = -10;
    paintPointer();
    delete scene.dataset.motionRunning;
    delete canvas.dataset.characterMotion;
  }
  function draw(now) {
    frame = 0;
    if (!canPlay() || !renderer || gl.isContextLost()) return stop();
    if (moved) paintPointer();
    if (now + .5 >= next) {
      // Preserve fractional frame time across refresh rates. Never replay a suspended interval.
      if (last) elapsed += Math.min(100, now - last) / 1000;
      last = now;
      const interval = 1000 / 30;
      next = (now - next > interval ? now : next) + interval;
      renderer.draw(elapsed, Math.min(10, elapsed - petAt));
      if (!scene.dataset.motionRunning) {
        canvas.dataset.characterMotion = "active";
        scene.dataset.motionRunning = "true";
      }
    }
    frame = requestAnimationFrame(draw);
  }
  async function prepare() {
    cancelIdle = null;
    if (!canPlay() || loading || renderer || !projection) return;
    loading = true;
    try {
      if (!gl) {
        gl = canvas.getContext("webgl", {
          alpha: true, antialias: false, depth: false, stencil: false,
          premultipliedAlpha: true, powerPreference: "low-power"
        });
        if (!gl) throw new Error("WebGL unavailable");
        resize();
      }
      if (!assets) {
        const portrait = loadImage("night.webp").catch(error => {
          portraitMissing = true;
          if (!disposed) button.hidden = true;
          throw error;
        });
        const [module, image, blink] = await Promise.all([
          import("./character-motion.mjs"), portrait, loadImage("blink-eye.png")
        ]);
        if (disposed) return;
        const texture = await module.portraitTexture(image);
        if (disposed) return texture.close?.();
        assets = [module, texture, blink];
      } else {
        // A separate idle slice keeps texture upload and shader setup away from first paint.
        const [module, portrait, blink] = assets;
        renderer = module.createCharacter(gl, portrait, blink);
        renderer.resize(projection.view);
      }
    } catch {
      if (!disposed && !lost && !gl?.isContextLost()) failed = true;
    } finally {
      loading = false;
      sync();
    }
  }
  function sync() {
    if (disposed) return;
    const label = reduced.matches ? "已减少动效" : failed || lost ? "静态画面" : paused ? "继续动效" : "暂停动效";
    if (toggle.hidden || label !== toggle.lastElementChild.textContent) {
      scene.dataset.motionPaused = String(paused || reduced.matches || failed || lost);
      toggle.hidden = false;
      toggle.disabled = reduced.matches || failed || lost;
      toggle.firstElementChild.textContent = toggle.disabled ? "·" : paused ? "▶" : "Ⅱ";
      toggle.lastElementChild.textContent = label;
    }
    if (!canPlay()) return stop();
    if (renderer) {
      if (!frame) frame = requestAnimationFrame(draw);
    } else if (!loading && !cancelIdle && projection) {
      cancelIdle = onIdle(prepare);
    }
  }
  function pet(stroke = false) {
    const now = performance.now();
    if (now - lastPet < (stroke ? 1800 : 200) || (stroke && !canPlay())) return;
    lastPet = now;
    petAt = elapsed;
    button.dataset.petting = "true";
    if (feedback) feedback.textContent = !canPlay() ? "已轻触人物，动效已关闭。" :
      renderer ? "她轻轻闭上了眼睛。" : "已轻触人物。";
    clearTimeout(petTimer);
    petTimer = setTimeout(() => {
      delete button.dataset.petting;
      if (feedback) feedback.textContent = "";
    }, 1250);
  }

  listen(window, "hashchange", redirect);
  listen(toggle, "click", () => {
    paused = !paused;
    try { sessionStorage.setItem("dae-motion-paused", paused ? "1" : "0"); } catch {}
    sync();
  });
  listen(button, "click", () => pet());
  listen(button, "pointermove", event => {
    if (event.buttons > 1) return;
    if (lastPoint && Math.hypot(event.clientX - lastPoint.x, event.clientY - lastPoint.y) > 5) {
      pet(true);
      lastPoint = null;
    } else if (!lastPoint) lastPoint = { x: event.clientX, y: event.clientY };
  });
  listen(button, "pointerleave", () => { lastPoint = null; });
  listen(button, "pointercancel", () => { lastPoint = null; });
  listen(scene, "pointermove", event => {
    if (event.pointerType !== "mouse" || !fine.matches || !canPlay()) return;
    x = event.clientX / innerWidth - .5;
    y = event.clientY / innerHeight - .5;
    moved = true;
  });
  listen(scene, "pointerleave", () => { x = y = 0; moved = true; });
  listen(document, "visibilitychange", sync);
  listen(window, "pagehide", () => { away = true; sync(); });
  listen(window, "pageshow", () => { away = false; layout(); sync(); });
  listen(reduced, "change", sync);
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    lost = true;
    renderer = null;
    sync();
  }, { signal: listeners.signal });
  listen(canvas, "webglcontextrestored", () => { lost = false; layout(); sync(); });

  const visibility = window.IntersectionObserver && new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  });
  visibility?.observe(art);
  const observer = window.ResizeObserver && new ResizeObserver(() => { layout(); sync(); });
  if (observer) {
    observer.observe(art);
    observer.observe(scene);
  } else listen(window, "resize", () => { layout(); sync(); });
  layout();
  sync();

  return () => {
    disposed = true;
    listeners.abort();
    visibility?.disconnect();
    observer?.disconnect();
    stop();
    clearTimeout(petTimer);
    renderer?.dispose();
    assets?.[1].close?.();
    if (gl) canvas.width = canvas.height = 1;
    button.hidden = toggle.hidden = true;
    delete button.dataset.petting;
    if (feedback) feedback.textContent = "";
  };
}
