import * as THREE from 'three';
import { Game, Location, Hotspot, Interaction } from '../game';
import { rbox, mesh, mat, hitBox, canvasTex, noise, woodMaterial, cyl, lathe, dust, drapedSheet, normalFromCanvas, fx } from '../builders';
import { prop, instance, clips } from '../models';
import { t } from '../i18n';
import { sleep, suitcase, dive, vgHint, bubbleTex } from './vg_common';

/** fur: short brushed strokes, with a normal map so it catches the light */
function furMaterial(base: string, dark: string) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = base;
  c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    c.strokeStyle = Math.random() < 0.5 ? dark : 'rgba(255,240,220,0.25)';
    c.globalAlpha = 0.25 + Math.random() * 0.35;
    c.lineWidth = 1 + Math.random();
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (Math.random() - 0.5) * 3, y + 4 + Math.random() * 6);
    c.stroke();
  }
  c.globalAlpha = 1;
  noise(c, 256, 256, 3000, 0.08);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  return new THREE.MeshStandardMaterial({ map, normalMap: normalFromCanvas(cv, 3, [2, 2]), roughness: 0.95 });
}

/** smooth blob: a sphere squashed into an ellipsoid */
const blob = (rx: number, ry: number, rz: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = mesh(new THREE.SphereGeometry(1, 28, 20), m, x, y, z);
  o.scale.set(rx, ry, rz);
  return o;
};

/**
 * A sleeping dog, curled in its basket: a beagle-ish mutt, tan and white, head on its paws, ears
 * floppy, breathing. Parts move: the tail wags, an ear twitches, the paws paddle when it dreams.
 */
export function sleepingDog() {
  const g = new THREE.Group();
  const tan = furMaterial('#a8703a', 'rgba(60,30,10,0.6)');
  const white = furMaterial('#e8dccb', 'rgba(120,100,80,0.4)');
  const darkM = furMaterial('#3a2618', 'rgba(0,0,0,0.6)');
  const nose = mat(0x141010, { roughness: 0.3 });
  const body = new THREE.Group();
  body.add(blob(0.36, 0.2, 0.2, tan, 0, 0.2, 0));
  body.add(blob(0.3, 0.16, 0.17, white, 0.04, 0.14, 0.04));
  body.add(blob(0.2, 0.17, 0.2, darkM, -0.12, 0.27, -0.02)); // the saddle
  body.add(blob(0.18, 0.18, 0.2, tan, -0.26, 0.2, 0.0)); // haunch
  g.add(body);
  // front legs stretched forward, the head resting on them
  const paws: THREE.Object3D[] = [];
  for (const z of [0.07, -0.07]) {
    const leg = new THREE.Group();
    const l = mesh(new THREE.CapsuleGeometry(0.045, 0.22, 6, 12), white, 0.13, 0, 0);
    l.rotation.z = Math.PI / 2;
    leg.add(l);
    leg.add(blob(0.06, 0.035, 0.05, white, 0.28, -0.01, 0));
    leg.position.set(0.26, 0.06, z);
    g.add(leg);
    paws.push(leg);
  }
  // back leg tucked
  const hind = mesh(new THREE.CapsuleGeometry(0.05, 0.18, 6, 12), tan, -0.12, 0.07, 0.17);
  hind.rotation.z = Math.PI / 2 - 0.3;
  g.add(hind);
  g.add(blob(0.07, 0.035, 0.05, white, 0.02, 0.03, 0.19));
  // head
  const head = new THREE.Group();
  head.add(blob(0.13, 0.11, 0.12, tan, 0, 0, 0));
  head.add(blob(0.1, 0.065, 0.075, white, 0.12, -0.03, 0)); // muzzle
  head.add(blob(0.025, 0.02, 0.03, nose, 0.215, -0.01, 0));
  head.add(blob(0.04, 0.09, 0.03, white, 0.06, 0.06, 0)); // blaze
  // closed eyes: two dark arcs
  for (const z of [0.065, -0.065]) {
    const e = mesh(new THREE.TorusGeometry(0.018, 0.004, 4, 10, Math.PI), nose, 0.09, 0.03, z, false);
    e.rotation.set(0, z > 0 ? -0.6 : 0.6, Math.PI);
    head.add(e);
  }
  const ears: THREE.Object3D[] = [];
  for (const z of [1, -1]) {
    const ear = new THREE.Group();
    const flap = blob(0.06, 0.11, 0.018, darkM, 0, -0.08, 0);
    ear.add(flap);
    ear.position.set(-0.02, 0.06, z * 0.11);
    ear.rotation.x = z * 0.35;
    head.add(ear);
    ears.push(ear);
  }
  head.position.set(0.42, 0.13, 0);
  head.rotation.z = -0.15;
  g.add(head);
  // tail, curled round
  const tail = new THREE.Group();
  const tc = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.1, 0.02, 0.08), new THREE.Vector3(-0.08, 0.02, 0.22), new THREE.Vector3(0.05, 0.02, 0.28)]);
  tail.add(mesh(new THREE.TubeGeometry(tc, 16, 0.025, 8), tan));
  tail.add(blob(0.04, 0.03, 0.03, white, 0.05, 0.02, 0.28));
  tail.position.set(-0.42, 0.18, 0);
  g.add(tail);
  let paddle = 0;
  let wag = 0;
  return {
    group: g,
    head,
    paddle: (v: number) => (paddle = v),
    wag: (v: number) => (wag = v),
    update(_dt: number, t: number) {
      const br = 1 + Math.sin(t * 2.2) * 0.03;
      body.scale.set(1, br, br);
      tail.rotation.y = Math.sin(t * (wag > 0 ? 14 : 1)) * (0.1 + wag * 0.5);
      ears[0].rotation.z = Math.sin(t * 0.7) > 0.95 ? 0.3 : 0;
      paws.forEach((p, i) => (p.rotation.y = Math.sin(t * 10 + i * Math.PI) * 0.15 * paddle));
      head.rotation.x = Math.sin(t * 0.5) * 0.02;
    },
  };
}

/**
 * The real dog (a Labrador, CC-BY kenchoo), posed lying down asleep: the rig has its feet on
 * separate IK bones, so after folding the legs the feet are carried along with the lower legs.
 * Facing +x like the procedural one; about 0.9 m nose to tail.
 */
export function realDog(): ReturnType<typeof sleepingDog> | null {
  const o = instance('dog');
  if (!o) return null;
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh) m.visible = false;
    if (m.isMesh) m.material = (m.material as THREE.Material).clone();
  });
  o.updateMatrixWorld(true);
  const B = (n: string) => o.getObjectByName(n) as THREE.Bone;
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
  const rot = (b: THREE.Object3D, axis: THREE.Vector3, a: number) => {
    qa.setFromAxisAngle(axis, a);
    b.parent!.getWorldQuaternion(qb);
    b.getWorldQuaternion(qc);
    b.quaternion.copy(qb.invert().multiply(qa.multiply(qc)));
    b.updateMatrixWorld(true);
  };
  const aim = (b: THREE.Object3D, d: [number, number, number]) => {
    const ch = b.children.find((c) => (c as THREE.Bone).isBone)!;
    const cur = ch.getWorldPosition(new THREE.Vector3()).sub(b.getWorldPosition(new THREE.Vector3())).normalize();
    qa.setFromUnitVectors(cur, new THREE.Vector3(...d).normalize());
    b.parent!.getWorldQuaternion(qb);
    b.getWorldQuaternion(qc);
    b.quaternion.copy(qb.invert().multiply(qa.multiply(qc)));
    b.updateMatrixWorld(true);
  };
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  const FEET: [string, string, number][] = [['IKFrontLegL_47', 'FrontLowerLegL_16', 1.3], ['IKFrontLegR_51', 'FrontLowerLegR_19', 1.3], ['IKBackLegL_45', 'BackLowerLegL_24', 1.1], ['IKBackLegR_49', 'BackLowerLegR_28', 1.1]];
  const rel = FEET.map(([ik, lo, flat]) => ({ ik: B(ik), lo: B(lo), flat, m: B(lo).matrixWorld.clone().invert().multiply(B(ik).matrixWorld) }));
  // fold: elbows down, forearms forward on the floor; hind legs tucked, hocks flat; head down
  aim(B('FrontUpperLegL_17'), [0.05, -0.8, -0.45]);
  aim(B('FrontUpperLegR_20'), [-0.05, -0.8, -0.45]);
  rot(B('FrontLowerLegL_16'), X, -1.5);
  rot(B('FrontLowerLegR_19'), X, -1.5);
  aim(B('BackLegL_26'), [0.35, -0.55, 0.75]);
  aim(B('BackLegR_30'), [-0.35, -0.55, 0.75]);
  aim(B('BackUpperLegL_25'), [0.12, -0.08, -1]);
  aim(B('BackUpperLegR_29'), [-0.12, -0.08, -1]);
  rot(B('BackLowerLegL_24'), X, -1.45);
  rot(B('BackLowerLegR_28'), X, -1.45);
  rot(B('Neck1_14'), X, 0.42);
  rot(B('Neck2_13'), X, 0.15);
  rot(B('Head_1'), X, 0.15);
  for (const t of ['Tail1_37', 'Tail2_36', 'Tail3_35']) rot(B(t), Y, 0.5);
  const carry = () => {
    for (const r of rel) {
      const w = r.lo.matrixWorld.clone().multiply(r.m);
      r.ik.parent!.matrixWorld.clone().invert().multiply(w).decompose(r.ik.position, r.ik.quaternion, r.ik.scale);
      r.ik.updateMatrixWorld(true);
      rot(r.ik, X, r.flat);
    }
  };
  carry();
  // the pose's rest, to animate around
  const names = ['Torso2_22', 'Tail4_34', 'Tail5_33', 'Tail6_32', 'Ear2L_4', 'FrontLowerLegL_16', 'FrontLowerLegR_19', 'Head_1'];
  const rest = Object.fromEntries(names.map((n) => [n, B(n).quaternion.clone()]));
  // size, ground, facing +x
  const g = new THREE.Group();
  const bb = new THREE.Box3().setFromObject(o, true);
  const k = 1.05 / (bb.max.z - bb.min.z);
  o.scale.setScalar(k);
  o.position.set(-((bb.min.x + bb.max.x) / 2) * k, -bb.min.y * k, -((bb.min.z + bb.max.z) / 2) * k);
  const inner = new THREE.Group();
  inner.add(o);
  inner.rotation.y = Math.PI / 2;
  g.add(inner);
  const head = B('Head_1');
  let paddle = 0, wag = 0;
  return {
    group: g,
    head: head as unknown as THREE.Group,
    paddle: (v: number) => (paddle = v),
    wag: (v: number) => (wag = v),
    update(_dt: number, t: number) {
      for (const n of names) B(n).quaternion.copy(rest[n]);
      // breathing, tail, an ear, the paws running in the dream
      B('Torso2_22').rotateX(Math.sin(t * 2.2) * 0.025);
      const ta = Math.sin(t * (wag > 0 ? 14 : 1.2)) * (0.05 + wag * 0.35);
      for (const n of ['Tail4_34', 'Tail5_33', 'Tail6_32']) B(n).rotateY(ta);
      if (Math.sin(t * 0.7) > 0.96) B('Ear2L_4').rotateX(0.3);
      if (paddle > 0) {
        B('FrontLowerLegL_16').rotateX(Math.sin(t * 11) * 0.25 * paddle);
        B('FrontLowerLegR_19').rotateX(Math.sin(t * 11 + Math.PI) * 0.25 * paddle);
      }
      B('Head_1').rotateX(Math.sin(t * 0.5) * 0.02);
      o.updateMatrixWorld(true);
      carry();
    },
  };
}

/**
 * The photoscanned dog, really asleep on its side (CC-BY sv.stats): no skeleton, so it only
 * breathes and twitches. Head towards -x (legs towards the viewer); about 1 m long.
 */
export function photoDog(): ReturnType<typeof sleepingDog> | null {
  const o = instance('dogSleep');
  if (!o) return null;
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.isMesh) m.material = (m.material as THREE.Material).clone();
  });
  o.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(o, true);
  const c = bb.getCenter(new THREE.Vector3());
  const len = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
  const k = 1.0 / len;
  // where the head is, in the model (found by looking at it from above): towards +z, a bit -x
  const hd = new THREE.Vector3(-0.22, 0, 0.97).normalize();
  const head = new THREE.Object3D();
  head.position.set(c.x + hd.x * len * 0.42, c.y, c.z + hd.z * len * 0.42);
  o.add(head);
  const pivot = new THREE.Group();
  o.position.set(-c.x, -bb.min.y, -c.z);
  pivot.add(o);
  pivot.scale.setScalar(k);
  const inner = new THREE.Group();
  inner.add(pivot);
  inner.rotation.y = Math.PI / 2 + 0.22 + Math.PI;
  const g = new THREE.Group();
  g.add(inner);
  let paddle = 0, wag = 0;
  return {
    group: g,
    head: head as unknown as THREE.Group,
    paddle: (v: number) => (paddle = v),
    wag: (v: number) => (wag = v),
    update(_dt: number, t: number) {
      // breathing: the ribs rise and fall; a shiver when it dreams of running, a wriggle when happy
      pivot.scale.set(k, k * (1 + Math.sin(t * 2.2) * 0.025), k);
      inner.rotation.z = paddle ? Math.sin(t * 23) * 0.008 : 0;
      inner.position.y = wag ? Math.abs(Math.sin(t * 9)) * 0.008 * wag : 0;
    },
  };
}

/** The same dog awake, standing (the rigged Labrador, its idle animation): only for trotting off. */
function standingDog() {
  const o = instance('dog');
  if (!o) return null;
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh) m.visible = false;
    if (m.isMesh) m.material = (m.material as THREE.Material).clone();
  });
  const bb = new THREE.Box3().setFromObject(o, true);
  const k = 1.05 / (bb.max.z - bb.min.z);
  o.scale.setScalar(k);
  o.position.set(-((bb.min.x + bb.max.x) / 2) * k, -bb.min.y * k, -((bb.min.z + bb.max.z) / 2) * k);
  const g = new THREE.Group();
  g.add(o);
  const mixer = new THREE.AnimationMixer(o);
  const cl = clips('dog')[0];
  if (cl) mixer.clipAction(cl).play();
  return { group: g, update: (dt: number) => mixer.update(dt) };
}

/**
 * The third dream: not his. A dog is dreaming, in a room made of night and moonlight, and its
 * dreams float over it in a bubble. Give it what it dreams of, one thing after the other, and it
 * wakes happy and trots off; under its blanket, the next suitcase.
 */
export function createVgCane(g: Game): Location {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1020);
  scene.fog = new THREE.Fog(0x0a1020, 6, 16);
  scene.userData.envIntensity = 0.1;
  scene.add(new THREE.HemisphereLight(0x9ab0ff, 0x1a1020, 0.3));
  const W = 7, D = 6, H = 3.4;
  const floor = mesh(new THREE.PlaneGeometry(W, D), woodMaterial({ base: '#5a4a5a', plank: true, repeat: [2, 2] }), 0, 0, 0, false);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  // walls: midnight blue with painted stars
  const starTex = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#1a2448';
    c.fillRect(0, 0, w, h);
    noise(c, w, h, 4000, 0.06);
    c.fillStyle = '#e8d890';
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * w, y = Math.random() * h * 0.8, r = 2 + Math.random() * 4;
      c.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2, rr = k % 2 ? r * 0.45 : r;
        c.lineTo(x + Math.sin(a) * rr, y - Math.cos(a) * rr);
      }
      c.fill();
    }
  });
  starTex.wrapS = THREE.RepeatWrapping;
  starTex.repeat.set(2, 1);
  const wallM = new THREE.MeshStandardMaterial({ map: starTex, roughness: 0.9 });
  for (const [x, z, r, w] of [[0, -D / 2, 0, W], [-W / 2, 0, Math.PI / 2, D], [W / 2, 0, -Math.PI / 2, D], [0, D / 2, Math.PI, W]] as const) {
    const wl = mesh(new THREE.PlaneGeometry(w, H), wallM, x, H / 2, z, false);
    wl.rotation.y = r;
    scene.add(wl);
  }
  const ceil = mesh(new THREE.PlaneGeometry(W, D), mat(0x101830), 0, H, 0, false);
  ceil.rotation.x = Math.PI / 2;
  scene.add(ceil);
  // a round window with a big moon
  const moonTex = canvasTex(256, 256, (c, w) => {
    c.fillStyle = '#0a1430';
    c.fillRect(0, 0, w, w);
    const gr = c.createRadialGradient(w * 0.55, w * 0.45, 10, w * 0.55, w * 0.45, 70);
    gr.addColorStop(0, '#fff8e0');
    gr.addColorStop(0.8, '#e8d8a8');
    gr.addColorStop(1, 'rgba(232,216,168,0)');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, w);
  });
  scene.add(mesh(new THREE.CircleGeometry(0.7, 40), new THREE.MeshBasicMaterial({ map: moonTex }), -1.6, 2.1, -D / 2 + 0.01, false));
  const ring = mesh(new THREE.TorusGeometry(0.72, 0.05, 10, 40), woodMaterial({ base: '#e0d6c0' }), -1.6, 2.1, -D / 2 + 0.03);
  scene.add(ring);
  const moonL = new THREE.SpotLight(0xb8c8ff, 22, 10, 0.5, 0.6, 1.3);
  moonL.position.set(-1.6, 2.1, -D / 2 + 0.2);
  moonL.target.position.set(0.4, 0, 0.4);
  moonL.castShadow = true;
  moonL.shadow.mapSize.set(1024, 1024);
  scene.add(moonL, moonL.target);
  const lampL = new THREE.PointLight(0xffc890, 3.5, 6, 1.6);
  lampL.position.set(2.2, 1.4, -1.6);
  scene.add(lampL);
  // a lamp on a little table
  const side = new THREE.Group();
  side.add(rbox(0.5, 0.6, 0.4, 0.03, woodMaterial({ base: '#4a3424' }), 0, 0.3, 0));
  side.add(lathe([[0.001, 0], [0.08, 0], [0.05, 0.05], [0.03, 0.3]], mat(0xd8c8a8), 0, 0.6, 0));
  side.add(mesh(new THREE.CylinderGeometry(0.1, 0.18, 0.2, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xffe0b0, emissive: 0xffb070, emissiveIntensity: 0.7, side: THREE.DoubleSide }), 0, 1.0, 0, false));
  side.position.set(2.2, 0, -1.8);
  scene.add(side);
  // the rug, and the old suitcase the dog has made its bed on (an old blanket on top)
  const rug = mesh(new THREE.CircleGeometry(1.3, 40), mat(0x6a3a4a, { roughness: 1 }), 0.4, 0.004, 0.3, false);
  rug.rotation.x = -Math.PI / 2;
  scene.add(rug);
  const sc = suitcase(1.25, 4, 0.6);
  sc.position.set(0.4, 0.005, 0.3);
  sc.rotation.y = -0.4;
  scene.add(sc);
  const scTop = new THREE.Box3().setFromObject(sc, true).max.y;
  const blanket = drapedSheet(1.2, 0.9, 0.05);
  (blanket.material as THREE.MeshStandardMaterial).color.set(0x8a7a6a);
  blanket.rotation.set(-Math.PI / 2, 0, -0.4);
  blanket.position.set(0.4, scTop + 0.01, 0.3);
  scene.add(blanket);
  const scL = new THREE.PointLight(0xfff0d0, 0, 2.5, 1.5);
  scL.position.set(0.4, scTop + 0.7, 0.6);
  scene.add(scL);
  const photo = photoDog();
  const real = photo ?? realDog();
  const dog = real ?? sleepingDog();
  dog.group.position.set(0.42, scTop + 0.01, 0.3);
  dog.group.rotation.y = -0.4;
  if (!real) dog.group.scale.setScalar(1.15);
  scene.add(dog.group);
  dog.group.updateMatrixWorld(true);
  // head to tail, for the stroking: from the dog's own head
  const headDir = dog.head.getWorldPosition(new THREE.Vector3()).sub(dog.group.position).setY(0).normalize();
  // awake, it stands and trots off
  const walker = photo ? standingDog() : null;
  if (walker) {
    walker.group.visible = false;
    scene.add(walker.group);
  }
  // the thought bubble
  const bubble = new THREE.Group();
  const bubM = new THREE.SpriteMaterial({ map: bubbleTex('ball'), transparent: true, depthWrite: false, alphaTest: 0.02, fog: false });
  const bub = new THREE.Sprite(bubM);
  bub.scale.set(0.75, 0.75, 1);
  bubble.add(bub);
  const dotTex = canvasTex(64, 64, (c, w) => {
    c.clearRect(0, 0, w, w);
    c.fillStyle = '#f2eee4';
    c.beginPath();
    c.arc(w / 2, w / 2, w / 2 - 2, 0, Math.PI * 2);
    c.fill();
  });
  for (const [x, y, sz] of [[0.32, -0.45, 0.12], [0.45, -0.62, 0.07]]) {
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, opacity: 0.9, depthWrite: false, alphaTest: 0.02, fog: false }));
    dot.scale.set(sz, sz, 1);
    dot.position.set(x, y, 0);
    bubble.add(dot);
  }
  bubble.position.set(0.0, scTop + 1.3, 0.4);
  bubble.traverse((o) => (o.userData.noPick = true));
  fx(bubble);
  scene.add(bubble);
  // hearts, when it likes the stroking
  const heartTex = canvasTex(64, 64, (c, w) => {
    c.clearRect(0, 0, w, w);
    c.fillStyle = '#f2e6e0';
    c.beginPath();
    c.moveTo(32, 54);
    c.bezierCurveTo(4, 34, 10, 8, 32, 22);
    c.bezierCurveTo(54, 8, 60, 34, 32, 54);
    c.fill();
  });
  const hearts: THREE.Sprite[] = [];
  const heart = (at: THREE.Vector3) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTex, transparent: true, depthWrite: false, alphaTest: 0.02, fog: false }));
    sp.scale.setScalar(0.08);
    sp.position.copy(at).add(new THREE.Vector3(0, 0.1, 0));
    sp.userData = { t: 0, noPick: true };
    fx(sp);
    scene.add(sp);
    hearts.push(sp);
  };

  // ---------------- the things in the room ----------------
  const ballTex = (red: boolean) => canvasTex(128, 64, (c, w, h) => {
    c.fillStyle = red ? '#c4101a' : '#e8e4d8';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = red ? '#f2e8d0' : '#8a8a80';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(0, h * 0.3);
    c.bezierCurveTo(w * 0.3, h * 0.9, w * 0.7, h * 0.1, w, h * 0.7);
    c.stroke();
  });
  const ball = mesh(new THREE.SphereGeometry(0.07, 20, 14), new THREE.MeshStandardMaterial({ map: ballTex(true), roughness: 0.5 }), -1.8, 0.07, 1.4);
  scene.add(ball);
  const ball2 = mesh(new THREE.SphereGeometry(0.065, 20, 14), new THREE.MeshStandardMaterial({ map: ballTex(false), roughness: 0.8 }), 1.6, 0.065, 1.9);
  scene.add(ball2);
  const stick = cyl(0.018, 0.022, 0.6, woodMaterial({ base: '#6a4a2a' }), -2.2, 0.02, -0.6, 8);
  stick.rotation.z = Math.PI / 2;
  stick.rotation.y = 0.4;
  scene.add(stick);
  const bone = new THREE.Group();
  bone.add(cyl(0.025, 0.025, 0.22, mat(0xf0e8d4, { roughness: 0.6 }), 0, 0, 0, 10).rotateZ(Math.PI / 2));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bone.add(blob(0.035, 0.035, 0.035, mat(0xf0e8d4, { roughness: 0.6 }), sx * 0.12, 0, sz * 0.025));
  // the bone is shut in the toy box by the wall, with a rubber duck and a rag doll
  const box = new THREE.Group();
  const bw = woodMaterial({ base: '#7a5a3a' });
  box.add(rbox(0.7, 0.36, 0.42, 0.02, bw, 0, 0.18, 0));
  const lidP = new THREE.Group();
  lidP.add(rbox(0.72, 0.04, 0.44, 0.02, bw, 0, 0.02, 0.22));
  lidP.position.set(0, 0.36, -0.22);
  box.add(lidP);
  bone.position.set(-0.08, 0.3, 0.02);
  bone.rotation.y = 0.5;
  box.add(bone);
  const duck = blob(0.06, 0.05, 0.05, mat(0xe8c840, { roughness: 0.5 }), 0.18, 0.32, 0);
  box.add(duck);
  box.position.set(2.5, 0, 0.9);
  box.rotation.y = -1.2;
  scene.add(box);
  const bowl = lathe([[0.001, 0], [0.12, 0], [0.16, 0.07], [0.14, 0.08], [0.1, 0.02], [0.001, 0.02]], mat(0x2a4a8a, { roughness: 0.4, metalness: 0.2 }), 2.2, 0, 1.9, 24);
  scene.add(bowl);
  const slipper = prop('shoe', { width: 0.24, grey: 0.4 });
  const slip = slipper ?? rbox(0.24, 0.08, 0.1, 0.03, mat(0x7a5a8a), 0, 0.04, 0);
  slip.position.set(-0.9, 0, 1.9);
  slip.rotation.y = 1.0;
  scene.add(slip);
  const cat = prop('catStatue', { height: 0.38, grey: 0.6 });
  if (cat) {
    cat.position.set(-2.4, 0, 0.6);
    cat.rotation.y = 0.9;
    scene.add(cat);
  }
  const motes = dust([-3, 0.2, -2.5], [3, 3, 2.5], 120);
  scene.add(motes.points);

  const hDog = hitBox(1.1, 0.45, 0.6, 0.4, scTop + 0.2, 0.3, 'dog');
  hDog.rotation.y = -0.4;
  const hBall = hitBox(0.3, 0.25, 0.3, -1.8, 0.1, 1.4, 'ball');
  const hBall2 = hitBox(0.3, 0.25, 0.3, 1.6, 0.1, 1.9, 'ball2');
  const hBox = hitBox(0.8, 0.5, 0.6, 2.5, 0.25, 0.9, 'box');
  const hSlip = hitBox(0.4, 0.2, 0.3, -0.9, 0.1, 1.9, 'slipper');
  const hStick = hitBox(0.7, 0.2, 0.3, -2.2, 0.1, -0.6, 'stick');
  const hCat = hitBox(0.4, 0.5, 0.4, -2.4, 0.25, 0.6, 'cat');
  const hBowl = hitBox(0.4, 0.2, 0.4, 2.2, 0.1, 1.9, 'bowl');
  const hCase = hitBox(1.3, 0.6, 0.9, 0.4, 0.3, 0.3, 'case');
  hCase.rotation.y = -0.4;
  scene.add(hDog, hBall, hBall2, hBox, hSlip, hStick, hCat, hBowl, hCase);

  const DREAM = ['ball', 'stick', 'bone', 'hand'] as const;
  const step = () => Number(g.flag('vg.dogStep') ?? 0);
  const sync = () => {
    const s = step();
    const done = !!g.flag('vg.d3');
    bubble.visible = !done && s < 4;
    if (s < 4) bubM.map = bubbleTex(DREAM[s]);
    bubM.needsUpdate = true;
    dog.group.visible = !done;
    blanket.visible = !done;
    scL.intensity = done && !g.flag('vg.d3b') ? 5 : 0;
    ball.visible = s < 1;
    stick.visible = s < 2;
    lidP.rotation.x = g.flag('vg.boxOpen') ? -1.9 : 0;
    bone.visible = s < 3;
  };
  sync();
  const advance = async () => {
    const s = step() + 1;
    g.set('vg.dogStep', s);
    dog.wag(1);
    g.audio.sfx('breath');
    await sleep(900);
    dog.wag(0);
    if (s < 4) {
      // the bubble pops and another dream comes up
      bubble.scale.setScalar(0.01);
      sync();
      for (let i = 0; i <= 12; i++) {
        bubble.scale.setScalar(i / 12);
        await sleep(30);
      }
      return g.say([{ who: 'diego', key: 'vg.dogNext' + s }]);
    }
    // all of them: it wakes, stretches, and trots out through the wall like a dream does
    bubble.visible = false;
    await g.view('main', 0.8);
    await g.say([{ who: 'diego', key: 'vg.dogWake1' }]);
    const mover = walker ? walker.group : dog.group;
    if (walker) {
      // it gets up: the sleeping one goes, the standing one is there, facing where it goes
      walker.group.position.set(dog.group.position.x, 0.02 + scTop, dog.group.position.z);
      walker.group.rotation.y = Math.atan2(3.4, 1.2);
      dog.group.visible = false;
      walker.group.visible = true;
      g.audio.sfx('breath');
      await sleep(700);
    }
    const from = mover.position.clone();
    for (let i = 0; i <= 50; i++) {
      const k = i / 50;
      mover.position.set(from.x + k * 3.4, Math.max(0, from.y * (1 - k * 3)) + Math.abs(Math.sin(k * 20)) * 0.04, from.z + k * 1.2);
      dog.wag(1);
      mover.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && k > 0.6) {
          m.transparent = true;
          m.opacity = 1 - (k - 0.6) / 0.4;
        }
      });
      await sleep(40);
    }
    if (walker) walker.group.visible = false;
    g.set('vg.d3');
    sync();
    g.audio.sfx('clunk');
    await g.say([{ who: 'diego', key: 'vg.dogWake2' }]);
  };
  const wrong = (key = 'vg.dogWrong') => {
    g.audio.sfx('wrong');
    return g.say(key);
  };
  // throw something across the room: the dog's paws run in its sleep
  const fling = async (o: THREE.Object3D, to: THREE.Vector3, spin = 0.3) => {
    g.audio.sfx('pickup');
    dog.paddle(1);
    const p0 = o.position.clone();
    for (let i = 0; i <= 40; i++) {
      const k = i / 40;
      o.position.lerpVectors(p0, to, k);
      o.position.y = p0.y + Math.abs(Math.sin(k * Math.PI * 2.5)) * (1.2 * (1 - k));
      o.rotation.x += spin;
      if (i === 16 || i === 32) g.audio.sfx('thud');
      await sleep(30);
    }
    dog.paddle(0);
    o.position.copy(p0);
  };

  // stroking: along the fur (head to tail) it likes it; against the fur it grumbles
  let joy = 0, lastP: THREE.Vector3 | null = null, against = 0, grumbled = false, petT = 0;
  const interactions: Interaction[] = [
    {
      kind: 'rub',
      obj: hDog,
      when: () => g.viewName === 'pet' && step() === 3 && !g.flag('vg.d3'),
      onRub: (_uv, p) => {
        if (lastP) {
          const d = p.clone().sub(lastP);
          d.y = 0;
          const along = -d.dot(headDir);
          if (along > 0) {
            joy += along;
            against = Math.max(0, against - along * 0.5);
            dog.wag(Math.min(1, joy / 1.2));
            const now = performance.now();
            if (now - petT > 260) {
              petT = now;
              heart(p);
            }
          } else {
            against -= along;
            if (against > 0.12 && !grumbled) {
              grumbled = true;
              joy = Math.max(0, joy - 0.5);
              dog.wag(0);
              g.audio.rec('growl', { gain: 0.25, dur: 1.2 });
              void g.say('vg.dogAgainst');
            }
          }
        }
        lastP = p.clone();
      },
      onEnd: async () => {
        lastP = null;
        against = 0;
        grumbled = false;
        if (joy >= 1.6) {
          joy = 0;
          await g.say([{ who: 'diego', key: 'vg.dogPetDone' }]);
          await advance();
        } else if (joy > 0.8 && !g.flag('vg.petHalf')) {
          g.set('vg.petHalf');
          await g.say('vg.dogPetHalf');
        }
      },
    },
  ];

  const hotspots: Hotspot[] = [
    { id: 'ball', obj: hBall, when: () => step() < 1, tap: async (item) => {
      if (item) return g.nope();
      if (step() !== 0) return wrong();
      await fling(ball, new THREE.Vector3(2.6, 0.07, -2.4));
      return advance();
    } },
    { id: 'ball2', obj: hBall2, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      return step() === 0 ? wrong('vg.dogBall2') : wrong();
    } },
    { id: 'stick', obj: hStick, when: () => step() < 2, tap: async (item) => {
      if (item) return g.nope();
      if (step() !== 1) return wrong();
      await fling(stick, new THREE.Vector3(-0.4, 0.03, -2.6), 0.5);
      return advance();
    } },
    { id: 'box', obj: hBox, view: 'box', tap: async (item) => {
      if (item) return g.nope();
      if (!g.flag('vg.boxOpen')) {
        g.set('vg.boxOpen');
        g.audio.sfx('creak');
        for (let i = 0; i <= 15; i++) {
          lidP.rotation.x = -1.9 * (i / 15);
          await sleep(30);
        }
        return g.say(step() < 3 ? 'vg.boxOpen' : 'vg.boxEmpty');
      }
      if (step() < 3 && bone.visible) {
        if (step() !== 2) return wrong();
        // put it under its nose
        g.audio.sfx('pickup');
        const p0 = bone.getWorldPosition(new THREE.Vector3());
        scene.attach(bone);
        const p1 = dog.head.getWorldPosition(new THREE.Vector3()).add(headDir.clone().multiplyScalar(0.2)).add(new THREE.Vector3(0, -0.05, 0));
        for (let i = 0; i <= 25; i++) {
          bone.position.lerpVectors(p0, p1, i / 25);
          bone.position.y += Math.sin((i / 25) * Math.PI) * 0.4;
          await sleep(30);
        }
        await g.say([{ who: 'diego', key: 'vg.dogBone' }]);
        return advance();
      }
      return g.say('vg.boxEmpty');
    } },
    { id: 'slipper', obj: hSlip, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      return wrong();
    } },
    { id: 'cat', obj: hCat, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      return wrong('vg.dogCat');
    } },
    { id: 'bowl', obj: hBowl, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      return g.say('vg.bowl');
    } },
    { id: 'dog', obj: hDog, view: 'dog', when: () => !g.flag('vg.d3'), tap: async (item) => {
      if (item) return g.nope();
      if (step() === 3) {
        await g.view('pet', 0.9);
        return g.say('vg.dogPet');
      }
      return g.say('vg.dog' + Math.min(step(), 2));
    } },
    { id: 'case', obj: hCase, when: () => !!g.flag('vg.d3'), tap: async (item) => {
      if (item) return g.nope();
      g.set('vg.d3b');
      await g.say([{ who: 'diego', key: 'vg.dogCase' }]);
      g.audio.sfx('unlock');
      return dive(g, 'vg_cella');
    } },
  ];

  const petPos = new THREE.Vector3(0.42, scTop + 0.62, 0.3).add(new THREE.Vector3(-headDir.z, 0, headDir.x).multiplyScalar(0.75));
  return {
    id: 'vg_cane',
    nameKey: 'place.vgCane',
    next: ['vg_cella'],
    scene,
    drone: 'map',
    startView: 'main',
    exitTo: 'vg_vetrina',
    views: {
      main: { pos: [0.2, 1.7, 3.6], look: [0.2, 0.6, -0.4], yaw: 60, pitch: 18, fov: 62 },
      dog: { pos: [0.9, 1.35, 1.85], look: [0.4, scTop + 0.15, 0.3], parent: 'main', yaw: 25, pitch: 15 },
      pet: { pos: petPos.toArray() as [number, number, number], look: [0.42, scTop + 0.15, 0.3], parent: 'main', yaw: 10, pitch: 8, fov: 50 },
      box: { pos: [1.9, 1.2, 1.9], look: [2.5, 0.25, 0.9], parent: 'main', yaw: 25, pitch: 15 },
    },
    hotspots,
    interactions,
    update: (dt, time) => {
      dog.update(dt, time);
      if (walker?.group.visible) walker.update(dt);
      motes.update(dt, time);
      bubble.position.y = scTop + 1.3 + Math.sin(time * 1.2) * 0.04;
      bub.material.rotation = Math.sin(time * 0.8) * 0.05;
      for (let i = hearts.length - 1; i >= 0; i--) {
        const h = hearts[i];
        h.userData.t += dt;
        h.position.y += dt * 0.25;
        (h.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - h.userData.t / 1.2);
        if (h.userData.t > 1.2) {
          scene.remove(h);
          hearts.splice(i, 1);
        }
      }
    },
    enter: async () => {
      sync();
      if (!g.flag('vg.caneIn')) {
        g.set('vg.caneIn');
        await sleep(500);
        await g.say([{ who: 'diego', key: 'vg.cane1' }, { who: 'diego', key: 'vg.cane2' }]);
      }
    },
    hint: () => vgHint(g),
  };
}
