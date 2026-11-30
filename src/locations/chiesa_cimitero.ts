import * as THREE from 'three';
import { prop } from '../models';
import { Game, Location, Hotspot } from '../game';
import { Interaction } from '../game';
import { rbox, mesh, textPlane, hitBox, mat, plasterMaterial, uvInk, woodMaterial, cyl } from '../builders';
import { t } from '../i18n';
import { sleep, churchHint, KNOCK, pigeon, tickPigeons, lisaGhostAt } from './chiesa_common';

/**
 * The little cemetery behind San Michele. An iron gate (the key was in the reliquary), the graves
 * of people you have met in the shops, and one with a plain wooden cross and no name: Lisa's, says
 * the faded writing on it. At the back, the chapel over the Corsini family tomb: you knock the way
 * Diego and Lisa knocked as children. After the tomb, Lisa says she isn't where everyone thinks:
 * the gravedigger's shed (the key is in the sexton's jacket, in the sacristy) has a shovel. Dig
 * the grave: in the coffin, only stones wrapped in a sheet. And Lisa, at last, tells him where to go.
 */
const GRAVES: [string, string][] = [
  ['Ettore Bassi', '1919 – 1971'],
  ['Nello Sartori', '1921 – 1975'],
  ['Clara Sala', '1958 – 1974'],
  ['Aldo Morandi', '1928 – 1974'],
  ['Giulio Ferri', '1914 – 1974'],
];

export function createChiesaCimitero(g: Game): Location {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090b);
  scene.fog = new THREE.Fog(0x07090b, 5, 18);
  scene.userData.envIntensity = 0.05;
  scene.add(new THREE.AmbientLight(0x9aa8b8, 0.1));
  const moon = new THREE.DirectionalLight(0xb8c6d4, 0.8);
  moon.position.set(-3, 8, 4);
  scene.add(moon);
  const ground = mesh(new THREE.PlaneGeometry(14, 14), plasterMaterial({ base: '#3a3a34', repeat: [6, 6], damp: 1.5 }), 0, 0, 0);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const stone = mat(0x7a766e, { roughness: 1 });
  // the wall all round
  for (const [x, z, w, d] of [[0, -6, 12, 0.3], [-6, 0, 0.3, 12], [6, 0, 0.3, 12]] as const) scene.add(rbox(w, 1.6, d, 0.02, stone, x, 0.8, z));
  // the church wall behind you
  scene.add(rbox(12, 6, 0.3, 0.02, plasterMaterial({ base: '#6a665e', repeat: [4, 2] }), 0, 3, 4.2));

  // ---------------- the gate ----------------
  const iron = mat(0x1a1a1a, { metalness: 0.6, roughness: 0.6 });
  const gateZ = 2.2;
  for (const x of [-1.6, 1.6]) scene.add(rbox(0.3, 2.0, 0.3, 0.02, stone, x, 1.0, gateZ));
  for (const x of [-4, 4]) scene.add(rbox(4.6, 1.2, 0.2, 0.02, stone, x * 0.85, 0.6, gateZ));
  const leaves = [-1, 1].map((s) => {
    const p = new THREE.Group();
    p.position.set(s * 1.45, 0, gateZ);
    for (let i = 0; i < 7; i++) p.add(rbox(0.025, 1.9, 0.025, 0.004, iron, -s * (0.1 + i * 0.2), 0.95, 0));
    for (const y of [0.3, 1.0, 1.75]) p.add(rbox(1.42, 0.04, 0.03, 0.004, iron, -s * 0.71, y, 0));
    scene.add(p);
    return { p, s };
  });
  const gateOpen = () => !!g.flag('ch.gate');
  if (gateOpen()) leaves.forEach(({ p, s }) => (p.rotation.y = -s * 1.3));
  const lock = rbox(0.08, 0.1, 0.05, 0.01, mat(0x6b5c3a, { metalness: 0.8 }), 0, 1.0, gateZ + 0.03);
  lock.visible = !gateOpen();
  scene.add(lock);

  // ---------------- the graves ----------------
  const graves = GRAVES.map(([name, years], i) => {
    const x = -3.3 + (i % 3) * 2.2 + (i > 2 ? 1.1 : 0), z = i < 3 ? -1.0 : -3.4;
    const s = new THREE.Group();
    s.add(rbox(0.7, 0.9, 0.14, 0.05, stone, 0, 0.45, 0));
    const plate = textPlane(['✝', name, years], 0.58, 0.5, { bg: '#8a857a', fg: '#1a1814', size: 24, px: 160 });
    plate.position.set(0, 0.55, 0.075);
    s.add(plate);
    s.add(rbox(0.75, 0.08, 1.4, 0.01, stone, 0, 0.04, 0.7));
    s.position.set(x, 0, z);
    s.rotation.y = (i % 2 ? -0.06 : 0.05);
    scene.add(s);
    return { s, x, z };
  });
  // the one with no name: fresh earth, a plain wooden cross
  const lX = 2.6, lZ = -3.6;
  const mound = mesh(new THREE.BoxGeometry(0.8, 0.12, 1.5), mat(0x2a241e, { roughness: 1 }), lX, 0.06, lZ + 0.6);
  scene.add(mound);
  // as you dig: the hole darkens, the pile of earth beside it grows, then the coffin lid shows
  const holeM = new THREE.MeshBasicMaterial({ color: 0x0a0806, transparent: true, opacity: 0 });
  const hole = mesh(new THREE.PlaneGeometry(0.8, 1.5), holeM, lX, 0.004, lZ + 0.6, false);
  hole.rotation.x = -Math.PI / 2;
  hole.userData.noPick = true;
  scene.add(hole);
  const pile = mesh(new THREE.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x3a3028, { roughness: 1 }), lX - 0.85, 0, lZ + 0.6, false);
  pile.scale.set(0.9, 0.001, 1.4);
  scene.add(pile);
  const coffin = new THREE.Group();
  const coffinWood = woodMaterial({ base: '#3a2a1c' });
  coffin.add(mesh(new THREE.PlaneGeometry(0.56, 1.3), new THREE.MeshBasicMaterial({ color: 0x050403 }), 0, 0.006, 0, false).rotateX(-Math.PI / 2));
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0.28, 0.02, 0);
  lidPivot.add(rbox(0.56, 0.03, 1.3, 0.01, coffinWood, -0.28, 0, 0));
  coffin.add(lidPivot);
  // inside: a sheet, and the shapes of stones under it
  const sheet = mesh(new THREE.PlaneGeometry(0.5, 1.2, 8, 16), mat(0xbcb6aa, { roughness: 1 }), 0, 0.012, 0, false);
  sheet.rotation.x = -Math.PI / 2;
  {
    const pp = sheet.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) pp.setZ(i, Math.abs(Math.sin(pp.getX(i) * 13) * Math.cos(pp.getY(i) * 9)) * 0.05);
    sheet.geometry.computeVertexNormals();
  }
  coffin.add(sheet);
  for (let k = 0; k < 4; k++) coffin.add(mesh(new THREE.DodecahedronGeometry(0.06 + (k % 2) * 0.02), mat(0x7a766e, { roughness: 1 }), -0.12 + (k % 2) * 0.22, 0.04, -0.45 + k * 0.3));
  coffin.position.set(lX, 0, lZ + 0.6);
  scene.add(coffin);
  let lisaMsgRef: THREE.Object3D | null = null;
  let dug = Number(g.flag('ch.digP') ?? 0);
  const DIG_DONE = 40;
  const showDig = () => {
    const k = Math.min(1, dug / DIG_DONE);
    // once the digging starts, the writing in the earth is gone: it would take the strokes of the shovel
    if (lisaMsgRef) lisaMsgRef.visible = k < 0.3 && !g.flag('ch.digStart');
    mound.scale.y = Math.max(0.02, 1 - k);
    mound.position.y = 0.06 * mound.scale.y;
    holeM.opacity = k * 0.95;
    pile.scale.y = 0.001 + k * 0.45;
    coffin.visible = !!g.flag('ch.dug');
    if (g.flag('ch.coffin')) lidPivot.rotation.z = 2.2;
  };
  showDig();
  const cross = new THREE.Group();
  const wd = woodMaterial({ base: '#4a3a2a' });
  const realCross = prop('crossM', { height: 1.0 });
  if (realCross) cross.add(realCross);
  else {
    cross.add(rbox(0.06, 1.0, 0.05, 0.005, wd, 0, 0.5, 0));
    cross.add(rbox(0.45, 0.06, 0.05, 0.005, wd, 0, 0.72, 0));
  }
  cross.position.set(lX, 0, lZ);
  scene.add(cross);
  // a few wild flowers, fresh
  for (let i = 0; i < 5; i++) scene.add(mesh(new THREE.SphereGeometry(0.03, 6, 4), mat(0xd8d4cc), lX - 0.2 + i * 0.1, 0.15, lZ + 0.15 + (i % 2) * 0.08));
  const revealGrave = async () => {
      if (g.flag('ch.grave')) return;
      g.set('ch.grave');
      g.note('note.grave');
      g.audio.sfx('whisper');
      await g.say([{ who: 'diego', key: 'ch.grave1' }, { who: 'lisa', key: 'ch.grave2' }, { who: 'diego', key: 'ch.grave3' }]);
  };
  // the name on the cross, the message written in the earth
  const lisaName = uvInk(t('ch.uvGrave1').split('·').length > 2 ? ['LISA', t('ch.uvGrave1').replace(/^LISA\s*·\s*/, '')] : [t('ch.uvGrave1')], 0.42, 0.26, { onReveal: revealGrave });
  lisaName.position.set(lX, 0.66, lZ + 0.035);
  scene.add(lisaName);
  const lisaMsg = uvInk(t('ch.uvGrave2').replace(/\. /, '.\n').split('\n'), 0.76, 0.5, { onReveal: revealGrave });
  lisaMsg.rotation.x = -Math.PI / 2;
  lisaMsg.position.set(lX, 0.125, lZ + 0.75);
  scene.add(lisaMsg);
  lisaMsgRef = lisaMsg;
  lisaMsg.visible = !g.flag('ch.digStart');

  const lisa = lisaGhostAt(scene, lX + 0.9, 0, lZ + 0.4, -Math.PI / 2 - 0.4);

  // ---------------- the gravedigger's shed (at the back, right, facing you, lit by a lantern) ----------------
  // built facing -x in its own group, then turned to face the gate; hollow, with the doorway in front
  const shX = 4.2, shZ = -5.1;
  const shed = new THREE.Group();
  shed.position.set(shX, 0, shZ);
  shed.rotation.y = Math.PI / 2;
  scene.add(shed);
  const shWood = woodMaterial({ base: '#4a3a2a', plank: true });
  const shIn = mat(0x1a1612, { roughness: 1, side: THREE.DoubleSide });
  shed.add(rbox(0.05, 1.9, 1.2, 0.01, shWood, 0.55, 0.95, 0)); // back
  for (const dz of [-0.6, 0.6]) shed.add(rbox(1.1, 1.9, 0.05, 0.01, shWood, 0, 0.95, dz)); // sides
  for (const dz of [-0.4, 0.4]) shed.add(rbox(0.05, 1.9, 0.4, 0.01, shWood, -0.55, 0.95, dz)); // front, either side of the door
  shed.add(rbox(0.05, 0.4, 0.4, 0.01, shWood, -0.55, 1.7, 0)); // over the door
  shed.add(mesh(new THREE.PlaneGeometry(1.05, 1.15), shIn, 0, 0.005, 0, false).rotateX(-Math.PI / 2));
  const shRoof = rbox(1.35, 0.08, 1.45, 0.01, mat(0x2a2826, { roughness: 1 }), 0, 1.95, 0);
  shRoof.rotation.z = 0.12;
  shed.add(shRoof);
  const shDoor = new THREE.Group();
  shDoor.userData.passThrough = true;
  shDoor.position.set(-0.58, 0, -0.2);
  shDoor.add(rbox(0.04, 1.5, 0.4, 0.01, woodMaterial({ base: '#5a4630', plank: true }), 0, 0.75, 0.2));
  const shLock = rbox(0.05, 0.07, 0.03, 0.006, mat(0x6b5c3a, { metalness: 0.8 }), -0.03, 0.85, 0.36);
  shDoor.add(shLock);
  shed.add(shDoor);
  const shedOpen = () => !!g.flag('ch.shed');
  if (shedOpen()) {
    shDoor.rotation.y = -1.4;
    shLock.visible = false;
  }
  // a lantern on a hook by the door, so you can find the shed in the dark
  const lantern = prop('lantern', { height: 0.3 }) ?? mesh(new THREE.BoxGeometry(0.12, 0.2, 0.12), new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), 0, 0.1, 0);
  lantern.position.set(-0.62, 1.55, 0.38);
  lantern.traverse((o) => (o.userData.noPick = true));
  shed.add(lantern);
  const lanternL = new THREE.PointLight(0xffd090, 2.4, 6, 1.5);
  lanternL.position.set(-0.85, 1.7, 0.38);
  shed.add(lanternL);
  // inside, leaning against the back wall: the shovel
  const shovel = new THREE.Group();
  const spade = prop('spadeM', { height: 1.05, rot: [-Math.PI / 2, 0, 0], grey: 0.9 });
  if (spade) {
    spade.updateMatrixWorld(true);
    const sz = new THREE.Box3().setFromObject(spade, true).getSize(new THREE.Vector3());
    if (sz.y < 0.5) spade.rotation.x = Math.PI / 2;
    shovel.add(spade);
  } else {
    shovel.add(cyl(0.015, 0.015, 1.0, woodMaterial({ base: '#6a5038' }), 0, 0.6, 0, 6));
    shovel.add(rbox(0.2, 0.26, 0.015, 0.01, mat(0x5a5a58, { metalness: 0.7, roughness: 0.5 }), 0, 0.12, 0));
  }
  shovel.position.set(0.25, 0, 0.05);
  shovel.rotation.z = 0.18;
  shovel.visible = shedOpen() && !g.flag('ch.shovel');
  shed.add(shovel);
  const shedLight = new THREE.PointLight(0xffd9a0, shedOpen() ? 1.2 : 0, 2.2, 1.6);
  shedLight.position.set(-0.1, 1.5, 0);
  shed.add(shedLight);
  const shSign = textPlane([t('ch.shedSign')], 0.5, 0.1, { bg: '#8a857a', fg: '#1a1814', size: 26, px: 64 });
  shSign.position.set(-0.585, 1.82, 0);
  shSign.rotation.y = -Math.PI / 2;
  shed.add(shSign);
  const hShed = hitBox(0.3, 1.6, 1.2, -0.6, 0.8, 0, 'shed');
  const hShovel = hitBox(0.6, 1.2, 0.6, 0.15, 0.6, 0.05, 'shovel');
  shed.add(hShed, hShovel);

  // ---------------- the chapel over the crypt (back left) ----------------
  const cX = -3.6, cZ = -4.9;
  // the Corsini chapel: a little gothic mausoleum, if the model is in
  const maus = prop('mausoleumM', { height: 2.9, turn: Math.PI / 2, grey: 0.85 });
  const cryptDoor = rbox(0.8, 1.7, 0.06, 0.01, woodMaterial({ base: '#2a2018' }), cX, 0.85, cZ + 0.82);
  let chapelFront = cZ + 0.82;
  if (maus) {
    maus.position.set(cX, 0, cZ);
    scene.add(maus);
    const bb = new THREE.Box3().setFromObject(maus);
    chapelFront = bb.max.z;
  } else {
    scene.add(rbox(1.8, 2.4, 1.6, 0.03, stone, cX, 1.2, cZ));
    const roofC = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.8, 4), mat(0x2a2826, { roughness: 1 }));
    roofC.position.set(cX, 2.8, cZ);
    roofC.rotation.y = Math.PI / 4;
    scene.add(roofC);
    const oldDoor = prop('greenDoor', { height: 1.75, grey: 0.75 });
    if (oldDoor) {
      oldDoor.position.set(cX, 0, cZ + 0.81);
      scene.add(oldDoor);
    } else scene.add(cryptDoor);
  }
  // a faint light at the chapel door, so it can be found at night
  const chapelLamp = new THREE.PointLight(0xffd9a0, 1.2, 4, 1.6);
  chapelLamp.position.set(cX + 0.3, 1.8, chapelFront + 0.8);
  scene.add(chapelLamp);

  // ---------------- more of the dead, at the back; pigeons on the wall ----------------
  for (const [x, z, r, sc] of [[0.6, -5.3, 0.1, 1.0], [4.6, -3.0, -1.2, 0.95], [-5.0, -2.2, 1.3, 1.0]] as const) {
    const gv = prop('graves', { width: 1.3 * sc, turn: r, grey: 0.9 });
    if (!gv) break;
    gv.position.set(x, 0, z);
    scene.add(gv);
  }
  const fence = prop('graveFence', { width: 1.6, grey: 0.7 });
  if (fence) {
    fence.position.set(0.6, 0, -4.75);
    scene.add(fence);
  }
  for (const [x, z, r] of [[-1.2, -5.85, 0.3], [3.9, -5.85, -2.6]] as const) {
    const pg = pigeon(false);
    pg.position.set(x, 1.6, z);
    pg.rotation.y = r;
    scene.add(pg);
  }
  const cSign = textPlane([t('ch.cryptSign')], 0.8, 0.13, { bg: '#8a857a', fg: '#1a1814', size: 30, px: 96 });
  cSign.position.set(cX, maus ? 2.05 : 2.0, chapelFront + 0.02);
  scene.add(cSign);

  // ---------------- hotspots ----------------
  const hGate = hitBox(3.0, 2.0, 0.4, 0, 1.0, gateZ, 'gate');
  const hGraves = graves.map((gr, i) => {
    const hb = hitBox(0.8, 1.0, 0.4, gr.x, 0.5, gr.z, 'grave' + i);
    scene.add(hb);
    return hb;
  });
  const hCross = hitBox(0.8, 1.1, 1.6, lX, 0.55, lZ + 0.4, 'cross');
  const hCrypt = hitBox(1.0, 1.9, 0.4, cX, 0.95, chapelFront + 0.05, 'crypt');
  const hCoffin = hitBox(0.7, 0.3, 1.4, lX, 0.1, lZ + 0.6, 'coffin');
  scene.add(hCoffin);
  const hBack = hitBox(2.0, 2.2, 0.3, 0, 1.1, 4.0, 'back');
  scene.add(hGate, hCross, hCrypt, hBack);
  const say = (k: string) => g.say(k);

  const hotspots: Hotspot[] = [
    { id: 'gate', obj: hGate, view: 'gate', when: () => !gateOpen(), tap: async (item) => {
      if (item === 'cemkey') {
        g.deselect();
        g.take('cemkey');
        g.set('ch.gate');
        g.audio.sfx('unlock');
        lock.visible = false;
        g.audio.sfx('creak');
        for (let i = 0; i <= 24; i++) {
          leaves.forEach(({ p, s }) => (p.rotation.y = -s * (i / 24) * 1.3));
          await sleep(30);
        }
        await g.view('main');
        return say('ch.gateOpen');
      }
      if (item) return g.nope();
      g.audio.sfx('wrong');
      return say('ch.gateLocked');
    } },
    ...hGraves.map((hb, i): Hotspot => ({
      id: 'grave' + i,
      obj: hb,
      view: 'graves',
      when: () => gateOpen(),
      tap: async (item) => {
        if (item) return g.nope();
        return say('ch.graveOf' + i);
      },
    })),
    { id: 'cross', obj: hCross, view: 'lisa', when: () => gateOpen() && !g.flag('ch.dug'), tap: async (item) => {
      if (item && item !== 'shovel') return g.nope();
      if (!g.flag('ch.grave')) return revealGrave();
      if (!g.flag('ch.cryptDone')) return say(g.has('shovel') ? 'ch.digNotYet' : 'ch.crossAfter');
      if (!g.has('shovel')) return say('ch.needShovel');
      if (!g.flag('ch.digStart')) {
        g.set('ch.digStart');
        g.deselect();
        showDig();
        return g.say([{ who: 'diego', key: 'ch.dig1' }, { who: 'diego', key: 'ch.dig2' }]);
      }
      return say('ch.digHow');
    } },
    { id: 'coffin', obj: hCoffin, view: 'lisa', when: () => !!g.flag('ch.dug') && !g.flag('ch.done'), tap: async (item) => {
      if (item) return g.nope();
      if (!g.flag('ch.coffin')) {
        g.set('ch.coffin');
        g.audio.sfx('creak');
        for (let i = 0; i <= 20; i++) {
          lidPivot.rotation.z = (i / 20) * 2.2;
          await sleep(35);
        }
        await g.say([{ who: 'diego', key: 'ch.coffin1' }, { who: 'diego', key: 'ch.coffin2' }]);
      }
      // Lisa, by the empty grave
      g.audio.rec('ghostwhisper', { gain: 0.6 });
      await lisa.appear();
      await g.say([
        { who: 'lisa', key: 'ch.end1' },
        { who: 'diego', key: 'ch.end2' },
        { who: 'lisa', key: 'ch.end3' },
        { who: 'lisa', key: 'ch.end4' },
        { who: 'lisa', key: 'ch.end5' },
      ]);
      g.give('suitcasekey');
      g.audio.sfx('pickup');
      await g.say([{ who: 'lisa', key: 'ch.end6' }]);
      await lisa.vanish();
      g.set('ch.done');
      g.note('note.lisaDream');
      await g.say([{ who: 'diego', key: 'ch.end7' }]);
      g.rebuild('map');
      g.rebuild('macelleria');
    } },
    { id: 'shed', obj: hShed, view: 'shed', when: () => !shedOpen(), tap: async (item) => {
      if (item === 'shedkey2') {
        g.deselect();
        g.take('shedkey2');
        g.set('ch.shed');
        g.audio.sfx('unlock');
        shLock.visible = false;
        g.audio.sfx('creak');
        for (let i = 0; i <= 20; i++) {
          shDoor.rotation.y = -(i / 20) * 1.4;
          await sleep(25);
        }
        shovel.visible = !g.flag('ch.shovel');
        shedLight.intensity = 1.2;
        return say('ch.shedOpen');
      }
      if (item) return g.nope();
      g.audio.sfx('wrong');
      return say(g.has('shedkey2') ? 'ch.shedUseKey' : 'ch.shedLocked');
    } },
    { id: 'shovel', obj: hShovel, view: 'shed', when: () => shedOpen() && shovel.visible, tap: async (item) => {
      if (item) return g.nope();
      shovel.visible = false;
      g.set('ch.shovel');
      g.give('shovel');
      g.audio.sfx('pickup');
      return say(g.flag('ch.cryptDone') ? 'ch.shovelTaken' : 'ch.shovelTakenEarly');
    } },
    { id: 'crypt', exit: () => !!g.flag('ch.crypt'), obj: hCrypt, view: 'chapel', when: () => gateOpen(), tap: async (item) => {
      if (item) return g.nope();
      if (g.flag('ch.crypt')) {
        g.audio.steps(6, 0.5, false);
        return g.go('chiesa_cripta');
      }
      if (!g.flag('ch.tube')) return say('ch.cryptLocked');
      const ok = await g.ui.knock(t('ch.knockTitle'), t('ch.knockText'), KNOCK, () => g.audio.sfx('thud'));
      if (!ok) return say('ch.knockNo');
      g.set('ch.crypt');
      g.audio.sfx('clunk');
      await sleep(400);
      g.audio.sfx('creak');
      cryptDoor.position.x -= 0.6;
      await say('ch.cryptOpen');
      g.audio.steps(6, 0.5, false);
      return g.go('chiesa_cripta');
    } },
    { id: 'back', obj: hBack, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      g.audio.steps(3, 0.5, false);
      return g.go('chiesa_navata');
    } },
  ];
  if (g.flag('ch.crypt')) cryptDoor.position.x -= 0.6;

  let digT = 0;
  const interactions: Interaction[] = [
    {
      kind: 'rub',
      obj: mound,
      when: () => g.viewName === 'lisa' && !!g.flag('ch.digStart') && g.has('shovel') && !g.flag('ch.dug'),
      onRub: () => {
        const now = performance.now();
        if (now - digT < 90) return;
        digT = now;
        dug++;
        if (dug % 4 === 0) g.audio.sfx('scrape');
        showDig();
      },
      onEnd: async () => {
        g.set('ch.digP', dug);
        if (dug < DIG_DONE) {
          if (dug > DIG_DONE * 0.6 && !g.flag('ch.digHalf')) {
            g.set('ch.digHalf');
            return say('ch.digAlmost');
          }
          return;
        }
        g.set('ch.dug');
        g.audio.sfx('thud');
        showDig();
        return say('ch.digDone');
      },
    },
  ];

  return {
    id: 'chiesa_cimitero',
    nameKey: 'place.chCimitero',
    next: ['chiesa_navata', 'chiesa_cripta'],
    scene,
    drone: 'map',
    update: (dt, time) => {
      tickPigeons(dt);
      lisa.update(dt, time, g.engine.camera);
    },
    startView: 'main',
    exitTo: 'chiesa_navata',
    exposure: 1.2,
    views: {
      main: { pos: [0, 1.7, 3.6], look: [0, 0.9, -3.5], yaw: 65, pitch: 20 },
      gate: { pos: [0, 1.6, 3.4], look: [0, 1.1, gateZ], parent: 'main', yaw: 20, pitch: 12 },
      graves: { pos: [-1.0, 1.6, 1.0], look: [-1.2, 0.5, -2.5], parent: 'main', yaw: 35, pitch: 15 },
      lisa: { pos: [lX - 0.15, 1.5, lZ + 1.8], look: [lX, 0.42, lZ + 0.3], parent: 'main', yaw: 20, pitch: 15, fov: 55 },
      chapel: { pos: [cX + 0.6, 1.6, chapelFront + 2.2], look: [cX, 1.2, chapelFront], parent: 'main', yaw: 20, pitch: 12 },
      shed: { pos: [shX - 0.3, 1.6, shZ + 2.6], look: [shX, 0.8, shZ], parent: 'main', yaw: 20, pitch: 12 },
    },
    hotspots,
    interactions,
    enter: async () => {
      if (!g.flag('ch.cemEntered')) {
        g.set('ch.cemEntered');
        await sleep(300);
        await g.say([{ who: 'diego', key: 'ch.cem1' }, { who: 'diego', key: 'ch.cem2' }]);
      }
    },
    hint: () => churchHint(g),
  };
}
