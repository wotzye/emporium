import * as THREE from 'three';
import { Game, Location, Hotspot } from '../game';
import { rbox, mesh, mat, hitBox, dust, canvasTex, noise, woodMaterial, cyl, textPlane, drapedSheet } from '../builders';
import { t } from '../i18n';
import { sleep, suitcase, dive, iconTex, vgHint } from './vg_common';

/** the four dreams, in order: what is drawn on the tag, where it leads, what opens it */
const DREAMS = [
  { icon: 'train', to: 'vg_stazione', open: () => true, done: 'vg.d1b' },
  { icon: 'bow', to: 'vg_ballo', open: (g: Game) => !!g.flag('vg.d1b'), done: 'vg.d2b' },
  { icon: 'paw', to: 'vg_cane', open: (g: Game) => !!g.flag('vg.d2b'), done: 'vg.d3b' },
  { icon: 'book', to: 'vg_cella', open: (g: Game) => !!g.flag('vg.d3b'), done: 'vg.cellaKey' },
] as const;

function tagIcon(kind: string) {
  return iconTex((c, s) => {
    if (kind === 'train') {
      c.strokeRect(s * 0.22, s * 0.36, s * 0.5, s * 0.28);
      c.strokeRect(s * 0.56, s * 0.24, s * 0.16, s * 0.12);
      c.beginPath();
      c.moveTo(s * 0.3, s * 0.36);
      c.lineTo(s * 0.3, s * 0.22);
      c.stroke();
      for (const x of [0.32, 0.48, 0.64]) {
        c.beginPath();
        c.arc(s * x, s * 0.7, s * 0.06, 0, Math.PI * 2);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(s * 0.12, s * 0.8);
      c.lineTo(s * 0.88, s * 0.8);
      c.stroke();
    } else if (kind === 'bow') {
      c.beginPath();
      c.moveTo(s * 0.5, s * 0.5);
      c.lineTo(s * 0.18, s * 0.32);
      c.lineTo(s * 0.18, s * 0.68);
      c.closePath();
      c.moveTo(s * 0.5, s * 0.5);
      c.lineTo(s * 0.82, s * 0.32);
      c.lineTo(s * 0.82, s * 0.68);
      c.closePath();
      c.fill();
      c.beginPath();
      c.arc(s * 0.5, s * 0.5, s * 0.07, 0, Math.PI * 2);
      c.fill();
    } else if (kind === 'paw') {
      c.beginPath();
      c.ellipse(s * 0.5, s * 0.62, s * 0.15, s * 0.12, 0, 0, Math.PI * 2);
      c.fill();
      for (const [x, y] of [[0.3, 0.42], [0.42, 0.32], [0.58, 0.32], [0.7, 0.42]]) {
        c.beginPath();
        c.ellipse(s * x, s * y, s * 0.055, s * 0.07, 0, 0, Math.PI * 2);
        c.fill();
      }
    } else {
      c.beginPath();
      c.moveTo(s * 0.5, s * 0.3);
      c.quadraticCurveTo(s * 0.32, s * 0.22, s * 0.16, s * 0.3);
      c.lineTo(s * 0.16, s * 0.72);
      c.quadraticCurveTo(s * 0.32, s * 0.64, s * 0.5, s * 0.72);
      c.quadraticCurveTo(s * 0.68, s * 0.64, s * 0.84, s * 0.72);
      c.lineTo(s * 0.84, s * 0.3);
      c.quadraticCurveTo(s * 0.68, s * 0.22, s * 0.5, s * 0.3);
      c.lineTo(s * 0.5, s * 0.72);
      c.stroke();
    }
  }, '#e6dcc4');
}

/**
 * Inside the window, an inch tall. The suitcases are buildings; the red curtain is a cliff of
 * velvet; through the glass, the alley is a dark sea with one lamp. Each dream suitcase has a
 * paper tag tied to its handle, with a little drawing; only the first one is unlocked.
 */
export function createVgVetrina(g: Game): Location {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080303);
  scene.fog = new THREE.Fog(0x080303, 9, 26);
  scene.userData.envIntensity = 0.06;
  scene.add(new THREE.AmbientLight(0xffd8d0, 0.05));
  // the window floor: huge planks, dust
  const plank = woodMaterial({ base: '#3a281a', plank: true, repeat: [3, 3] });
  const floor = mesh(new THREE.PlaneGeometry(26, 16), plank, 0, 0, -1, false);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  // the red curtain: a cliff of velvet with deep folds
  const velvet = canvasTex(512, 512, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, 0);
    for (let k = 0; k <= 14; k++) gr.addColorStop(k / 14, k % 2 ? '#4a0606' : '#b0180f');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    noise(c, w, h, 12000, 0.12);
  });
  const curtain = drapedSheet(26, 12, 0.9);
  curtain.material = new THREE.MeshStandardMaterial({ map: velvet, roughness: 0.95, emissive: 0xc4101a, emissiveMap: velvet, emissiveIntensity: 0.25, side: THREE.DoubleSide });
  curtain.position.set(0, 6, -8.5);
  curtain.scale.set(1, 1, 4);
  scene.add(curtain);
  const redL = new THREE.PointLight(0xff3a28, 14, 16, 1.4);
  redL.position.set(0, 5, 1);
  scene.add(redL);
  // through the glass, behind us, the lamp of the alley: a big warm key light
  const lamp = new THREE.SpotLight(0xffe2b0, 160, 40, 0.6, 0.7, 1.3);
  lamp.position.set(-9, 14, 14);
  lamp.target.position.set(0, 0, -3);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -0.0004;
  scene.add(lamp, lamp.target);
  const motes = dust([-10, 0.2, -8], [10, 8, 6], 320);
  scene.add(motes.points);

  // the giant chalkboard, seen from behind: just the wooden back and the easel
  const board = new THREE.Group();
  board.add(rbox(4.2, 3.0, 0.2, 0.04, woodMaterial({ base: '#4a3424' }), 0, 2.4, 0));
  board.add(mesh(new THREE.PlaneGeometry(3.9, 2.7), mat(0x1c1f1c, { roughness: 1 }), 0, 2.4, 0.11, false));
  const chalk = textPlane([t('vg.chalk1'), t('vg.chalk2')], 3.8, 2.6, { bg: '#1c1f1c', fg: '#e8e4d8', size: 34, px: 160, font: "'Bradley Hand', 'Segoe Print', cursive" });
  chalk.position.set(0, 2.4, 0.115);
  board.add(chalk);
  for (const s of [-1, 1]) board.add(rbox(0.16, 4.2, 0.16, 0.03, woodMaterial({ base: '#4a3424' }), s * 1.7, 2.0, -0.6).rotateX(-0.25));
  board.position.set(7.4, 0, -3.5);
  board.rotation.y = -0.6;
  board.rotation.x = -0.1;
  scene.add(board);

  // decorative suitcases, stacked like buildings
  const deco: [number, number, number, number, number, number][] = [
    [-9.2, 0, -5.6, 4.6, 0, 0.2], [-9.0, 1.45, -5.4, 3.6, 3, -0.15], [9.6, 0, -6.4, 5.0, 2, -0.4], [-8.8, 0, 2.6, 3.4, 5, 0.9], [8.6, 0, 1.8, 3.2, 1, -0.9],
  ];
  for (const [x, y, z, w, k, r] of deco) {
    const s = suitcase(w, k, 0.85);
    s.position.set(x, y, z);
    s.rotation.y = r;
    scene.add(s);
  }

  // ---------------- the four dream suitcases ----------------
  const SLOTS: [number, number, number][] = [[-5.0, -1.4, 0.35], [-1.7, -3.2, 0.1], [1.8, -3.2, -0.1], [5.1, -1.4, -0.35]];
  const cases = DREAMS.map((d, i) => {
    const grp = new THREE.Group();
    const s = suitcase(2.9, [1, 0, 3, 2][i], 0.7);
    grp.add(s);
    const bb = new THREE.Box3().setFromObject(s, true);
    const top = bb.max.y, front = bb.max.z;
    // the paper tag, hanging from the handle by a string
    const tag = new THREE.Group();
    const tex = tagIcon(d.icon);
    const paper = mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }), 0, -0.55, 0, false);
    tag.add(paper);
    tag.add(cyl(0.008, 0.008, 0.28, mat(0xd8d0bc), 0, -0.12, 0, 4));
    tag.position.set(0.2, top - 0.02, front + 0.08);
    grp.add(tag);
    // the padlock on the locked ones
    const lock = new THREE.Group();
    lock.add(rbox(0.32, 0.28, 0.12, 0.03, mat(0x8a7a50, { metalness: 0.8, roughness: 0.35 }), 0, 0, 0));
    lock.add(mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 18, Math.PI), mat(0x9a9a98, { metalness: 0.9, roughness: 0.3 }), 0, 0.14, 0));
    lock.position.set(-0.45, top * 0.55, front + 0.07);
    grp.add(lock);
    // a soft glow over the one you can open
    const glow = new THREE.PointLight(0xfff0d0, 0, 4.5, 1.5);
    glow.position.set(0, top + 1.2, front + 0.8);
    grp.add(glow);
    grp.position.set(SLOTS[i][0], 0, SLOTS[i][1]);
    grp.rotation.y = SLOTS[i][2];
    scene.add(grp);
    const hb = hitBox(3.0, top + 0.4, 2.0, 0, (top + 0.4) / 2, 0, 'case' + i);
    grp.add(hb);
    return { grp, tag, lock, glow, hb, d };
  });
  const refresh = () => {
    cases.forEach((c, i) => {
      const open = c.d.open(g);
      const done = !!g.flag(c.d.done);
      c.lock.visible = !open;
      c.glow.intensity = open && !done ? 6 : 0;
      c.tag.visible = true;
      void i;
    });
  };
  refresh();

  const hotspots: Hotspot[] = cases.map((c, i) => ({
    id: 'case' + i,
    obj: c.hb,
    tap: async (item) => {
      if (item) return g.nope();
      if (!c.d.open(g)) {
        g.audio.sfx('clunk');
        return g.say('vg.caseLocked');
      }
      if (g.flag(c.d.done)) return g.say('vg.caseDone');
      if (i === 0 && !g.flag('vg.d1in')) {
        g.set('vg.d1in');
        await g.say([{ who: 'diego', key: 'vg.case1a' }]);
      }
      g.audio.sfx('unlock');
      // the lid lifts a crack and the light pours out
      c.glow.intensity = 30;
      await sleep(350);
      return dive(g, c.d.to);
    },
  }));

  return {
    id: 'vg_vetrina',
    nameKey: 'place.vgVetrina',
    next: ['vg_stazione', 'vg_ballo', 'vg_cane', 'vg_cella'],
    scene,
    drone: 'map',
    startView: 'main',
    exitTo: 'vg_vicolo',
    views: {
      main: { pos: [0, 1.5, 7.2], look: [0, 1.2, -2.2], yaw: 60, pitch: 18, fov: 62 },
    },
    hotspots,
    update: (dt, time) => {
      motes.update(dt, time);
      cases.forEach((c, i) => (c.tag.rotation.z = Math.sin(time * 0.9 + i) * 0.06));
    },
    enter: async () => {
      refresh();
      if (!g.flag('vg.inside')) {
        g.set('vg.inside');
        await sleep(500);
        await g.say([{ who: 'diego', key: 'vg.inside1' }, { who: 'diego', key: 'vg.inside2' }, { who: 'lisa', key: 'vg.inside3' }]);
      }
    },
    hint: () => vgHint(g),
  };
}
