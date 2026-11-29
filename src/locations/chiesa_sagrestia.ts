import * as THREE from 'three';
import { Game, Location, Hotspot } from '../game';
import { room, rbox, mesh, dust, textPlane, hitBox, woodMaterial, mat, framed, cyl, canvasTex } from '../builders';
import { t } from '../i18n';
import { oldPhoto } from '../photos';
import { motionNeedsTap, askMotion } from '../sensors';
import { stoneWall, stoneFloor, candle, sleep, churchHint } from './chiesa_common';
import { prop } from '../models';

/**
 * The sacristy. Don Pietro's portrait, the register of the dead (13 March 1975: a girl buried with no
 * name), the sexton's jacket in the wardrobe (the key of the gravedigger's shed in its pocket), and on
 * the table a reliquary that's really a puzzle box: a gilded maze under glass. Tilt it, gather the
 * three relics, keep out of the holes, and roll the ball into the exit: the drawer under it opens.
 */
export const MAZE = [
  '#################',
  '#S#O....#O....#O#',
  '#.###.#.###.#.#.#',
  '#.....#...#.#...#',
  '#########.#.###.#',
  '#.......#.#.#...#',
  '#.#####.#.#.#.###',
  '#.....#E#...#...#',
  '#.###.#########.#',
  '#.#R#......R#...#',
  '#.#.###.#####.###',
  '#....O#........R#',
  '#################',
];

export function createChiesaSagrestia(g: Game): Location {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.Fog(0x000000, 3, 9);
  scene.userData.envIntensity = 0.06;
  const W = 4.2, H = 3.2, D = 3.6;
  const woodDark = woodMaterial({ base: '#2a1f16' });
  const woodMid = woodMaterial({ base: '#4f3d2b' });
  scene.add(room(W, H, D, { wall: stoneWall(), floor: stoneFloor(), ceil: woodMaterial({ base: '#1e1913', repeat: [2, 2], plank: true }) }));
  scene.add(new THREE.AmbientLight(0xffffff, 0.05));
  const motes = dust([-2, 0.3, -1.7], [2, 2.9, 1.7], 120);
  scene.add(motes.points);

  // ---------------- the table, with the reliquary and a candle ----------------
  const tY = 0.82, tZ = -0.7;
  scene.add(rbox(1.5, 0.05, 0.8, 0.01, woodMid, 0, tY, tZ));
  for (const [x, z] of [[-0.68, -0.33], [0.68, -0.33], [-0.68, 0.33], [0.68, 0.33]]) scene.add(rbox(0.06, tY, 0.06, 0.01, woodMid, x, tY / 2, tZ + z));
  const cnd = candle(0.3);
  cnd.group.position.set(-0.5, tY + 0.025, tZ - 0.15);
  scene.add(cnd.group);
  // the reliquary: a gilt box with a glass top, a maze inside, a drawer below
  const rel = new THREE.Group();
  const gilt = mat(0x8a7444, { metalness: 0.85, roughness: 0.35 });
  rel.add(rbox(0.42, 0.16, 0.3, 0.02, gilt, 0, 0.08, 0));
  const mazeTex = canvasTex(340, 260, (c, w, h) => {
    c.fillStyle = '#1c2a24';
    c.fillRect(0, 0, w, h);
    const cw = w / MAZE[0].length, chh = h / MAZE.length;
    MAZE.forEach((r, y) => [...r].forEach((ch, x) => {
      if (ch === '#') {
        c.fillStyle = '#b8913e';
        c.fillRect(x * cw + 1, y * chh + 1, cw - 2, chh - 2);
      } else if (ch === 'O' || ch === 'E') {
        c.fillStyle = '#050505';
        c.beginPath();
        c.arc((x + 0.5) * cw, (y + 0.5) * chh, cw * 0.38, 0, Math.PI * 2);
        c.fill();
      } else if (ch === 'R') {
        c.fillStyle = '#ffe9a8';
        c.fillRect((x + 0.5) * cw - 1.5, (y + 0.5) * chh - 5, 3, 10);
        c.fillRect((x + 0.5) * cw - 4, (y + 0.5) * chh - 2, 8, 3);
      } else if (ch === 'S') {
        c.fillStyle = '#d8dce0';
        c.beginPath();
        c.arc((x + 0.5) * cw, (y + 0.5) * chh, cw * 0.28, 0, Math.PI * 2);
        c.fill();
      }
    }));
  });
  rel.add(mesh(new THREE.PlaneGeometry(0.36, 0.26), new THREE.MeshStandardMaterial({ map: mazeTex, roughness: 0.6, metalness: 0.2 }), 0, 0.162, 0, false).rotateX(-Math.PI / 2));
  // the glass, and a gilded rim with little rosettes at the corners
  rel.add(mesh(new THREE.PlaneGeometry(0.37, 0.27), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.4 }), 0, 0.172, 0, false).rotateX(-Math.PI / 2));
  for (const [w2, d2, x2, z2] of [[0.42, 0.02, 0, -0.145], [0.42, 0.02, 0, 0.145], [0.02, 0.3, -0.205, 0], [0.02, 0.3, 0.205, 0]] as const) rel.add(rbox(w2, 0.02, d2, 0.004, gilt, x2, 0.17, z2));
  for (const x of [-0.205, 0.205]) for (const z of [-0.145, 0.145]) rel.add(mesh(new THREE.SphereGeometry(0.014, 10, 8), gilt, x, 0.185, z));
  for (const x of [-0.22, 0.22]) for (const z of [-0.16, 0.16]) rel.add(cyl(0.02, 0.02, 0.06, gilt, x, -0.01, z, 8));
  const relDrawer = rbox(0.3, 0.05, 0.22, 0.01, gilt, 0, 0.03, 0.03);
  rel.add(relDrawer);
  rel.position.set(0.15, tY + 0.045, tZ);
  scene.add(rel);
  const mazeDone = () => !!g.flag('ch.maze');
  if (mazeDone()) relDrawer.position.z = 0.2;
  const key = new THREE.Group();
  key.add(rbox(0.08, 0.006, 0.014, 0.002, mat(0x2a2a28, { metalness: 0.8 }), 0, 0, 0));
  key.add(mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), mat(0x2a2a28, { metalness: 0.8 }), -0.05, 0, 0).rotateX(Math.PI / 2));
  key.position.set(0.15, tY + 0.09, tZ + 0.2);
  key.visible = mazeDone() && !g.flag('ch.cemkey');
  scene.add(key);

  // the old gilt reliquary that stands on the table: the puzzle box sits in front of it
  const relic = prop('reliquary', { height: 0.34 });
  if (relic) {
    relic.position.set(0.58, tY + 0.025, tZ - 0.25);
    relic.traverse((o) => (o.userData.noPick = true));
    scene.add(relic);
  }
  // a three-branched candlestick on the wardrobe
  const cstick = prop('candelabra', { height: 0.45 });
  if (cstick) {
    cstick.position.set(W / 2 - 0.6, 2.2, -0.9);
    scene.add(cstick);
  }
  // ---------------- the register of the dead, on the lectern ----------------
  scene.add(rbox(0.4, 1.1, 0.35, 0.01, woodDark, -1.5, 0.55, -1.2));
  const reg = rbox(0.42, 0.04, 0.3, 0.008, mat(0x2a1a12, { roughness: 0.7 }), -1.5, 1.14, -1.2);
  reg.rotation.x = 0.35;
  scene.add(reg);

  // ---------------- Don Pietro, the wardrobe ----------------
  const pr = framed(0.42, 0.56, oldPhoto('chiesa_parroco', 300, 400, (c, w, h) => {
    c.fillStyle = '#8a857a';
    c.fillRect(0, 0, w, h);
  }, { age: 0.3, border: false }), woodMaterial({ base: '#1c1510' }));
  pr.position.set(0.15, 1.95, -D / 2 + 0.03);
  scene.add(pr);
  scene.add(rbox(1.0, 2.2, 0.55, 0.02, woodDark, W / 2 - 0.6, 1.1, -0.9));
  for (let i = 0; i < 3; i++) scene.add(mesh(new THREE.PlaneGeometry(0.28, 1.4), mat([0xe8e2d4, 0x2a2622, 0x6a1a1a][i], { roughness: 1, side: THREE.DoubleSide }), W / 2 - 0.85 + i * 0.25, 1.35, -0.6, false));
  // the door back to the nave
  scene.add(rbox(0.9, 2.1, 0.06, 0.01, woodDark, -0.6, 1.05, D / 2 - 0.03));

  // ---------------- hotspots ----------------
  const hRel = hitBox(0.5, 0.25, 0.4, 0.15, tY + 0.12, tZ, 'reliquary');
  const hKey = hitBox(0.2, 0.1, 0.2, 0.15, tY + 0.09, tZ + 0.2, 'cemkey');
  const hReg = hitBox(0.5, 0.25, 0.4, -1.5, 1.15, -1.2, 'register');
  const hPr = hitBox(0.5, 0.65, 0.1, 0.15, 1.95, -D / 2 + 0.06, 'parroco');
  const hWard = hitBox(1.1, 2.2, 0.6, W / 2 - 0.6, 1.1, -0.9, 'wardrobe');
  const hOut = hitBox(1.0, 2.1, 0.2, -0.6, 1.05, D / 2 - 0.1, 'out');
  scene.add(hRel, hKey, hReg, hPr, hWard, hOut);
  const say = (k: string) => g.say(k);

  const hotspots: Hotspot[] = [
    { id: 'reliquary', obj: hRel, view: 'table', tap: async (item) => {
      if (item) return g.nope();
      if (mazeDone()) return say('ch.relDone');
      // iPhone: ask for the motion sensors now, while this is still a tap
      if ((g.settings.sensors ?? true) && motionNeedsTap()) void askMotion();
      if (!g.flag('ch.relSeen')) {
        g.set('ch.relSeen');
        await g.say([{ who: 'diego', key: 'ch.rel1' }, { who: 'diego', key: 'ch.rel2' }]);
      }
      const ok = await g.ui.reliquaryMaze(t('ch.mazeTitle'), t('ch.mazeText'), MAZE, g.settings.sensors ?? true, {
        bump: () => g.audio.sfx('tick'),
        relic: () => g.audio.sfx('glass'),
        fall: () => g.audio.sfx('thud'),
        open: () => g.audio.sfx('unlock'),
      });
      if (!ok) return;
      g.set('ch.maze');
      g.audio.sfx('clunk');
      g.audio.sfx('drawer');
      for (let i = 0; i <= 10; i++) {
        relDrawer.position.z = 0.03 + (i / 10) * 0.17;
        await sleep(25);
      }
      key.visible = true;
      return say('ch.mazeDone');
    } },
    { id: 'cemkey', obj: hKey, view: 'table', when: () => key.visible, tap: async (item) => {
      if (item) return g.nope();
      key.visible = false;
      g.set('ch.cemkey');
      g.give('cemkey');
      g.audio.sfx('pickup');
      return say('ch.cemkeyTaken');
    } },
    { id: 'register', obj: hReg, view: 'lectern', tap: async (item) => {
      if (item) return g.nope();
      g.audio.sfx('paper');
      await g.ui.doc(t('ch.registerTitle'), t('ch.register'), true);
      if (!g.flag('ch.register')) {
        g.set('ch.register');
        g.note('note.lisaDate');
        await g.say([{ who: 'diego', key: 'ch.registerAfter1' }, { who: 'diego', key: 'ch.registerAfter2' }]);
      }
    } },
    { id: 'parroco', obj: hPr, view: 'portrait', tap: async (item) => {
      if (item) return g.nope();
      return say('ch.parroco');
    } },
    { id: 'wardrobe', obj: hWard, view: 'wardrobe', tap: async (item) => {
      if (item) return g.nope();
      if (g.flag('ch.shedKey')) return say('ch.wardrobe');
      g.set('ch.shedKey');
      g.give('shedkey2');
      g.audio.sfx('pickup');
      return g.say([{ who: 'diego', key: 'ch.jacket1' }, { who: 'diego', key: 'ch.jacket2' }]);
    } },
    { id: 'out', obj: hOut, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      g.audio.steps(3, 0.45, false);
      return g.go('chiesa_navata');
    } },
  ];

  return {
    id: 'chiesa_sagrestia',
    nameKey: 'place.chSagrestia',
    next: ['chiesa_navata'],
    scene,
    drone: 'emporio',
    startView: 'main',
    exitTo: 'chiesa_navata',
    views: {
      main: { pos: [0.3, 1.65, 1.4], look: [-0.1, 1.1, -1.4], yaw: 60, pitch: 18 },
      table: { pos: [0.15, 1.45, tZ + 0.75], look: [0.1, tY + 0.05, tZ], parent: 'main', yaw: 20, pitch: 12, fov: 55 },
      lectern: { pos: [-1.0, 1.65, -0.3], look: [-1.5, 1.1, -1.25], parent: 'main', yaw: 20, pitch: 12, fov: 55 },
      portrait: { pos: [0.15, 1.85, 0.2], look: [0.15, 1.9, -D / 2], parent: 'main', yaw: 20, pitch: 12, fov: 55 },
      wardrobe: { pos: [0.4, 1.6, 0.6], look: [W / 2 - 0.6, 1.3, -0.9], parent: 'main', yaw: 20, pitch: 12, fov: 55 },
    },
    hotspots,
    update: (dt, time) => {
      motes.update(dt, time);
      const f = 0.85 + Math.sin(time * 9) * 0.08 + Math.sin(time * 23) * 0.05;
      cnd.light.intensity = 0.7 * f;
      cnd.flame.scale.y = 1.8 * f;
    },
    enter: async () => {
      if (!g.flag('ch.sacEntered')) {
        g.set('ch.sacEntered');
        await sleep(300);
        await say('ch.sacEnter');
      }
    },
    hint: () => churchHint(g),
  };
}
