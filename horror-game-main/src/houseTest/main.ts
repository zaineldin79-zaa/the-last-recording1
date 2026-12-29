import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Standalone house inspection scene. Shares nothing with the game.
const EYE = 1.56; // same as PLAYER_EYE_H in engine.ts
const FLOORS = { Digit1: -2.6, Digit2: 0, Digit3: 3.0 } as Record<string, number>;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0d12);
scene.add(new THREE.HemisphereLight(0xdde4ff, 0x40342c, 1.6));
const lamp = new THREE.PointLight(0xffe2bd, 6, 9);
scene.add(lamp);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.05, 85);
camera.rotation.order = 'YXZ';
const top = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
top.position.set(8, 30, -5.5);
top.rotation.x = -Math.PI / 2;
const resize = () => {
  const a = innerWidth / innerHeight, h = Math.max(13, 19 / a) / 2;
  Object.assign(top, { left: -h * a, right: h * a, top: h, bottom: -h });
  top.updateProjectionMatrix();
  camera.aspect = a;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
};
addEventListener('resize', resize);
resize();

const pos = new THREE.Vector3(8, 0, -0.8); // feet position, front of hall
let yaw = 0, pitch = 0, plan = false;
const keys = new Set<string>();
const hud = document.getElementById('hud')!;
let house: THREE.Mesh | null = null;

new STLLoader().load('/models/victorian_house.stl', (geo) => {
  geo.rotateX(Math.PI); // file is -Y up; result is Y up, 1 unit = 1 m
  geo.computeVertexNormals();
  house = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: 0x9a928a, roughness: 0.9, side: THREE.DoubleSide, flatShading: true,
  }));
  scene.add(house);
}, undefined, () => { hud.textContent = 'Could not load /models/victorian_house.stl'; });

// TU: 2.8 m, stands in the living room. T visit, R turn 45°, 4-7 animations, M mouth.
let tu: THREE.Object3D | null = null, mixer: THREE.AnimationMixer | null = null;
let clips: THREE.AnimationClip[] = [], mouth = 0;
const play = (name: string) => {
  const clip = THREE.AnimationClip.findByName(clips, name);
  if (mixer && clip) { mixer.stopAllAction(); mixer.clipAction(clip).play(); }
};
new GLTFLoader().load('/models/tu.glb', (gltf) => {
  tu = gltf.scene;
  tu.position.set(3.5, 0, -2.5);
  tu.traverse((o) => { o.frustumCulled = false; });
  scene.add(tu);
  clips = gltf.animations;
  mixer = new THREE.AnimationMixer(tu);
  play('Idle');
}, undefined, () => console.error('Could not load /models/tu.glb'));

function press(code: string) {
  if (code === 'KeyT') { pos.set(3.5, 0, 0 - 0.4); yaw = 0; pitch = 0.2; plan = false; }
  if (code === 'KeyR' && tu) tu.rotation.y += Math.PI / 4;
  const anim = ({ Digit4: 'Idle', Digit5: 'Walk', Digit6: 'Curious', Digit7: 'Sad' } as Record<string, string>)[code];
  if (anim) play(anim);
  if (code === 'KeyM') {
    mouth = 1 - mouth;
    tu?.traverse((o) => { const m = o as THREE.Mesh; if (m.morphTargetInfluences) m.morphTargetInfluences[0] = mouth; });
  }
  if (code in FLOORS) pos.y = FLOORS[code];
  if (code === 'KeyO') plan = !plan;
}
addEventListener('keydown', (e) => { keys.add(e.code); if (!e.repeat) press(e.code); });
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
document.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
  b.addEventListener('click', () => { press(b.dataset.k!); b.blur(); }));
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.buttons === 0 && !document.pointerLockElement) return;
  yaw -= e.movementX * 0.003;
  pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.003, -1.4, 1.4);
});
renderer.domElement.addEventListener('click', () => renderer.domElement.requestPointerLock?.());

const ray = new THREE.Raycaster();
const down = new THREE.Vector3(0, -1, 0);
const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  mixer?.update(dt);
  const f = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
  const s = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  if (f || s) {
    const v = new THREE.Vector3(s, 0, -f).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    pos.addScaledVector(v, 1.8 * dt);
  }
  if (house) {
    // Follow floors and stairs. Walls are NOT solid yet (Step 2).
    ray.set(new THREE.Vector3(pos.x, pos.y + 0.45, pos.z), down);
    const hit = ray.intersectObject(house)[0];
    if (hit && hit.distance < 0.9) pos.y = hit.point.y;
    const floor = pos.y < -1 ? 'Basement' : pos.y < 2 ? 'Ground' : 'First';
    hud.textContent = `${floor} floor\nx ${pos.x.toFixed(1)}  y ${pos.y.toFixed(2)}  z ${pos.z.toFixed(1)}\n` +
      'WASD walk, drag to look\n1/2/3 floors, O plan view\nT see TU, R turn him, 4-7 moves, M mouth';
  }
  camera.position.set(pos.x, pos.y + EYE, pos.z);
  camera.rotation.set(pitch, yaw, 0);
  lamp.position.copy(camera.position);
  clip.constant = pos.y + 2.3;
  renderer.clippingPlanes = plan ? [clip] : [];
  renderer.render(scene, plan ? top : camera);
});
