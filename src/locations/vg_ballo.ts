import * as THREE from 'three';
import { Game, Location, Hotspot } from '../game';
import { rbox, mesh, mat, hitBox, canvasTex, noise, woodMaterial, cyl, lathe, textPlane, tileMaterial, plasterMaterial, drapedSheet } from '../builders';
import { prop } from '../models';
import { realCharacters, realGuest } from '../characters_real';
import { t } from '../i18n';
import { dressUp } from '../minigames';
import { sleep, suitcase, dive, vgHint } from './vg_common';

const GOLD = () => mat(0xb08a40, { metalness: 0.85, roughness: 0.3 });

/** a fluted column with base and capital */
function column(h: number, r: number) {
  const g = new THREE.Group();
  const marble = mat(0xe8e2d6, { roughness: 0.25, metalness: 0.05 });
  const shaft = new THREE.CylinderGeometry(r, r * 1.06, h - 0.6, 24, 1);
  // flutes: push the vertices in and out
  const p = shaft.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 - 0.04 * Math.max(0, Math.cos(a * 12));
    p.setXYZ(i, x * k, p.getY(i), z * k);
  }
  shaft.computeVertexNormals();
  g.add(mesh(shaft, marble, 0, h / 2, 0));
  g.add(lathe([[0.001, 0], [r * 1.5, 0], [r * 1.5, 0.12], [r * 1.25, 0.18], [r * 1.25, 0.26], [r * 1.08, 0.3]], marble, 0, 0, 0));
  g.add(lathe([[r * 1.04, 0], [r * 1.2, 0.08], [r * 1.5, 0.2], [r * 1.6, 0.26], [r * 1.6, 0.3], [0.001, 0.3]], GOLD(), 0, h - 0.3, 0));
  return g;
}

/**
 * The second dream: a ballroom, chandeliers, a gramophone playing, couples; and Diego in the
 * middle of it, without a stitch on. Everyone stops and stares. The invitation is on the tray by
 * the door; the cloakroom is behind the curtain. Dressed, nobody looks at him any more, and in the
 * middle of the floor, where the dancers turn around it, there is a big suitcase.
 */
export function createVgBallo(g: Game): Location {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0806);
  scene.fog = new THREE.Fog(0x0c0806, 10, 26);
  scene.userData.envIntensity = 0.12;
  scene.add(new THREE.HemisphereLight(0xffe8c8, 0x1a1008, 0.22));
  const W = 14, D = 14, H = 6.5;
  const floor = mesh(new THREE.PlaneGeometry(W, D), tileMaterial({ a: '#e8e2d4', b: '#24201c', n: 8, repeat: [3, 3], checker: true, grime: 0.08, rough: 0.18 }), 0, 0, 0, false);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const wallM = plasterMaterial({ base: '#7a2a24', damp: 0.1, repeat: [3, 1] });
  for (const [x, z, r] of [[0, -D / 2, 0], [-W / 2, 0, Math.PI / 2], [W / 2, 0, -Math.PI / 2], [0, D / 2, Math.PI]] as const) {
    const w = mesh(new THREE.PlaneGeometry(W, H), wallM, x, H / 2, z, false);
    w.rotation.y = r;
    scene.add(w);
    // gilded wainscot and cornice
    const dado = rbox(W, 1.0, 0.08, 0.02, woodMaterial({ base: '#e0d6c0' }), x, 0.5, z);
    dado.rotation.y = r;
    dado.position.add(new THREE.Vector3(Math.sin(r) * 0.04, 0, Math.cos(r) * 0.04));
    scene.add(dado);
    const corn = rbox(W, 0.25, 0.2, 0.04, GOLD(), x, H - 0.12, z);
    corn.rotation.y = r;
    scene.add(corn);
  }
  const ceil = mesh(new THREE.PlaneGeometry(W, D), mat(0xe8dcc0, { roughness: 0.9 }), 0, H, 0, false);
  ceil.rotation.x = Math.PI / 2;
  scene.add(ceil);
  for (const x of [-4.5, 4.5]) for (const z of [-4.5, 0, 4.5]) scene.add(column(H, 0.26).translateX(x).translateZ(z));
  // tall mirrors / windows with drapes on the back wall
  for (const x of [-3, 0, 3]) {
    scene.add(mesh(new THREE.PlaneGeometry(1.6, 3.4), mat(0x1a2030, { metalness: 0.9, roughness: 0.08 }), x, 2.6, -D / 2 + 0.02, false));
    scene.add(rbox(1.8, 3.6, 0.06, 0.02, GOLD(), x, 2.6, -D / 2 + 0.005));
    for (const s of [-1, 1]) {
      const dr = drapedSheet(0.7, 4.4, 0.15);
      dr.material = new THREE.MeshStandardMaterial({ color: 0x8a1a14, roughness: 0.7, side: THREE.DoubleSide });
      dr.position.set(x + s * 1.05, 2.8, -D / 2 + 0.2);
      scene.add(dr);
    }
  }
  // chandeliers
  const chand: THREE.PointLight[] = [];
  for (const [x, z] of [[0, -2], [0, 3.5]]) {
    const c = prop('chandelier', { height: 1.2, grey: 0.4 });
    if (c) {
      c.position.set(x, H - 1.4, z);
      c.traverse((o) => (o.userData.noPick = true));
      scene.add(c);
    } else scene.add(mesh(new THREE.SphereGeometry(0.4, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe8b0 }), x, H - 1.2, z, false));
    const l = new THREE.PointLight(0xffd8a0, 26, 14, 1.4);
    l.position.set(x, H - 1.5, z);
    l.castShadow = z < 0;
    scene.add(l);
    chand.push(l);
  }
  // the gramophone on a little table
  const gram = prop('gramophone', { height: 0.6, grey: 0.9 });
  const tbl = new THREE.Group();
  tbl.add(cyl(0.35, 0.35, 0.04, woodMaterial({ base: '#3a2416' }), 0, 0.78, 0, 24));
  tbl.add(cyl(0.04, 0.06, 0.78, GOLD(), 0, 0.39, 0, 10));
  if (gram) {
    gram.position.y = 0.8;
    tbl.add(gram);
  }
  tbl.position.set(5.6, 0, -5.4);
  scene.add(tbl);
  // the door to the cloakroom: a velvet curtain under a small sign
  const cloak = new THREE.Group();
  cloak.add(rbox(1.6, 2.7, 0.1, 0.02, GOLD(), 0, 1.35, 0));
  const cc = drapedSheet(1.4, 2.5, 0.12);
  cc.material = new THREE.MeshStandardMaterial({ color: 0x3a0c0a, roughness: 0.8, side: THREE.DoubleSide });
  cc.position.set(0, 1.27, 0.1);
  cloak.add(cc);
  const cs = textPlane([t('vg.cloakSign')], 1.2, 0.26, { bg: '#1a1410', fg: '#d8b860', size: 64, px: 96, font: "italic 64px 'Times New Roman', serif" });
  cs.position.set(0, 2.95, 0.06);
  cloak.add(cs);
  cloak.position.set(-W / 2 + 0.06, 0, 3.5);
  cloak.rotation.y = Math.PI / 2;
  scene.add(cloak);
  // the silver tray with the invitation, by the entrance
  const stand = new THREE.Group();
  stand.add(cyl(0.05, 0.08, 1.0, GOLD(), 0, 0.5, 0, 10));
  stand.add(cyl(0.24, 0.22, 0.02, mat(0xc8c8c8, { metalness: 0.9, roughness: 0.2 }), 0, 1.01, 0, 28));
  const card = mesh(new THREE.PlaneGeometry(0.18, 0.12), new THREE.MeshStandardMaterial({ map: canvasTex(256, 170, (c, w, h) => {
    c.fillStyle = '#f2ead8';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#b08a40';
    c.lineWidth = 6;
    c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = '#3a2a1a';
    c.font = "italic 30px 'Times New Roman', serif";
    c.textAlign = 'center';
    c.fillText('Gran Ballo', w / 2, 80);
    c.font = "20px 'Times New Roman', serif";
    c.fillText('— invito —', w / 2, 115);
  }), roughness: 0.6 }), 0, 1.03, 0, false);
  card.rotation.x = -Math.PI / 2;
  card.rotation.z = 0.3;
  stand.add(card);
  stand.position.set(-3.4, 0, 5.4);
  scene.add(stand);

  // ---------------- the guests ----------------
  type Guest = ReturnType<typeof realGuest>;
  const guests: { p: Guest; base: THREE.Vector3; pair: number; side: number }[] = [];
  const couples: [number, number][] = [[-2.2, -1.5], [2.2, -1.2], [-1.6, 2.2], [2.4, 2.6], [0, -3.8]];
  const tones = [['#111111', '#6a1a2a'], ['#1a1a24', '#1a3a5a'], ['#111111', '#c8b88a'], ['#22201c', '#2a4a2a'], ['#111111', '#5a2a5a']];
  if (realCharacters()) {
    couples.forEach(([x, z], i) => {
      const man = realGuest({ female: false, cloth: tones[i][0], hair: i % 2 ? 'hairParted' : 'hairBuzzed' });
      const wom = realGuest({ female: true, cloth: tones[i][1], gown: tones[i][1], hair: i % 2 ? 'hairBuns' : 'hairLong', hairColor: [0x2a2622, 0x6a4a2a, 0x1a1412, 0x8a6a4a, 0x2a2622][i] });
      for (const [p, side] of [[man, -1], [wom, 1]] as const) {
        p.group.traverse((o) => (o.userData.noPick = true));
        scene.add(p.group);
        guests.push({ p, base: new THREE.Vector3(x, 0, z), pair: i, side });
      }
    });
    // two who just watch, by the columns
    for (const [x, z, f] of [[-4.0, -4.2, true], [4.1, 0.6, false]] as const) {
      const p = realGuest({ female: f, cloth: f ? '#3a2a4a' : '#141414', gown: '#3a2a4a' });
      p.group.traverse((o) => (o.userData.noPick = true));
      p.group.position.set(x, 0, z);
      scene.add(p.group);
      guests.push({ p, base: new THREE.Vector3(x, 0, z), pair: -1, side: 0 });
    }
  }
  // the big suitcase in the middle: only once he is dressed
  const big = suitcase(1.5, 4, 0.6);
  big.position.set(0, 0, 0.6);
  big.rotation.y = 0.4;
  scene.add(big);
  const bigL = new THREE.SpotLight(0xfff0d0, 0, 9, 0.35, 0.6, 1.4);
  bigL.position.set(0, H - 0.2, 0.6);
  bigL.target = big;
  scene.add(bigL);

  const hTray = hitBox(0.6, 1.2, 0.6, -3.4, 0.6, 5.4, 'tray');
  const hCloak = hitBox(0.4, 2.7, 1.6, -W / 2 + 0.2, 1.35, 3.5, 'cloak');
  const hBig = hitBox(1.7, 1.0, 1.2, 0, 0.5, 0.6, 'big');
  const hGram = hitBox(0.8, 1.5, 0.8, 5.6, 0.75, -5.4, 'gram');
  scene.add(hTray, hCloak, hBig, hGram);
  const camPos = new THREE.Vector3(-1.5, 1.6, 6.2);
  const sync = () => {
    const dressed = !!g.flag('vg.d2');
    big.visible = dressed;
    bigL.intensity = dressed ? 40 : 0;
    guests.forEach((q) => q.p.setStare(dressed ? 0 : 1));
  };
  sync();

  const hotspots: Hotspot[] = [
    { id: 'tray', obj: hTray, view: 'tray', tap: async (item) => {
      if (item) return g.nope();
      g.audio.sfx('paper');
      await g.ui.doc(t('vg.inviteTitle'), t('vg.invite'));
      if (!g.flag('vg.invite')) {
        g.set('vg.invite');
        g.note('note.vgInvite');
        await g.say([{ who: 'diego', key: 'vg.inviteAfter' }]);
      }
    } },
    { id: 'cloak', obj: hCloak, exit: () => true, tap: async (item) => {
      if (item) return g.nope();
      g.audio.sfx('sheet');
      return g.go('vg_guardaroba');
    } },
    { id: 'big', obj: hBig, when: () => !!g.flag('vg.d2'), view: 'big', tap: async (item) => {
      if (item) return g.nope();
      g.set('vg.d2b');
      await g.say([{ who: 'diego', key: 'vg.big1' }]);
      g.audio.sfx('unlock');
      return dive(g, 'vg_cane');
    } },
    { id: 'gram', obj: hGram, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      return g.say(g.flag('vg.d2') ? 'vg.gram2' : 'vg.gram1');
    } },
  ];

  let musicT = 0;
  return {
    id: 'vg_ballo',
    nameKey: 'place.vgBallo',
    next: ['vg_guardaroba', 'vg_cane'],
    scene,
    drone: 'map',
    startView: 'main',
    exitTo: 'vg_vetrina',
    views: {
      main: { pos: camPos.toArray() as [number, number, number], look: [0.6, 1.4, -2], yaw: 60, pitch: 18, fov: 62 },
      tray: { pos: [-3.0, 1.7, 6.3], look: [-3.4, 1.0, 5.4], parent: 'main', yaw: 25, pitch: 15 },
      big: { pos: [0.4, 1.8, 3.6], look: [0, 0.5, 0.6], parent: 'main', yaw: 25, pitch: 15 },
    },
    hotspots,
    update: (dt, time) => {
      const dressed = !!g.flag('vg.d2');
      // the dancers: when he's dressed they waltz around the suitcase; naked, they freeze and stare
      guests.forEach((q) => {
        if (q.pair < 0) {
          q.p.update(dt, time, g.engine.camera);
          return;
        }
        const c = q.base.clone();
        let rot = 0;
        if (dressed) {
          const a = time * 0.35 + q.pair * ((Math.PI * 2) / couples.length);
          const R = 3.2 + (q.pair % 2) * 0.6;
          c.set(Math.cos(a) * R, 0, 0.6 + Math.sin(a) * R);
          const spin = time * 2.2 + q.pair;
          c.x += Math.cos(spin) * 0.22 * q.side;
          c.z += Math.sin(spin) * 0.22 * q.side;
          rot = -spin + (q.side > 0 ? Math.PI / 2 : -Math.PI / 2);
        } else {
          c.x += q.side * 0.25;
          const to = camPos.clone().sub(c);
          rot = Math.atan2(to.x, to.z);
        }
        q.p.group.position.lerp(c, Math.min(1, dt * 3));
        q.p.group.rotation.y += (((rot - q.p.group.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 4);
        q.p.update(dt, time, g.engine.camera);
      });
      chand.forEach((l, i) => (l.intensity = 26 * (0.96 + Math.sin(time * 3 + i * 2) * 0.03)));
      musicT += dt;
    },
    enter: async () => {
      sync();
      guests.forEach((q) => q.p.group.position.copy(q.base));
      if (!g.flag('vg.ballo')) {
        g.set('vg.ballo');
        await sleep(500);
        g.audio.sfx('bell');
        await g.say([{ who: 'voci', key: 'vg.naked0' }, { who: 'diego', key: 'vg.naked1' }, { who: 'diego', key: 'vg.naked2' }]);
      } else if (g.flag('vg.d2') && !g.flag('vg.balloDressed')) {
        g.set('vg.balloDressed');
        await sleep(400);
        await g.say([{ who: 'diego', key: 'vg.dressed1' }, { who: 'diego', key: 'vg.dressed2' }]);
      }
    },
    hint: () => vgHint(g),
  };
}

/** a jacket on a hanger: a rough cloth shell */
function jacket(color: number, tails = false) {
  const g = new THREE.Group();
  const m = mat(color, { roughness: 0.85 });
  const body = lathe([[0.001, 0], [0.2, 0], [0.22, 0.3], [0.21, 0.55], [0.12, 0.62], [0.02, 0.64]], m, 0, -0.66, 0, 16);
  body.scale.set(1, 1, 0.45);
  g.add(body);
  if (tails) g.add(rbox(0.3, 0.35, 0.03, 0.01, m, 0, -0.8, -0.06));
  const hanger = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.008, 6, 18, Math.PI), mat(0x6a4a2a));
  hanger.position.y = -0.02;
  g.add(hanger);
  return g;
}

/**
 * The cloakroom: rails of clothes, a long mirror, the attendant's counter with the brass bell.
 * The invitation says what is wanted; the rails offer everything else, too.
 */
export function createVgGuardaroba(g: Game): Location {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0806);
  scene.fog = new THREE.Fog(0x0c0806, 5, 12);
  scene.userData.envIntensity = 0.1;
  scene.add(new THREE.AmbientLight(0xffe0c0, 0.08));
  const W = 5, D = 5, H = 3.2;
  const floor = mesh(new THREE.PlaneGeometry(W, D), woodMaterial({ base: '#4a2e1c', plank: true, repeat: [2, 2] }), 0, 0, 0, false);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const wallM = plasterMaterial({ base: '#5a3a2a', damp: 0.15 });
  for (const [x, z, r] of [[0, -D / 2, 0], [-W / 2, 0, Math.PI / 2], [W / 2, 0, -Math.PI / 2], [0, D / 2, Math.PI]] as const) {
    const w = mesh(new THREE.PlaneGeometry(W, H), wallM, x, H / 2, z, false);
    w.rotation.y = r;
    scene.add(w);
  }
  const ceil = mesh(new THREE.PlaneGeometry(W, D), mat(0x2a1e16), 0, H, 0, false);
  ceil.rotation.x = Math.PI / 2;
  scene.add(ceil);
  // the rails, full of jackets
  const brass = mat(0x9a8050, { metalness: 0.85, roughness: 0.3 });
  const colors = [0x111111, 0x5a4a3a, 0x1a2a4a, 0x4a3a30, 0x111111, 0x3a5a3a, 0xc8b890, 0x111111, 0x6a5a4a, 0x1a1a1a];
  for (const [z, n0] of [[-1.9, 0], [-0.6, 5]] as const) {
    const rail = cyl(0.015, 0.015, 3.4, brass, 0, 1.9, z, 8);
    rail.rotation.z = Math.PI / 2;
    scene.add(rail);
    for (const s of [-1, 1]) scene.add(cyl(0.02, 0.02, 1.9, brass, s * 1.7, 0.95, z, 8));
    for (let k = 0; k < 9; k++) {
      const j = jacket(colors[(k + n0) % colors.length], k === 3);
      j.position.set(-1.5 + k * 0.37, 1.9, z);
      j.rotation.y = Math.PI / 2 + (Math.random() - 0.5) * 0.2;
      scene.add(j);
    }
  }
  // shoes on the floor under the rail
  for (let k = 0; k < 7; k++) {
    const sh = prop('shoe', { width: 0.26, grey: 0.6 });
    if (!sh) break;
    sh.position.set(-1.4 + k * 0.45, 0, -2.15);
    sh.rotation.y = Math.random() * 0.3;
    scene.add(sh);
  }
  // the mirror, tall, gilt frame
  const mirror = new THREE.Group();
  mirror.add(rbox(0.9, 2.0, 0.06, 0.02, GOLD(), 0, 1.2, 0));
  mirror.add(mesh(new THREE.PlaneGeometry(0.78, 1.86), mat(0x8a929a, { metalness: 1, roughness: 0.05 }), 0, 1.2, 0.035, false));
  mirror.position.set(W / 2 - 0.05, 0, 1.0);
  mirror.rotation.y = -Math.PI / 2;
  scene.add(mirror);
  // the counter and the bell
  const counter = rbox(1.6, 1.0, 0.5, 0.03, woodMaterial({ base: '#3a2416' }), -1.2, 0.5, 1.6);
  scene.add(counter);
  const bell = lathe([[0.001, 0], [0.06, 0], [0.055, 0.02], [0.03, 0.05], [0.005, 0.07]], brass, -1.0, 1.0, 1.6);
  scene.add(bell);
  const lamp = new THREE.SpotLight(0xffe0b0, 18, 8, 0.9, 0.5, 1.4);
  lamp.position.set(0, H - 0.1, 0.5);
  lamp.target.position.set(0, 0.8, -1.2);
  lamp.castShadow = true;
  scene.add(lamp, lamp.target);
  const warm = new THREE.PointLight(0xffc890, 3, 6, 1.6);
  warm.position.set(1.2, 2.2, 1.2);
  scene.add(warm);

  const hRails = hitBox(3.6, 1.6, 2.0, 0, 1.2, -1.25, 'rails');
  const hMirror = hitBox(0.3, 2.0, 1.0, W / 2 - 0.15, 1.2, 1.0, 'mirror');
  const hBell = hitBox(0.3, 0.3, 0.3, -1.0, 1.05, 1.6, 'bell');
  const hOut = hitBox(1.2, 2.4, 0.3, 0, 1.2, D / 2 - 0.15, 'out');
  scene.add(hRails, hMirror, hBell, hOut);

  const ROWS = [
    { key: 'giacca', options: ['check', 'tails', 'anorak', 'tux'], right: 'tux' },
    { key: 'collo', options: ['tie', 'bowwhite', 'bowblack', 'woolscarf'], right: 'bowblack' },
    { key: 'scarpe', options: ['bootsW', 'patent', 'sandal', 'slipper'], right: 'patent' },
  ];
  const hotspots: Hotspot[] = [
    { id: 'rails', obj: hRails, view: 'rails', tap: async (item) => {
      if (item) return g.nope();
      if (g.flag('vg.d2')) return g.say('vg.railsDone');
      if (!g.flag('vg.invite')) return g.say([{ who: 'diego', key: 'vg.railsNoInvite' }]);
      const ok = await dressUp(g.ui, t('vg.dressTitle'), t('vg.dressText'), ROWS, { pick: () => g.audio.sfx('sheet'), wrong: () => g.audio.sfx('wrong'), ok: () => g.audio.sfx('unlock') });
      if (!ok) return;
      g.set('vg.d2');
      await g.say([{ who: 'diego', key: 'vg.dressOk' }]);
      return g.go('vg_ballo');
    } },
    { id: 'mirror', obj: hMirror, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      return g.say(g.flag('vg.d2') ? 'vg.mirror2' : 'vg.mirror1');
    } },
    { id: 'bell', obj: hBell, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      g.audio.sfx('bell');
      return g.say('vg.cloakBell');
    } },
    { id: 'out', obj: hOut, exit: () => true, tap: async (item) => {
      if (item) return g.nope();
      g.audio.sfx('sheet');
      return g.go('vg_ballo');
    } },
  ];

  return {
    id: 'vg_guardaroba',
    nameKey: 'place.vgGuardaroba',
    next: ['vg_ballo'],
    scene,
    drone: 'map',
    startView: 'main',
    exitTo: 'vg_ballo',
    views: {
      main: { pos: [0.8, 1.6, 2.1], look: [-0.3, 1.3, -1.6], yaw: 50, pitch: 15, fov: 62 },
      rails: { pos: [0, 1.6, 0.9], look: [0, 1.4, -1.9], parent: 'main', yaw: 25, pitch: 15 },
    },
    hotspots,
    enter: async () => {
      if (!g.flag('vg.cloakIn')) {
        g.set('vg.cloakIn');
        await sleep(300);
        await g.say([{ who: 'diego', key: 'vg.cloak1' }]);
      }
    },
    hint: () => vgHint(g),
  };
}
