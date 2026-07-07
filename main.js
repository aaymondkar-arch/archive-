import * as THREE from "./lib/three.module.js";
import { PHOTOS } from "./photos/manifest.js";

/* ---------------------------------------------------------------- config */

const SPHERE_RADIUS = 10;
const MIN_TILES = 30;              // repeat photos around the sphere if fewer
const PLACEHOLDER_COUNT = 64;
const TILE_FILL = 0.24; // fraction of the sphere surface covered by tiles (smaller = airier)
const AUTO_SPEED = (2 * Math.PI) / 60;   // one revolution per minute
const IDLE_RESUME_MS = 2500;             // drift resumes this long after a drag
const ROT_PER_PX = 0.005;
const TILT_LIMIT = 0.55;
const TAP_THRESHOLD_PX = 8;
const HOVER_ZOOM = 1.06;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------ photo list */

const ASPECTS = [3 / 4, 3 / 2, 1, 4 / 5, 4 / 3, 2 / 3];

function makePlaceholder(i) {
  const aspect = ASPECTS[i % ASPECTS.length];
  const w = 900;
  const h = Math.round(w / aspect);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const light = 82 + ((i * 5) % 10); // gray tones between 82% and 91%
  ctx.fillStyle = `hsl(0, 0%, ${light}%)`;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = `hsl(0, 0%, ${light - 34}%)`;
  ctx.font = "bold 110px 'Helvetica Neue World', 'Helvetica Neue', Helvetica, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(i + 1).padStart(2, "0"), w / 2, h / 2);
  return { canvas, aspect };
}

// Each item: { title, date, place, aspect, texture?, viewSrc | src }
let items;
if (PHOTOS.length === 0) {
  items = Array.from({ length: PLACEHOLDER_COUNT }, (_, i) => {
    const { canvas, aspect } = makePlaceholder(i);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return {
      title: `Untitled ${String(i + 1).padStart(2, "0")}`,
      date: "",
      place: "",
      aspect,
      texture,
      viewSrc: canvas.toDataURL("image/png"),
    };
  });
} else {
  // Repeat the list around the sphere when there are only a few photos,
  // so the globe never looks bare. Captions stay correct per tile.
  const repeated = [];
  while (repeated.length < Math.max(PHOTOS.length, MIN_TILES)) {
    repeated.push(...PHOTOS);
  }
  items = repeated.map((p) => ({
    title: p.title || "",
    date: p.date || "",
    place: p.place || "",
    aspect: 1, // corrected once the image loads
    texture: null,
    viewSrc: p.src,
    src: p.src,
  }));
}

/* ----------------------------------------------------------------- scene */

const canvas = document.getElementById("globe");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setClearColor(0xffffff, 1);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xffffff, 1, 2); // distances set in resize()

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);

const tiltGroup = new THREE.Group();  // vertical drag
const spinGroup = new THREE.Group();  // horizontal drag + drift
tiltGroup.add(spinGroup);
scene.add(tiltGroup);

// Tile size from the sphere's surface area, so any photo count fills nicely.
const tileH = Math.sqrt(((4 * Math.PI * SPHERE_RADIUS * SPHERE_RADIUS) / items.length) * TILE_FILL);

const unitPlane = new THREE.PlaneGeometry(1, 1);
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const loader = new THREE.TextureLoader();

let loadedCount = 0;
const readyTarget = Math.ceil(items.length * 0.5);
let readyShown = false;

function markLoaded() {
  loadedCount += 1;
  if (!readyShown && loadedCount >= readyTarget) {
    readyShown = true;
    canvas.classList.add("is-ready");
  }
}

function applyAspect(mesh, aspect) {
  const w = tileH * Math.min(aspect, 1.6);
  const h = w / aspect;
  mesh.userData.baseW = w;
  mesh.userData.baseH = h;
  mesh.scale.set(w, h, 1);
}

const goldenAngle = Math.PI * (3 - Math.sqrt(5));
const meshes = [];

items.forEach((item, i) => {
  const y = 1 - (2 * (i + 0.5)) / items.length;
  const r = Math.sqrt(1 - y * y);
  const theta = goldenAngle * i;
  const dir = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);

  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: true });
  const mesh = new THREE.Mesh(unitPlane, material);
  mesh.position.copy(dir).multiplyScalar(SPHERE_RADIUS);
  mesh.lookAt(dir.clone().multiplyScalar(SPHERE_RADIUS * 2));
  mesh.userData.index = i;
  mesh.userData.zoom = 1;
  mesh.userData.zoomTarget = 1;

  if (item.texture) {
    item.texture.anisotropy = maxAniso;
    material.map = item.texture;
    material.needsUpdate = true;
    applyAspect(mesh, item.aspect);
    markLoaded();
  } else {
    mesh.visible = false;
    loader.load(
      item.src,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        item.aspect = tex.image.width / tex.image.height;
        material.map = tex;
        material.needsUpdate = true;
        applyAspect(mesh, item.aspect);
        mesh.visible = true;
        markLoaded();
      },
      undefined,
      () => {
        console.warn(`Archive: could not load "${item.src}" — check the path in photos/manifest.js`);
        markLoaded();
      }
    );
  }

  spinGroup.add(mesh);
  meshes.push(mesh);
});

// Never leave the page blank if images stall.
setTimeout(() => canvas.classList.add("is-ready"), 3000);

/* ---------------------------------------------------------------- sizing */

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  camera.aspect = w / h;

  // Place the camera so the globe fits both axes with breathing room.
  // Independent of tile size, so the globe stays the same scale as the archive grows.
  const fitRadius = SPHERE_RADIUS * 1.45;
  const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
  const distV = fitRadius / Math.tan(halfFov);
  const distH = fitRadius / (Math.tan(halfFov) * camera.aspect);
  const dist = Math.max(distV, distH);
  camera.position.set(0, 0, dist);
  camera.updateProjectionMatrix();

  // Front of the globe stays clean; the far side fades toward white.
  scene.fog.near = dist - SPHERE_RADIUS * 0.1;
  scene.fog.far = dist + SPHERE_RADIUS * 2.1;
}

window.addEventListener("resize", resize);
resize();

if (new URLSearchParams(location.search).has("debug")) {
  const d = document.createElement("pre");
  d.style.cssText = "position:fixed;bottom:0;left:0;z-index:99;font-size:14px;background:#fff";
  const report = () => {
    d.textContent = JSON.stringify({
      inner: [window.innerWidth, window.innerHeight],
      client: [canvas.clientWidth, canvas.clientHeight],
      buffer: [canvas.width, canvas.height],
      dpr: window.devicePixelRatio,
      camAspect: +camera.aspect.toFixed(3),
      camZ: +camera.position.z.toFixed(1),
    });
  };
  report();
  window.addEventListener("resize", report);
  document.body.appendChild(d);
}

/* ----------------------------------------------------------- interaction */

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

let dragging = false;
let activePointer = null;
let lastX = 0;
let lastY = 0;
let downX = 0;
let downY = 0;
let moved = false;
let spinVel = 0;
let lastMoveTime = 0;
let lastInteraction = -Infinity;
let autoWeight = reducedMotion ? 0 : 1;
let hovered = null;

function ndcFromEvent(e) {
  pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  return pointerNDC;
}

function pick(e) {
  raycaster.setFromCamera(ndcFromEvent(e), camera);
  const hits = raycaster.intersectObjects(meshes.filter((m) => m.visible), false);
  return hits.length ? hits[0].object : null;
}

canvas.addEventListener("pointerdown", (e) => {
  if (activePointer !== null) return; // ignore extra touches
  activePointer = e.pointerId;
  canvas.setPointerCapture(e.pointerId);
  dragging = true;
  moved = false;
  downX = lastX = e.clientX;
  downY = lastY = e.clientY;
  lastMoveTime = performance.now();
  spinVel = 0;
  lastInteraction = performance.now();
  canvas.classList.add("is-dragging");
});

canvas.addEventListener("pointermove", (e) => {
  if (dragging && e.pointerId === activePointer) {
    const now = performance.now();
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    if (Math.hypot(e.clientX - downX, e.clientY - downY) > TAP_THRESHOLD_PX) moved = true;

    spinGroup.rotation.y += dx * ROT_PER_PX;
    tiltGroup.rotation.x = THREE.MathUtils.clamp(
      tiltGroup.rotation.x + dy * ROT_PER_PX,
      -TILT_LIMIT,
      TILT_LIMIT
    );

    const dt = Math.max((now - lastMoveTime) / 1000, 1 / 240);
    const instVel = (dx * ROT_PER_PX) / dt;
    spinVel = spinVel * 0.7 + instVel * 0.3;
    lastMoveTime = now;
    lastInteraction = now;
  } else if (e.pointerType === "mouse" && !reducedMotion) {
    // Hover feedback on desktop
    const hit = pick(e);
    if (hovered && hovered !== hit) hovered.userData.zoomTarget = 1;
    hovered = hit;
    if (hovered) hovered.userData.zoomTarget = HOVER_ZOOM;
    canvas.classList.toggle("is-hovering", !!hit);
  }
});

function endDrag(e) {
  if (e.pointerId !== activePointer) return;
  activePointer = null;
  dragging = false;
  canvas.classList.remove("is-dragging");
  lastInteraction = performance.now();

  // Old velocity is stale if the pointer paused before release.
  if (performance.now() - lastMoveTime > 120) spinVel = 0;

  if (!moved && e.type === "pointerup") {
    const hit = pick(e);
    if (hit) openViewer(hit.userData.index);
  }
}

canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

/* ---------------------------------------------------------------- viewer */

const viewer = document.getElementById("viewer");
const viewerImg = viewer.querySelector(".viewer-img");
const viewerTitle = viewer.querySelector(".viewer-title");
const viewerMeta = viewer.querySelector(".viewer-meta");
const closeBtn = viewer.querySelector(".viewer-close");
const prevBtn = viewer.querySelector(".viewer-prev");
const nextBtn = viewer.querySelector(".viewer-next");

let viewerOpen = false;
let currentIndex = 0;

function showItem(i) {
  currentIndex = (i + items.length) % items.length;
  const item = items[currentIndex];
  viewerImg.src = item.viewSrc;
  viewerImg.alt = item.title || "Photograph";
  viewerTitle.textContent = item.title;
  viewerMeta.textContent = [item.date, item.place].filter(Boolean).join(" · ");
}

function openViewer(i) {
  showItem(i);
  viewerOpen = true;
  viewer.hidden = false;
  if (!reducedMotion) {
    viewer.classList.add("is-closing", "is-opening");
    void viewer.offsetHeight; // commit the start state before transitioning
    viewer.classList.remove("is-closing", "is-opening");
  }
  closeBtn.focus();
}

function closeViewer() {
  viewerOpen = false;
  if (reducedMotion) {
    viewer.hidden = true;
  } else {
    viewer.classList.add("is-closing");
    setTimeout(() => {
      viewer.hidden = true;
      viewer.classList.remove("is-closing");
    }, 320);
  }
  canvas.focus?.();
}

closeBtn.addEventListener("click", closeViewer);
prevBtn.addEventListener("click", () => showItem(currentIndex - 1));
nextBtn.addEventListener("click", () => showItem(currentIndex + 1));

document.addEventListener("keydown", (e) => {
  if (!viewerOpen) return;
  if (e.key === "Escape") closeViewer();
  if (e.key === "ArrowLeft") showItem(currentIndex - 1);
  if (e.key === "ArrowRight") showItem(currentIndex + 1);
});

/* ------------------------------------------------------------------ loop */

const clock = new THREE.Clock();

function tick() {
  requestAnimationFrame(tick);
  if (viewerOpen) return; // the globe is fully covered; save the work

  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now();

  if (!dragging) {
    // Inertia from the last drag, decaying smoothly
    spinGroup.rotation.y += spinVel * dt;
    spinVel *= Math.exp(-2.2 * dt);

    // Drift resumes gently once the user has been idle for a moment
    if (!reducedMotion) {
      const idle = now - lastInteraction > IDLE_RESUME_MS;
      autoWeight += ((idle ? 1 : 0) - autoWeight) * Math.min(dt * 2, 1);
      spinGroup.rotation.y += AUTO_SPEED * autoWeight * dt;
    }
  }

  for (const mesh of meshes) {
    const u = mesh.userData;
    if (u.zoom !== u.zoomTarget) {
      u.zoom += (u.zoomTarget - u.zoom) * Math.min(dt * 10, 1);
      if (Math.abs(u.zoom - u.zoomTarget) < 0.001) u.zoom = u.zoomTarget;
      mesh.scale.set(u.baseW * u.zoom, u.baseH * u.zoom, 1);
    }
  }

  renderer.render(scene, camera);
}

tick();
