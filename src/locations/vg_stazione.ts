import * as THREE from 'three';
import { Game, Location, Hotspot } from '../game';
import { rbox, mesh, mat, hitBox, canvasTex, noise, woodMaterial, cyl, textPlane, stoneMaterial, fx } from '../builders';
import { prop } from '../models';
import { realCharacters, realGuest } from '../characters_real';
import { t } from '../i18n';
import { packSuitcase } from '../minigames';
import { sleep, suitcase, vgHint } from './vg_common';

/** falling snow: the mountain is already here, in the dream */
export function snow(min: [number, number, number], max: [number, number, number], n = 600) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = min[0] + Math.random() * (max[0] - min[0]);
    pos[i * 3 + 1] = min[1] + Math.random() * (max[1] - min[1]);
    pos[i * 3 + 2] = min[2] + Math.random() * (max[2] - min[2]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const flake = canvasTex(32, 32, (c) => {
    const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr;
    c.fillRect(0, 0, 32, 32);
  });
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: flake, size: 0.05, transparent: true, depthWrite: false, opacity: 0.8 }));
  pts.userData.noPick = true;
  fx(pts);
  return {
    points: pts,
    update(dt: number, time: number) {
      for (let i = 0; i < n; i++) {
        let y = pos[i * 3 + 1] - dt * (0.35 + (i % 7) * 0.04);
        if (y < min[1]) y = max[1];
        pos[i * 3 + 1] = y;
        pos[i * 3] += Math.sin(time * 0.8 + i) * dt * 0.08;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/** a railway carriage, seen from outside: dark green, cream band, lit windows, the door open */
export function carriage(len = 13) {
  const g = new THREE.Group();
  const green = mat(0x1d3328, { roughness: 0.45, metalness: 0.25 });
  const cream = mat(0xcfc3a0, { roughness: 0.5 });
  const H = 2.7, Wd = 2.8;
  // body: a box with a curved roof
  g.add(rbox(len, H, Wd, 0.08, green, 0, H / 2 + 0.55, 0));
  const roof = mesh(new THREE.CylinderGeometry(Wd / 2 + 0.02, Wd / 2 + 0.02, len + 0.02, 24, 1, false, 0.6, Math.PI - 1.2), mat(0x2a2a28, { roughness: 0.6, metalness: 0.3 }), 0, H + 0.55 - 0.85, 0);
  roof.rotation.z = Math.PI / 2;
  (roof.material as THREE.Material).side = THREE.DoubleSide;
  g.add(roof);
  g.add(rbox(len + 0.02, 0.12, Wd + 0.02, 0.02, cream, 0, 1.55, 0));
  g.add(rbox(len + 0.02, 0.05, Wd + 0.02, 0.01, cream, 0, 2.95, 0));
  // windows, lit warm; the door near the end
  const lit = new THREE.MeshStandardMaterial({ color: 0x2a1a0a, emissive: 0xffc070, emissiveIntensity: 1.1, roughness: 0.2 });
  const frameM = mat(0x8a7a50, { metalness: 0.7, roughness: 0.35 });
  const doorX = len / 2 - 1.1;
  for (let x = -len / 2 + 1.2; x < doorX - 0.9; x += 1.35) {
    const w = mesh(new THREE.PlaneGeometry(0.95, 0.75), lit, x, 2.15, Wd / 2 + 0.01, false);
    g.add(w);
    g.add(rbox(1.02, 0.04, 0.04, 0.01, frameM, x, 2.54, Wd / 2 + 0.02));
    g.add(rbox(1.02, 0.04, 0.04, 0.01, frameM, x, 1.76, Wd / 2 + 0.02));
  }
  // the open door: a dark lit recess and two steps
  g.add(mesh(new THREE.PlaneGeometry(0.9, 2.1), new THREE.MeshStandardMaterial({ color: 0x1a120a, emissive: 0x6a4420, emissiveIntensity: 0.6 }), doorX, 1.6, Wd / 2 + 0.005, false));
  for (let k = 0; k < 2; k++) g.add(rbox(0.9, 0.05, 0.25, 0.01, mat(0x3a3a38, { metalness: 0.6 }), doorX, 0.25 + k * 0.28, Wd / 2 + 0.1 - k * 0.1));
  for (const s of [-1, 1]) g.add(cyl(0.015, 0.015, 1.4, frameM, doorX + s * 0.5, 1.4, Wd / 2 + 0.06, 6));
  // bogies and wheels
  for (const bx of [-len / 2 + 1.8, len / 2 - 1.8]) {
    g.add(rbox(2.4, 0.3, Wd - 0.4, 0.03, mat(0x111111, { metalness: 0.6 }), bx, 0.45, 0));
    for (const wx of [-0.7, 0.7]) for (const s of [-1, 1]) {
      const wh = cyl(0.42, 0.42, 0.1, mat(0x1a1a1a, { metalness: 0.8, roughness: 0.4 }), bx + wx, 0.42, s * (Wd / 2 - 0.35), 20);
      wh.rotation.x = Math.PI / 2;
      g.add(wh);
    }
  }
  const sign = textPlane(['2'], 0.3, 0.3, { bg: '#cfc3a0', fg: '#1d3328', size: 200, px: 128 });
  sign.position.set(-len / 2 + 0.6, 2.15, Wd / 2 + 0.02);
  g.add(sign);
  return { group: g, doorX, lit };
}

/**
 * The first dream: an old station at night, snow falling under the canopy. The train is in, the
 * doors open; on the bench his suitcase, overflowing, won't close. Next to it, the ticket.
 */
export function createVgStazione(g: Game): Location {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0d12);
  scene.fog = new THREE.Fog(0x0a0d12, 7, 22);
  scene.userData.envIntensity = 0.08;
  scene.add(new THREE.HemisphereLight(0x8aa0c0, 0x100c08, 0.18));
  // the platform: big worn slabs, the white edge, the drop to the rails
  const slab = stoneMaterial([6, 3], '#6a665e');
  const plat = rbox(24, 1.0, 6, 0.02, slab, 0, -0.5, 1.5);
  plat.receiveShadow = true;
  scene.add(plat);
  scene.add(rbox(24, 0.02, 0.18, 0.005, mat(0xd8d4c8, { roughness: 0.8 }), 0, 0.005, -1.35));
  const bed = mesh(new THREE.PlaneGeometry(24, 6), stoneMaterial([10, 3], '#2a2622'), 0, -1.0, -4, false);
  bed.rotation.x = -Math.PI / 2;
  scene.add(bed);
  for (const z of [-3.3, -1.9]) scene.add(rbox(24, 0.12, 0.08, 0.01, mat(0x6a6a68, { metalness: 0.9, roughness: 0.3 }), 0, -0.94, z));
  for (let x = -12; x < 12; x += 0.7) scene.add(rbox(0.2, 0.08, 2.4, 0.01, woodMaterial({ base: '#2a2018' }), x, -0.99, -2.6));
  // the train
  const train = carriage(14);
  train.group.position.set(-1.5, -0.98, -2.6);
  scene.add(train.group);
  const doorWorld = new THREE.Vector3(-1.5 + train.doorX, 0, -1.1);
  const carL = new THREE.PointLight(0xffc070, 4, 5, 1.6);
  carL.position.set(doorWorld.x, 1.4, -1.0);
  scene.add(carL);
  // the canopy: cast-iron columns and a roof, the clock, the sign
  const iron = mat(0x1e2420, { metalness: 0.6, roughness: 0.5 });
  for (const x of [-7, -2, 3, 8]) {
    scene.add(cyl(0.09, 0.11, 3.8, iron, x, 1.9, 2.2, 12));
    scene.add(cyl(0.18, 0.18, 0.12, iron, x, 0.06, 2.2, 12));
    const brace = rbox(1.6, 0.06, 0.06, 0.01, iron, x, 3.6, 1.6);
    brace.rotation.y = Math.PI / 2;
    scene.add(brace);
  }
  scene.add(rbox(20, 0.08, 4.4, 0.01, mat(0x1a1c1c, { roughness: 0.8 }), 0.5, 3.86, 1.2));
  // the station wall behind, with a lit window and the posters
  scene.add(mesh(new THREE.PlaneGeometry(24, 4.4), stoneMaterial([8, 2], '#7a6e5a'), 0, 2.0, 4.3, false).rotateY(Math.PI));
  const clock = new THREE.Group();
  const face = canvasTex(256, 256, (c, w) => {
    c.fillStyle = '#efe9dc';
    c.beginPath();
    c.arc(w / 2, w / 2, w / 2 - 4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#111';
    c.lineWidth = 10;
    c.stroke();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      c.lineWidth = k % 3 ? 4 : 9;
      c.beginPath();
      c.moveTo(w / 2 + Math.sin(a) * 96, w / 2 - Math.cos(a) * 96);
      c.lineTo(w / 2 + Math.sin(a) * 112, w / 2 - Math.cos(a) * 112);
      c.stroke();
    }
    // 11:58, two minutes to go
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(w / 2, w / 2);
    c.lineTo(w / 2 - 12, w / 2 - 60);
    c.stroke();
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(w / 2, w / 2);
    c.lineTo(w / 2 - 18, w / 2 - 92);
    c.stroke();
  });
  for (const s of [-1, 1]) {
    const f = mesh(new THREE.CircleGeometry(0.34, 32), new THREE.MeshStandardMaterial({ map: face, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0.35 }), 0, 0, s * 0.06, false);
    if (s < 0) f.rotation.y = Math.PI;
    clock.add(f);
  }
  clock.add(mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.1, 32), iron, 0, 0, 0).rotateX(Math.PI / 2));
  clock.add(cyl(0.02, 0.02, 0.4, iron, 0, 0.55, 0, 6));
  clock.position.set(0.5, 3.2, 1.0);
  scene.add(clock);
  const binario = textPlane([t('vg.platform')], 1.4, 0.32, { bg: '#1c3a6a', fg: '#ffffff', size: 120, px: 128, font: "bold 120px 'Helvetica Neue', Arial, sans-serif" });
  binario.position.set(-4.5, 3.25, 1.0);
  scene.add(binario);
  // lamps under the canopy
  const lampLights: THREE.PointLight[] = [];
  for (const x of [-4.5, 5.6]) {
    const lp = prop('streetLamp', { height: 3.4 });
    if (lp) {
      lp.position.set(x, 0, 3.6);
      lp.traverse((o) => (o.userData.noPick = true));
      scene.add(lp);
    }
    const l = new THREE.PointLight(0xffd8a0, 9, 9, 1.6);
    l.position.set(x, 3.0, 2.6);
    l.castShadow = x > 0;
    l.position.z = 3.3;
    scene.add(l);
    lampLights.push(l);
  }
  const fl = snow([-10, 0, -6], [10, 6, 0.4], 700);
  scene.add(fl.points);
  // steam from under the carriage
  const steamTex = canvasTex(128, 128, (c) => {
    const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(220,220,225,0.5)');
    gr.addColorStop(1, 'rgba(220,220,225,0)');
    c.fillStyle = gr;
    c.fillRect(0, 0, 128, 128);
  });
  const puffs: THREE.Sprite[] = [];
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0.5 }));
    sp.position.set(-6 + Math.random() * 10, 0, -1.4);
    sp.userData.phase = Math.random();
    sp.userData.noPick = true;
    fx(sp);
    scene.add(sp);
    puffs.push(sp);
  }

  // ---------------- the bench, the suitcase, the ticket ----------------
  const bench = new THREE.Group();
  const bw = woodMaterial({ base: '#5a4026' });
  for (let k = 0; k < 4; k++) bench.add(rbox(2.0, 0.04, 0.1, 0.01, bw, 0, 0.46, -0.18 + k * 0.12));
  for (let k = 0; k < 3; k++) bench.add(rbox(2.0, 0.1, 0.03, 0.01, bw, 0, 0.62 + k * 0.13, 0.28).rotateX(-0.15));
  for (const s of [-1, 1]) {
    bench.add(rbox(0.06, 0.46, 0.5, 0.01, iron, s * 0.85, 0.23, 0));
    bench.add(rbox(0.06, 0.5, 0.06, 0.01, iron, s * 0.85, 0.7, 0.3));
  }
  bench.position.set(1.2, 0, 3.55);
  bench.rotation.y = 0;
  scene.add(bench);
  // the overflowing suitcase: open lid, clothes spilling out
  const bag = new THREE.Group();
  const leather = mat(0x6a3e22, { roughness: 0.55 });
  bag.add(rbox(0.7, 0.18, 0.46, 0.03, leather, 0, 0.09, 0));
  const lid = new THREE.Group();
  lid.add(rbox(0.7, 0.06, 0.46, 0.03, leather, 0, 0.03, -0.23));
  lid.position.set(0, 0.18, 0.23);
  lid.rotation.x = -1.9;
  bag.add(lid);
  const spill = [0xb8b0a0, 0x2a4a7a, 0xc04030, 0xe8c050, 0x305a40, 0x8a8a90];
  spill.forEach((c, i) => {
    const s = rbox(0.24 + Math.random() * 0.2, 0.06, 0.2 + Math.random() * 0.12, 0.03, mat(c, { roughness: 0.9 }), -0.2 + (i % 3) * 0.2, 0.2 + Math.floor(i / 3) * 0.06, -0.08 + (i % 2) * 0.12);
    s.rotation.y = Math.random() - 0.5;
    s.rotation.z = (Math.random() - 0.5) * 0.4;
    bag.add(s);
  });
  // a striped beach umbrella sticking out: clearly the wrong trip
  const umb = cyl(0.012, 0.012, 0.9, mat(0xd8d0c0), 0.25, 0.45, 0.05, 6);
  umb.rotation.z = -0.9;
  bag.add(umb);
  bag.position.set(1.5, 0.48, 3.5);
  bag.rotation.y = 0.2;
  scene.add(bag);
  const packed = suitcase(0.7, 0);
  packed.position.set(1.5, 0.48, 3.5);
  packed.visible = false;
  scene.add(packed);
  const ticket = mesh(new THREE.PlaneGeometry(0.16, 0.08), new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#d8c9a0';
    c.fillRect(0, 0, w, h);
    noise(c, w, h, 900, 0.1);
    c.fillStyle = '#3a2a1a';
    c.font = 'bold 22px monospace';
    c.fillText('FS  2ª CL.', 16, 36);
    c.font = '18px monospace';
    c.fillText('13.III.75', 16, 70);
    c.fillText('→ CORTINA', 16, 100);
    c.strokeStyle = '#8a2a1a';
    c.strokeRect(170, 20, 70, 90);
  }), roughness: 0.9 }), 0.75, 0.505, 3.43, false);
  ticket.rotation.x = -Math.PI / 2;
  ticket.rotation.z = 0.3;
  scene.add(ticket);
  // the conductor by the door
  let conductor: ReturnType<typeof realGuest> | null = null;
  if (realCharacters()) {
    conductor = realGuest({ female: false, cloth: '#1a2230', hair: 'hairBuzzed', hat: 'kepi', hatColor: 0x1a2230 });
    conductor.group.position.set(doorWorld.x + 1.1, 0, -0.6);
    conductor.group.rotation.y = -0.6;
    conductor.group.traverse((o) => (o.userData.noPick = true));
    scene.add(conductor.group);
  }

  // more of a station: a porter's trolley with a trunk, a newspaper left on the bench, the timetable,
  // a pigeon pecking at crumbs, the lit waiting-room door
  const trolley = new THREE.Group();
  trolley.add(rbox(1.1, 0.05, 0.6, 0.01, woodMaterial({ base: '#4a3420' }), 0, 0.3, 0));
  for (const sx of [-0.4, 0.4]) for (const sz of [-0.25, 0.25]) {
    const w = cyl(0.1, 0.1, 0.04, iron, sx, 0.12, sz, 16);
    w.rotation.x = Math.PI / 2;
    trolley.add(w);
  }
  trolley.add(cyl(0.015, 0.015, 0.9, iron, -0.58, 0.7, 0, 6).rotateZ(0.35));
  const trunk = prop('trunkA', { width: 0.9, grey: 0.8 });
  if (trunk) {
    trunk.position.y = 0.33;
    trolley.add(trunk);
  }
  trolley.add(cyl(0.17, 0.17, 0.22, mat(0x6a5a48, { roughness: 0.8 }), 0.15, trunk ? 0.95 : 0.44, 0.05, 20));
  trolley.position.set(-2.6, 0, 2.9);
  trolley.rotation.y = 0.4;
  scene.add(trolley);
  const paper = mesh(new THREE.PlaneGeometry(0.34, 0.24), new THREE.MeshStandardMaterial({ map: canvasTex(256, 180, (c, w, h) => {
    c.fillStyle = '#d8d2c2';
    c.fillRect(0, 0, w, h);
    noise(c, w, h, 900, 0.1);
    c.fillStyle = '#1a1a1a';
    c.font = "bold 26px 'Times New Roman', serif";
    c.fillText('IL GAZZETTINO', 18, 34);
    c.fillRect(14, 44, w - 28, 3);
    for (let k = 0; k < 7; k++) c.fillRect(18 + (k % 2) * 116, 60 + Math.floor(k / 2) * 26, 100, 10);
  }), roughness: 0.9, side: THREE.DoubleSide }), 1.85, 0.5, 3.5, false);
  paper.rotation.x = -Math.PI / 2;
  paper.rotation.z = -0.5;
  scene.add(paper);
  const board = textPlane([t('vg.board1'), t('vg.board2'), t('vg.board3'), t('vg.board4')], 1.6, 1.0, { bg: '#141414', fg: '#e8e0c8', size: 30, px: 256, font: "28px 'Courier New', monospace", align: 'left', border: '#3a3a38' });
  board.position.set(3.6, 2.2, 4.28);
  board.rotation.y = Math.PI;
  scene.add(board);
  const waitDoor = mesh(new THREE.PlaneGeometry(1.0, 2.2), new THREE.MeshStandardMaterial({ color: 0x2a1a0a, emissive: 0xffc070, emissiveIntensity: 0.22 }), -1.0, 1.1, 4.28, false);
  waitDoor.rotation.y = Math.PI;
  scene.add(waitDoor);
  const waitSign = textPlane([t('vg.waiting')], 1.1, 0.22, { bg: '#e8e0c8', fg: '#1a1a1a', size: 56, px: 96 });
  waitSign.position.set(-1.0, 2.45, 4.27);
  waitSign.rotation.y = Math.PI;
  scene.add(waitSign);
  const pig = prop('pigeon', { height: 0.22, grey: 0.6 });
  if (pig) {
    pig.position.set(2.4, 0, 1.6);
    pig.rotation.y = -1.2;
    scene.add(pig);
  }
  const hBag = hitBox(0.9, 0.6, 0.7, 1.5, 0.7, 3.5, 'bag');
  const hTicket = hitBox(0.35, 0.15, 0.3, 0.75, 0.55, 3.43, 'ticket');
  const hDoor = hitBox(1.2, 2.4, 0.8, doorWorld.x, 1.2, -1.2, 'door');
  const hClock = hitBox(0.9, 0.9, 0.4, 0.5, 3.2, 1.0, 'clock');
  scene.add(hBag, hTicket, hDoor, hClock);

  const syncBag = () => {
    const done = !!g.flag('vg.d1');
    bag.visible = !done;
    packed.visible = done;
  };
  syncBag();

  const PACK = [
    { id: 'sweater', keep: true }, { id: 'swimsuit', keep: false }, { id: 'boots', keep: true }, { id: 'flippers', keep: false },
    { id: 'mittens', keep: true }, { id: 'umbrella', keep: false }, { id: 'scarf', keep: true }, { id: 'mask', keep: false },
    { id: 'beanie', keep: true }, { id: 'bucket', keep: false }, { id: 'skis', keep: true }, { id: 'ring', keep: false },
  ];

  const hotspots: Hotspot[] = [
    { id: 'ticket', obj: hTicket, view: 'bench', tap: async (item) => {
      if (item) return g.nope();
      g.audio.sfx('paper');
      await g.ui.doc(t('vg.ticketTitle'), t('vg.ticket'));
      if (!g.flag('vg.ticket')) {
        g.set('vg.ticket');
        g.note('note.vgTicket');
        await g.say([{ who: 'diego', key: 'vg.ticketAfter1' }, { who: 'diego', key: 'vg.ticketAfter2' }]);
      }
    } },
    { id: 'bag', obj: hBag, view: 'bench', tap: async (item) => {
      if (item) return g.nope();
      if (g.flag('vg.d1')) return g.say('vg.bagDone');
      if (!g.flag('vg.ticket')) return g.say([{ who: 'diego', key: 'vg.bag1' }, { who: 'diego', key: 'vg.bag2' }]);
      const ok = await packSuitcase(g.ui, t('vg.packTitle'), t('vg.packText'), PACK, {
        out: () => g.audio.sfx('sheet'), no: () => g.audio.sfx('wrong'), close: () => g.audio.sfx('clunk'),
      });
      if (!ok) return;
      g.set('vg.d1');
      syncBag();
      g.audio.sfx('unlock');
      await g.say([{ who: 'diego', key: 'vg.packed1' }]);
      await sleep(300);
      g.audio.sfx('whistle');
      await g.say([{ who: 'voci', key: 'vg.allBoard' }]);
    } },
    { id: 'door', obj: hDoor, view: 'door', exit: () => !!g.flag('vg.d1'), tap: async (item) => {
      if (item) return g.nope();
      if (!g.flag('vg.d1')) return g.say([{ who: 'voci', key: 'vg.conductorNo' }]);
      g.audio.sfx('creak');
      return g.go('vg_vagone');
    } },
    { id: 'clock', obj: hClock, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      g.audio.sfx('tick');
      return g.say('vg.clock');
    } },
  ];

  return {
    id: 'vg_stazione',
    nameKey: 'place.vgStazione',
    next: ['vg_vagone'],
    scene,
    drone: 'map',
    startView: 'main',
    exitTo: 'vg_vetrina',
    views: {
      main: { pos: [6.4, 1.65, 3.6], look: [0.5, 1.1, -1.4], yaw: 60, pitch: 18, fov: 62 },
      bench: { pos: [1.3, 1.45, 1.45], look: [1.2, 0.5, 3.55], parent: 'main', yaw: 25, pitch: 15 },
      door: { pos: [doorWorld.x + 1.4, 1.6, 1.2], look: [doorWorld.x, 1.2, -1.5], parent: 'main', yaw: 25, pitch: 15 },
    },
    hotspots,
    update: (dt, time) => {
      fl.update(dt, time);
      puffs.forEach((p) => {
        const ph = (time * 0.15 + p.userData.phase) % 1;
        p.position.y = -0.4 + ph * 1.8;
        p.scale.setScalar(0.6 + ph * 2.2);
        (p.material as THREE.SpriteMaterial).opacity = 0.45 * Math.sin(ph * Math.PI);
      });
      lampLights[0].intensity = 9 * (0.95 + Math.sin(time * 13) * 0.03);
      conductor?.update(dt, time, g.engine.camera);
    },
    enter: async () => {
      syncBag();
      if (!g.flag('vg.st')) {
        g.set('vg.st');
        g.audio.sfx('steam');
        await sleep(600);
        await g.say([{ who: 'diego', key: 'vg.st1' }, { who: 'diego', key: 'vg.st2' }]);
      }
    },
    hint: () => vgHint(g),
  };
}
