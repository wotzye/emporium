import * as THREE from 'three';
import { Game, Location, Hotspot } from '../game';
import { rbox, mesh, mat, hitBox, canvasTex, noise, woodMaterial, cyl, tileMaterial, dust, textPlane } from '../builders';
import { prop } from '../models';
import { t } from '../i18n';
import { photoOr } from '../photos';
import { bookPile } from '../minigames';
import { lisaGhostAt } from './chiesa_common';
import { sleep, vgHint } from './vg_common';

const BOOKS = ['Pinocchio', 'Cuore', 'Il piccolo principe', 'Piccole donne', "L'ANELLO MAGICO"];

/**
 * The fourth dream, Lisa's: the cold room of the Premiata Macelleria, but as a dream remembers it.
 * The tiles are white and frosted, the hooks are empty, and in a corner someone has made a nest
 * for reading: a stool, a lamp, a shelf with a gap in it, and a pile of books on the floor.
 * Lisa wants her book. When she has it, she gives him the real key; and he remembers.
 */
export function createVgCella(g: Game): Location {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0e12);
  scene.fog = new THREE.Fog(0x0e141a, 4, 12);
  scene.userData.envIntensity = 0.12;
  scene.add(new THREE.HemisphereLight(0xc8e0ff, 0x101418, 0.2));
  const W = 4.2, D = 4.6, H = 2.8;
  const tiles = tileMaterial({ a: '#e4e8ea', b: '#d4dadc', n: 8, repeat: [2, 1.3], grime: 0.15, rough: 0.25 });
  for (const [x, z, r, w] of [[0, -D / 2, 0, W], [-W / 2, 0, Math.PI / 2, D], [W / 2, 0, -Math.PI / 2, D]] as const) {
    const wl = mesh(new THREE.PlaneGeometry(w, H), tiles, x, H / 2, z, false);
    wl.rotation.y = r;
    scene.add(wl);
  }
  const floor = mesh(new THREE.PlaneGeometry(W, D + 3), tileMaterial({ a: '#9aa2a6', b: '#8a9296', n: 8, repeat: [2, 3], grime: 0.4 }), 0, 0, 1.2, false);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const ceil = mesh(new THREE.PlaneGeometry(W, D + 3), mat(0xc8d0d4, { roughness: 0.6 }), 0, H, 1.2, false);
  ceil.rotation.x = Math.PI / 2;
  scene.add(ceil);
  // frost on the walls: a white bloom near the corners
  const frost = canvasTex(512, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = Math.random() < 0.5 ? Math.random() * w * 0.25 : w - Math.random() * w * 0.25;
      const y = Math.random() < 0.6 ? h - Math.random() * h * 0.3 : Math.random() * h * 0.2;
      const gr = c.createRadialGradient(x, y, 0, x, y, 6 + Math.random() * 22);
      gr.addColorStop(0, 'rgba(255,255,255,0.5)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr;
      c.fillRect(x - 30, y - 30, 60, 60);
    }
  });
  for (const [x, z, r, w] of [[0, -D / 2 + 0.01, 0, W], [-W / 2 + 0.01, 0, Math.PI / 2, D], [W / 2 - 0.01, 0, -Math.PI / 2, D]] as const) {
    const f = mesh(new THREE.PlaneGeometry(w, H), new THREE.MeshStandardMaterial({ map: frost, transparent: true, depthWrite: false, roughness: 0.3 }), x, H / 2, z, false);
    f.rotation.y = r;
    scene.add(f);
  }
  // the rail and the empty hooks
  const steel = mat(0xa8b0b4, { metalness: 0.9, roughness: 0.3 });
  const rail = cyl(0.02, 0.02, W - 0.4, steel, 0, H - 0.3, -0.6, 8);
  rail.rotation.z = Math.PI / 2;
  scene.add(rail);
  for (let k = 0; k < 6; k++) {
    const hk = prop('meatHook', { height: 0.3, grey: 0.4 });
    if (!hk) break;
    hk.position.set(-1.6 + k * 0.62, H - 0.62, -0.6);
    hk.rotation.y = k * 0.7;
    scene.add(hk);
  }
  // the cold light: a caged lamp
  const cage = prop('cagedLight', { height: 0.35 });
  if (cage) {
    cage.position.set(0, H - 0.4, 0.6);
    scene.add(cage);
  }
  const coldL = new THREE.PointLight(0xd8ecff, 4.5, 7, 1.5);
  coldL.position.set(0, H - 0.5, 0.6);
  coldL.castShadow = true;
  scene.add(coldL);
  const motes = dust([-2, 0.2, -2], [2, 2.6, 2], 160);
  scene.add(motes.points);

  // ---------------- the reading corner ----------------
  const cX = 1.15, cZ = -1.5;
  const shelf = new THREE.Group();
  const sw = woodMaterial({ base: '#6a4a2a' });
  for (const y of [0.9, 1.3, 1.7]) shelf.add(rbox(1.2, 0.03, 0.25, 0.005, sw, 0, y, 0));
  // books on the shelf, with a gap in the middle of the top row
  const spines = [0x6a1a1a, 0x1a3a5a, 0x2a4a2a, 0x8a6a2a, 0x3a2a4a, 0x5a3a1a];
  for (const [y, gapAt] of [[0.92, -1], [1.32, -1], [1.72, 3]] as const)
    for (let k = 0, x = -0.55; k < 8; k++) {
      const w = 0.04 + Math.random() * 0.04, h = 0.22 + Math.random() * 0.12;
      if (k === gapAt) {
        x += 0.12;
        continue;
      }
      shelf.add(rbox(w, h, 0.17, 0.004, mat(spines[(k + Math.round(y * 10)) % spines.length], { roughness: 0.7 }), x + w / 2, y + h / 2 + 0.015, 0));
      x += w + 0.005;
    }
  for (const x of [-0.58, 0.58]) shelf.add(rbox(0.03, 1.9, 0.03, 0.005, steel, x, 0.95, 0.1));
  shelf.position.set(cX + 0.35, 0, -D / 2 + 0.14);
  scene.add(shelf);
  const stool = new THREE.Group();
  stool.add(cyl(0.2, 0.2, 0.05, sw, 0, 0.45, 0, 20));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const leg = cyl(0.018, 0.018, 0.47, sw, Math.cos(a) * 0.14, 0.22, Math.sin(a) * 0.14, 6);
    leg.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12);
    stool.add(leg);
  }
  stool.position.set(cX - 0.3, 0, cZ + 0.3);
  scene.add(stool);
  const lampM = prop('lantern', { height: 0.28 });
  if (lampM) {
    lampM.position.set(cX + 0.2, 0, cZ + 0.6);
    scene.add(lampM);
  }
  const warm = new THREE.PointLight(0xffb870, 3.5, 3, 1.6);
  warm.position.set(cX + 0.2, 0.3, cZ + 0.6);
  scene.add(warm);
  // the pile of books on the floor
  const pile = new THREE.Group();
  const pileBooks: THREE.Mesh[] = [];
  BOOKS.slice().reverse().forEach((_, i) => {
    const big = 4 - i; // bottom is the biggest
    const b = rbox(0.18 + big * 0.03, 0.05, 0.13 + big * 0.02, 0.006, mat([0x7a1a1a, 0x2a3a6a, 0x4a6a2a, 0x8a5a2a, 0x3a2a4a][i], { roughness: 0.7 }), 0, 0.025 + i * 0.052, 0);
    b.rotation.y = (Math.random() - 0.5) * 0.5;
    pile.add(b);
    pileBooks.push(b);
  });
  pile.position.set(cX - 1.25, 0, cZ + 0.55);
  scene.add(pile);
  const lisa = lisaGhostAt(scene, cX - 0.3, 0, cZ + 0.25, -0.5);

  // ---------------- the door: white enamel, the big handle ----------------
  const doorG = new THREE.Group();
  const pivot = new THREE.Group();
  pivot.add(rbox(1.1, 2.1, 0.16, 0.04, mat(0xeae6dc, { roughness: 0.3, metalness: 0.1 }), 0.55, 1.05, 0));
  const handle = rbox(0.06, 0.4, 0.08, 0.02, steel, 0.95, 1.1, 0.12);
  pivot.add(handle);
  pivot.add(rbox(0.16, 0.1, 0.06, 0.01, steel, 0.95, 1.35, 0.1));
  pivot.add(textPlane(['−2 °C'], 0.22, 0.1, { bg: '#e8e4d8', fg: '#2a2a2a', size: 60, px: 64 }).translateX(0.55).translateY(1.7).translateZ(0.085));
  pivot.position.x = -0.55;
  doorG.add(pivot);
  doorG.position.set(0, 0, D / 2);
  scene.add(doorG);
  // the frame
  for (const s of [-1, 1]) scene.add(rbox(0.12, 2.25, 0.25, 0.01, steel, s * 0.62, 1.12, D / 2));
  scene.add(rbox(1.36, 0.12, 0.25, 0.01, steel, 0, 2.2, D / 2));
  // outside: the dream butcher's backroom, white tiles fading into fog
  for (const s of [-1, 1]) scene.add(mesh(new THREE.PlaneGeometry(W / 2 - 0.62, H), tiles, s * (W / 4 + 0.31), H / 2, D / 2 + 0.13, false));
  scene.add(mesh(new THREE.PlaneGeometry(1.36, H - 2.2), tiles, 0, 2.2 + (H - 2.2) / 2, D / 2 + 0.13, false));

  const hDoor = hitBox(1.2, 2.2, 0.4, 0, 1.1, D / 2, 'door');
  const hPile = hitBox(0.5, 0.4, 0.5, cX - 1.25, 0.2, cZ + 0.55, 'pile');
  const hLisa = hitBox(0.7, 1.8, 0.6, cX - 0.3, 0.9, cZ + 0.25, 'lisa');
  const hShelf = hitBox(1.3, 1.0, 0.4, cX + 0.35, 1.3, -D / 2 + 0.2, 'shelf');
  scene.add(hDoor, hPile, hLisa, hShelf);

  const syncDoor = () => (pivot.rotation.y = g.flag('vg.cellaOpen') ? -1.6 : 0);
  syncDoor();

  // the flashback: drawn panels, or photos/mem_vg_N.jpg if they ship
  const draw = (i: number) => (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.fillStyle = ['#c8d0d4', '#1a1816', '#0d0f14', '#1a1410', '#0a0c12'][i];
    c.fillRect(0, 0, w, h);
    noise(c, w, h, 3000, 0.12);
    c.fillStyle = '#0d0c0b';
    if (i === 0) {
      // the open door of the cold room; a girl pushing a boy out
      c.fillStyle = '#2a2a2a';
      c.fillRect(w * 0.3, h * 0.15, w * 0.4, h * 0.85);
      c.fillStyle = '#0d0c0b';
      c.fillRect(w * 0.4, h * 0.45, w * 0.07, h * 0.5);
      c.fillRect(w * 0.55, h * 0.5, w * 0.06, h * 0.45);
    } else if (i === 1) {
      // a huge shadow with a cleaver in the doorway; the door closing
      c.fillStyle = '#d8d0c0';
      c.fillRect(w * 0.35, h * 0.1, w * 0.3, h * 0.9);
      c.fillStyle = '#0d0c0b';
      c.fillRect(w * 0.42, h * 0.2, w * 0.16, h * 0.8);
      c.fillRect(w * 0.6, h * 0.35, w * 0.1, h * 0.04);
    } else if (i === 2) {
      // a boy running down a wet street under the lamps
      c.fillStyle = '#e8d8a0';
      for (const x of [0.2, 0.5, 0.8]) {
        c.beginPath();
        c.arc(w * x, h * 0.2, 6, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#000';
      c.fillRect(w * 0.45, h * 0.55, w * 0.06, h * 0.3);
    } else if (i === 3) {
      // the lit doorway of the Emporium and the man in black
      c.fillStyle = '#d8a860';
      c.fillRect(w * 0.55, h * 0.2, w * 0.25, h * 0.8);
      c.fillStyle = '#000';
      c.fillRect(w * 0.62, h * 0.3, w * 0.1, h * 0.7);
      c.fillRect(w * 0.3, h * 0.6, w * 0.05, h * 0.3);
    } else {
      // a train at night, one lit window, a boy's face
      c.fillStyle = '#1a2a1a';
      c.fillRect(0, h * 0.35, w, h * 0.4);
      c.fillStyle = '#ffc070';
      for (let x = 0.05; x < 1; x += 0.2) c.fillRect(w * x, h * 0.42, w * 0.12, h * 0.14);
    }
  };
  const panels = [0, 1, 2, 3, 4].map((i) => ({ text: t('mem.vg.' + (i + 1)), draw: photoOr('mem_vg_' + (i + 1), draw(i)) }));

  const finish = async () => {
    // the book goes to her
    const top = pileBooks[0];
    const from = top.getWorldPosition(new THREE.Vector3());
    scene.attach(top);
    const to = new THREE.Vector3(cX - 0.15, 1.0, cZ + 0.45);
    for (let i = 0; i <= 25; i++) {
      top.position.lerpVectors(from, to, i / 25);
      top.position.y += Math.sin((i / 25) * Math.PI) * 0.3;
      await sleep(30);
    }
    await g.say([{ who: 'lisa', key: 'vg.lisaBook1' }, { who: 'lisa', key: 'vg.lisaBook2' }, { who: 'diego', key: 'vg.lisaBook3' }, { who: 'lisa', key: 'vg.lisaBook4' }]);
    g.take('suitcasekey');
    g.give('cellakey');
    g.set('vg.cellaKey');
    g.set('vg.d4');
    await g.say([{ who: 'lisa', key: 'vg.lisaKey1' }, { who: 'lisa', key: 'vg.lisaKey2' }]);
    // and he remembers: how it really went
    await g.ui.fadeOut(800);
    g.audio.rec('possessed', { gain: 0.35, dur: 4 });
    await g.ui.memory(t('mem.vg.title'), panels);
    g.diaryPage('memVg');
    await lisa.vanish();
    top.visible = false;
    g.rebuild('map');
    g.rebuild('macelleria');
    // he wakes up, on the stones of the alley, in front of the window
    await g.go('vg_vicolo', false);
    await g.ui.fadeIn(900);
  };

  const hotspots: Hotspot[] = [
    { id: 'door', obj: hDoor, when: () => !g.flag('vg.cellaOpen'), tap: async (item) => {
      if (item) return g.nope();
      g.audio.sfx('clunk');
      await sleep(200);
      g.audio.sfx('creak');
      for (let i = 0; i <= 25; i++) {
        pivot.rotation.y = -1.6 * (i / 25);
        await sleep(30);
      }
      g.set('vg.cellaOpen');
      await g.view('inside', 1.2);
      g.audio.rec('ghostwhisper', { gain: 0.6 });
      await lisa.appear();
      await g.say([{ who: 'lisa', key: 'vg.lisa1' }, { who: 'diego', key: 'vg.lisa2' }, { who: 'lisa', key: 'vg.lisa3' }, { who: 'lisa', key: 'vg.lisa4' }]);
    } },
    { id: 'lisa', obj: hLisa, when: () => !!g.flag('vg.cellaOpen') && !g.flag('vg.cellaKey'), tap: async (item) => {
      if (item) return g.nope();
      return g.say([{ who: 'lisa', key: 'vg.lisaAgain' }]);
    } },
    { id: 'shelf', obj: hShelf, when: () => !!g.flag('vg.cellaOpen'), lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      return g.say('vg.shelf');
    } },
    { id: 'pile', obj: hPile, view: 'pile', when: () => !!g.flag('vg.cellaOpen') && !g.flag('vg.cellaKey'), tap: async (item) => {
      if (item) return g.nope();
      const ok = await bookPile(g.ui, t('vg.booksTitle'), t('vg.booksText'), BOOKS, {
        lift: () => g.audio.sfx('paper'), drop: () => g.audio.sfx('thud'), no: () => g.audio.sfx('wrong'), done: () => g.audio.sfx('unlock'),
      });
      if (!ok) return;
      await g.view('inside', 0.8);
      return finish();
    } },
  ];

  return {
    id: 'vg_cella',
    nameKey: 'place.vgCella',
    next: ['vg_vicolo'],
    scene,
    drone: 'macelleria',
    startView: 'main',
    exitTo: 'vg_vetrina',
    views: {
      main: { pos: [0.2, 1.6, D / 2 + 1.8], look: [0, 1.2, D / 2], yaw: 40, pitch: 15, fov: 60 },
      inside: { pos: [-0.6, 1.55, 1.2], look: [cX - 0.2, 0.9, cZ], yaw: 50, pitch: 18, fov: 62 },
      pile: { pos: [cX - 1.4, 1.2, cZ + 1.6], look: [cX - 1.25, 0.2, cZ + 0.55], parent: 'inside', yaw: 25, pitch: 15 },
    },
    hotspots,
    update: (dt, time) => {
      motes.update(dt, time);
      lisa.update(dt, time, g.engine.camera);
      warm.intensity = 3.5 * (0.9 + Math.sin(time * 8) * 0.05 + Math.sin(time * 13) * 0.04);
    },
    enter: async () => {
      syncDoor();
      if (g.flag('vg.cellaOpen') && !g.flag('vg.cellaKey')) {
        await g.view('inside', 0);
        await lisa.appear();
      } else if (!g.flag('vg.cellaIn')) {
        g.set('vg.cellaIn');
        await sleep(500);
        await g.say([{ who: 'diego', key: 'vg.cella1' }, { who: 'diego', key: 'vg.cella2' }]);
      }
    },
    hint: () => vgHint(g),
  };
}
