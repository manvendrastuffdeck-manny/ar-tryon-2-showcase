// 3D try-on preview: a grey head scaffold wearing a Lenskart frame GLB. Drag to rotate, scroll to zoom.
// The frame GLBs come from Lenskart's catalog in mixed axes and scales, so each one is normalised here:
// width on X, front facing +Z, upright, and scaled to the PID's real frame width in mm.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const HEAD_WIDTH = 0.152; // metres, average adult head breadth

export function mountTryOn(root, frames) {
  const stage = root.querySelector("[data-stage]");
  const status = root.querySelector("[data-status]");
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(0.5, 0.8, 1); scene.add(key);
  const rim = new THREE.DirectionalLight(0xdfe6ff, 0.8); rim.position.set(-1, 0.4, -0.8); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 0.5));

  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
  camera.position.set(0.22, 0.03, 0.5);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 0.22; controls.maxDistance = 0.9;
  controls.autoRotate = true; controls.autoRotateSpeed = 1.6;
  controls.addEventListener("start", () => { controls.autoRotate = false; root.querySelector("[data-spin]").setAttribute("aria-pressed", "false"); });

  const loader = new GLTFLoader();
  const load = url => new Promise((ok, bad) => loader.load(url, ok, undefined, bad));
  let anchor = null, current = null, token = 0;

  function worldVerts(obj) {
    obj.updateMatrixWorld(true);
    const out = [], v = new THREE.Vector3();
    obj.traverse(m => {
      if (!m.isMesh) return;
      const p = m.geometry.attributes.position;
      const step = Math.max(1, Math.floor(p.count / 4000));
      for (let i = 0; i < p.count; i += step) out.push(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).clone());
    });
    return out;
  }
  const box = pts => { const b = new THREE.Box3(); pts.forEach(p => b.expandByPoint(p)); return b; };

  // Head: grey matte scaffold, scaled to an average head, with the nose bridge (sellion) found from the midline profile.
  async function loadHead() {
    const g = await load("models/head.glb");
    const head = g.scene;
    head.traverse(m => { if (m.isMesh) m.material = new THREE.MeshStandardMaterial({ color: 0xb9bdc6, roughness: 0.82, metalness: 0 }); });
    let pts = worldVerts(head), bb = box(pts);
    const cx = (bb.min.x + bb.max.x) / 2, h = bb.max.y - bb.min.y, w = bb.max.x - bb.min.x;
    const mid = pts.filter(p => Math.abs(p.x - cx) < w * 0.012);
    const step = h * 0.003;
    const prof = y => { let z = -Infinity; mid.forEach(p => { if (Math.abs(p.y - y) < step * 1.5 && p.z > z) z = p.z; }); return z; };
    // nose tip: the most forward midline point in the upper part of the bust
    let tipY = 0, tipZ = -Infinity;
    for (let y = bb.min.y + h * 0.4; y < bb.max.y; y += step) { const z = prof(y); if (z > tipZ) { tipZ = z; tipY = y; } }
    // sellion: walk up from the tip; the first dip before the brow rises again
    let selY = tipY, selZ = tipZ;
    for (let y = tipY; y < bb.max.y; y += step) {
      const z = prof(y); if (!isFinite(z)) continue;
      if (z < selZ) { selZ = z; selY = y; } else if (z > selZ + h * 0.006) break;
    }
    // head breadth at eye level sets the scale
    const band = pts.filter(p => Math.abs(p.y - selY) < h * 0.01);
    const bw = box(band); const s = HEAD_WIDTH / (bw.max.x - bw.min.x);
    const holder = new THREE.Group(); holder.add(head);
    head.position.set(-cx, -selY, -selZ);
    holder.scale.setScalar(s);
    holder.position.set(0, 0, 0.1);
    scene.add(holder);
    return new THREE.Vector3(0, 0, 0.1);
  }

  // Frame: rotate so the long thin axis (temples) runs along Z with the bridge in front, then scale to real width.
  function normalise(frame, widthMM) {
    const wrap = new THREE.Group(); wrap.add(frame);
    let pts = worldVerts(wrap), b = box(pts), sz = b.getSize(new THREE.Vector3());
    if (sz.y > sz.z) wrap.rotation.x = -Math.PI / 2;
    const ends = () => {
      pts = worldVerts(wrap); b = box(pts); sz = b.getSize(new THREE.Vector3());
      const w = sz.x, cx = (b.min.x + b.max.x) / 2;
      const near = (lo, hi) => pts.filter(p => p.z >= lo && p.z <= hi);
      const centre = arr => arr.filter(p => Math.abs(p.x - cx) < w * 0.12).length / Math.max(1, arr.length);
      return { front: centre(near(b.max.z - sz.z * 0.2, b.max.z)), back: centre(near(b.min.z, b.min.z + sz.z * 0.2)) };
    };
    let e = ends();
    if (e.back > e.front) { wrap.rotation.y += Math.PI; e = ends(); }
    const frontPts = () => pts.filter(p => p.z > b.max.z - sz.z * 0.15);
    const midPts = pts.filter(p => p.z < b.max.z - sz.z * 0.3 && p.z > b.max.z - sz.z * 0.7);
    const fb = box(frontPts());
    const midY = midPts.reduce((a, p) => a + p.y, 0) / Math.max(1, midPts.length);
    if (midPts.length && midY < (fb.min.y + fb.max.y) / 2 - 0.25 * (fb.max.y - fb.min.y)) wrap.rotation.z += Math.PI;
    pts = worldVerts(wrap); b = box(pts); sz = b.getSize(new THREE.Vector3());
    const front = box(frontPts());
    wrap.scale.setScalar((widthMM / 1000) / (front.max.x - front.min.x));
    pts = worldVerts(wrap); b = box(pts); sz = b.getSize(new THREE.Vector3());
    const f2 = box(frontPts());
    const outer = new THREE.Group(); outer.add(wrap);
    // reference point: front-most plane, vertical centre of the rims
    outer.userData.ref = new THREE.Vector3((f2.min.x + f2.max.x) / 2, (f2.min.y + f2.max.y) / 2, f2.max.z);
    return outer;
  }

  async function wear(f) {
    const my = ++token;
    status.textContent = `Loading ${f.name}…`;
    root.querySelectorAll("[data-pid]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.pid === f.pid)));
    try {
      if (!anchor) anchor = await loadHead();
      const g = await load(f.url);
      if (my !== token) return;
      const frame = normalise(g.scene, f.width);
      // bridge sits just in front of the sellion; ~8° pantoscopic tilt brings the temples down onto the ears
      const pivot = new THREE.Group();
      pivot.position.copy(anchor).add(new THREE.Vector3(0, -0.004, 0.018));
      frame.position.copy(frame.userData.ref).negate();
      pivot.add(frame); pivot.rotation.x = -0.14;
      if (current) scene.remove(current);
      current = pivot; scene.add(pivot);
      controls.target.set(0, anchor.y - 0.015, anchor.z - 0.08);
      status.textContent = `${f.name} · PID ${f.pid} · ${f.width} mm frame · ${f.size}`;
    } catch (err) { status.textContent = `Could not load the 3D model: ${err.message}`; }
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage); resize();
  let visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(stage);
  renderer.setAnimationLoop(() => { if (!visible) return; controls.update(); renderer.render(scene, camera); });

  root.querySelectorAll("[data-pid]").forEach(b => b.addEventListener("click", () => wear(frames.find(f => f.pid === b.dataset.pid))));
  const spin = root.querySelector("[data-spin]");
  spin.addEventListener("click", () => { controls.autoRotate = !controls.autoRotate; spin.setAttribute("aria-pressed", String(controls.autoRotate)); });
  root.querySelector("[data-reset]").addEventListener("click", () => { camera.position.set(0.22, 0.03, 0.5); controls.update(); });
  wear(frames[0]);
  const view = (x, y, z) => { controls.autoRotate = false; camera.position.set(x, y, z); controls.update(); };
  return { wear, view };
}
