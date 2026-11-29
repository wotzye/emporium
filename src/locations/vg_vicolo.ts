import * as THREE from 'three';
import { Game, Location, Hotspot } from '../game';
import { rbox, mesh, mat, hitBox, dust, canvasTex, noise, woodMaterial, cyl, textPlane, drapedSheet } from '../builders';
import { prop } from '../models';
import { t } from '../i18n';
import { sleep, stackedStone, flagstones, suitcase, vgHint, arrived } from './vg_common';

/**
 * The alley of the Dream Suitcase, the way it really is: a corner of stacked stone, a peeling door
 * with a little grille on the left, a grate in the paving, and the shop window, lit red, the
 * curtain drawn, a few suitcases and a chalkboard: «Vetrina in allestimento». Over it, the sign.
 * Lisa's keys open the glass, and Diego, shrinking, walks into the window.
 */
export function createVgVicolo(g: Game): Location {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050505);
  scene.fog = new THREE.Fog(0x050505, 4, 11);
  scene.userData.envIntensity = 0.05;
  scene.add(new THREE.AmbientLight(0xffffff, 0.04));
  const W = 5.2, D = 4.4, H = 3.6;
  // the corner: the window wall (right, facing you at an angle) and the door wall (left)
  // the window wall, built around the opening (x -0.3..2.1, y 0.725..2.175)
  const x0 = 0.6 - W / 2, x1 = 0.6 + W / 2;
  const piece = (a: number, b: number, c: number, d: number) => {
    const m = stackedStone([(b - a) / 1.3, (d - c) / 1.2]);
    m.map!.offset.set(a / 1.3, c / 1.2);
    m.normalMap!.offset.set(a / 1.3, c / 1.2);
    scene.add(mesh(new THREE.PlaneGeometry(b - a, d - c), m, (a + b) / 2, (c + d) / 2, -D / 2, false));
  };
  piece(x0, -0.3, 0, H);
  piece(2.1, x1, 0, H);
  piece(-0.3, 2.1, 0, 0.725);
  piece(-0.3, 2.1, 2.175, H);
  const wallL = mesh(new THREE.PlaneGeometry(D, H), stackedStone([3.4, 3]), -W / 2 + 0.6, H / 2, 0, false);
  wallL.rotation.y = Math.PI / 2;
  scene.add(wallL);
  const floor = mesh(new THREE.PlaneGeometry(W + 2, D + 2), flagstones([3, 3]), 0, 0, 0, false);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const ceil = mesh(new THREE.PlaneGeometry(W + 2, D + 2), mat(0x0c0b0a, { roughness: 1 }), 0, H, 0, false);
  ceil.rotation.x = Math.PI / 2;
  scene.add(ceil);
  // iron uprights on the wall, like the beams in the photo
  for (const x of [-1.2, 2.45, 3.1]) scene.add(rbox(0.06, H, 0.06, 0.01, mat(0x161514, { metalness: 0.6, roughness: 0.6 }), x, H / 2, -D / 2 + 0.04));
  const motes = dust([-2, 0.2, -2], [2.5, 3.2, 2], 140);
  scene.add(motes.points);

  // ---------------- the door on the left, with its grille and the lamp above ----------------
  const doorZ = 0.6;
  const door = new THREE.Group();
  door.add(rbox(0.06, 2.2, 1.0, 0.01, woodMaterial({ base: '#4a3424', plank: true }), 0, 1.1, 0));
  door.add(mesh(new THREE.PlaneGeometry(0.34, 0.26), mat(0x050505), 0.035, 1.75, 0, false).rotateY(Math.PI / 2));
  for (let k = 0; k < 6; k++) door.add(cyl(0.006, 0.006, 0.26, mat(0x1a1a1a, { metalness: 0.7 }), 0.04, 1.75, -0.14 + k * 0.056, 6));
  door.add(rbox(0.04, 2.3, 0.06, 0.01, mat(0x161514, { metalness: 0.5 }), 0.02, 1.15, 0.53));
  door.add(rbox(0.04, 2.3, 0.06, 0.01, mat(0x161514, { metalness: 0.5 }), 0.02, 1.15, -0.53));
  door.position.set(-W / 2 + 0.63, 0, doorZ);
  scene.add(door);
  const lampG = new THREE.Group();
  lampG.add(mesh(new THREE.ConeGeometry(0.16, 0.12, 16, 1, true), mat(0x1a1814, { side: THREE.DoubleSide, metalness: 0.6 }), 0, 0, 0));
  const bulbM = new THREE.MeshBasicMaterial({ color: 0xfff0c8 });
  lampG.add(mesh(new THREE.SphereGeometry(0.04, 10, 8), bulbM, 0, -0.04, 0, false));
  lampG.position.set(-W / 2 + 0.95, 3.0, doorZ);
  scene.add(lampG);
  const lampL = new THREE.SpotLight(0xffe6c0, 9, 7, 0.9, 0.55, 1.4);
  lampL.position.set(-W / 2 + 0.95, 2.95, doorZ);
  lampL.target.position.set(0.4, 0, -0.6);
  lampL.castShadow = true;
  lampL.shadow.mapSize.set(1024, 1024);
  scene.add(lampL, lampL.target);

  // the grate in the paving
  const grate = new THREE.Group();
  grate.add(mesh(new THREE.PlaneGeometry(1.1, 0.7), mat(0x030303), 0, 0.003, 0, false).rotateX(-Math.PI / 2));
  for (let k = 0; k < 14; k++) grate.add(rbox(0.012, 0.02, 0.7, 0.002, mat(0x3a3a38, { metalness: 0.8, roughness: 0.5 }), -0.52 + k * 0.08, 0.012, 0));
  for (const z of [-0.33, 0.33]) grate.add(rbox(1.12, 0.022, 0.03, 0.003, mat(0x3a3a38, { metalness: 0.8 }), 0, 0.012, z));
  grate.position.set(-1.2, 0, 1.4);
  grate.rotation.y = 0.15;
  scene.add(grate);

  // ---------------- the shop window ----------------
  const wX = 0.9, wY = 1.45, wW = 2.4, wH = 1.45, wZ = -D / 2;
  // a recess in the wall, the sill, the frame
  const back = mesh(new THREE.PlaneGeometry(wW, wH), mat(0x120404), wX, wY, wZ - 0.5, false);
  scene.add(back);
  for (const [w, h, x, y, z] of [[wW, 0.04, wX, wY - wH / 2, wZ - 0.25], [wW, 0.04, wX, wY + wH / 2, wZ - 0.25]] as const) scene.add(rbox(w, h, 0.5, 0.005, woodMaterial({ base: '#2a1e14' }), x, y, z));
  for (const s of [-1, 1]) scene.add(rbox(0.04, wH, 0.5, 0.005, woodMaterial({ base: '#2a1e14' }), wX + s * wW / 2, wY, wZ - 0.25));
  scene.add(rbox(wW + 0.16, 0.06, 0.16, 0.01, woodMaterial({ base: '#3a2a1c' }), wX, wY - wH / 2 - 0.03, wZ + 0.05));
  for (const s of [-1, 1]) scene.add(rbox(0.07, wH + 0.1, 0.07, 0.01, woodMaterial({ base: '#2a1e14' }), wX + s * (wW / 2 + 0.04), wY, wZ + 0.02));
  scene.add(rbox(wW + 0.15, 0.07, 0.07, 0.01, woodMaterial({ base: '#2a1e14' }), wX, wY + wH / 2 + 0.04, wZ + 0.02));
  // the red curtain, draped and lit from inside
  const curtainTex = canvasTex(256, 512, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, 0);
    for (let k = 0; k <= 10; k++) gr.addColorStop(k / 10, k % 2 ? '#6a0006' : '#d0100c');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    noise(c, w, h, 3000, 0.1);
  });
  const curtain = drapedSheet(wW - 0.06, wH - 0.08, 0.12);
  curtain.material = new THREE.MeshStandardMaterial({ map: curtainTex, roughness: 0.95, emissive: 0xc4101a, emissiveIntensity: 0.55, emissiveMap: curtainTex, side: THREE.DoubleSide });
  curtain.position.set(wX, wY, wZ - 0.42);
  scene.add(curtain);
  const redL = new THREE.PointLight(0xff2010, 1.6, 3.2, 1.8);
  redL.position.set(wX, wY - 0.3, wZ + 0.7);
  scene.add(redL);
  // suitcases on the window floor, and the chalkboard
  const cases = [suitcase(0.75, 0), suitcase(0.5, 2), suitcase(0.6, 4)];
  cases[0].position.set(wX - 0.75, wY - wH / 2 + 0.02, wZ - 0.28);
  cases[1].position.set(wX + 0.05, wY - wH / 2 + 0.02, wZ - 0.3);
  cases[1].rotation.y = 0.3;
  cases[2].position.set(wX + 0.75, wY - wH / 2 + 0.02, wZ - 0.25);
  cases[2].rotation.y = -0.2;
  cases.forEach((c) => scene.add(c));
  const chalk = textPlane([t('vg.chalk1'), t('vg.chalk2')], 0.46, 0.34, { bg: '#1c1f1c', fg: '#e8e4d8', size: 34, px: 160, font: "'Bradley Hand', 'Segoe Print', cursive", border: '#5a4430' });
  chalk.position.set(wX - 0.4, wY - wH / 2 + 0.2, wZ - 0.1);
  chalk.rotation.x = -0.12;
  scene.add(chalk);
  // the glass, with a faint reflection
  scene.add(mesh(new THREE.PlaneGeometry(wW, wH), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, roughness: 0.05, metalness: 0.6 }), wX, wY, wZ + 0.01, false));
  // the sign: «LA VALIGIA DEI SOGNI», with the little suitcase
  const signTex = canvasTex(1024, 300, (c, w, h) => {
    c.fillStyle = '#c8bfaa';
    c.fillRect(0, 0, w, h);
    noise(c, w, h, 9000, 0.12);
    const gr = c.createRadialGradient(w / 2, h / 2, 50, w / 2, h / 2, w * 0.6);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(40,30,20,0.55)');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#1e1a14';
    c.font = "bold 96px 'Times New Roman', serif";
    c.textAlign = 'left';
    c.fillText('LA VALIGIA', 70, 125);
    c.fillText('DEI  SOGNI', 160, 245);
    // the suitcase silhouette
    c.save();
    c.translate(860, 150);
    c.rotate(0.12);
    c.fillRect(-80, -40, 160, 110);
    c.lineWidth = 16;
    c.strokeStyle = '#1e1a14';
    c.beginPath();
    c.arc(0, -40, 34, Math.PI, 0);
    c.stroke();
    c.restore();
  });
  const sign = mesh(new THREE.PlaneGeometry(2.6, 0.76), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8 }), wX + 0.1, wY + wH / 2 + 0.62, wZ + 0.03, false);
  sign.rotation.z = 0.03;
  scene.add(sign);
  // a couple of old trunks against the wall, outside, like the photo of the dream shop
  const tr = prop('trunkB', { width: 0.9, grey: 0.7 });
  if (tr) {
    tr.position.set(2.75, 0, -D / 2 + 0.45);
    tr.rotation.y = -0.2;
    scene.add(tr);
  }
  const sc = suitcase(0.62, 1);
  sc.position.set(2.7, tr ? 0.5 : 0, -D / 2 + 0.45);
  sc.rotation.y = 0.15;
  scene.add(sc);

  // ---------------- hotspots ----------------
  const hWin = hitBox(wW, wH, 0.4, wX, wY, wZ + 0.1, 'window');
  const hSign = hitBox(2.6, 0.8, 0.2, wX + 0.1, wY + wH / 2 + 0.62, wZ + 0.1, 'sign');
  const hDoor = hitBox(0.3, 2.2, 1.0, -W / 2 + 0.7, 1.1, doorZ, 'door');
  const hGrate = hitBox(1.1, 0.1, 0.7, -1.2, 0.05, 1.4, 'grate');
  scene.add(hWin, hSign, hDoor, hGrate);
  const say = (k: string) => g.say(k);

  const enter = async () => {
    g.set('vg.in');
    g.audio.sfx('unlock');
    await g.say([{ who: 'diego', key: 'vg.shrink1' }, { who: 'diego', key: 'vg.shrink2' }]);
    // the camera falls towards the glass, everything grows
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:60;pointer-events:none;background:#000;opacity:0;transition:opacity 0.8s';
    document.body.append(d);
    g.audio.sfx('whisper');
    g.engine.shake(0.02, 0.8);
    await sleep(20);
    d.style.opacity = '1';
    await sleep(850);
    const going = g.go('vg_vetrina', false);
    await arrived(g, 'vg_vetrina');
    d.style.opacity = '0';
    setTimeout(() => d.remove(), 900);
    await going;
  };

  const hotspots: Hotspot[] = [
    { id: 'window', obj: hWin, view: 'window', exit: () => !!g.flag('vg.in') && !g.flag('vg.cellaKey'), tap: async (item) => {
      if (item && item !== 'suitcasekey') return g.nope();
      if (g.flag('vg.cellaKey')) return say('vg.windowDark');
      if (g.flag('vg.in')) return enter();
      if (!g.has('suitcasekey')) return say('vg.windowNoKey');
      g.deselect();
      return enter();
    } },
    { id: 'sign', obj: hSign, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      return say('vg.sign');
    } },
    { id: 'door', obj: hDoor, view: 'door', tap: async (item) => {
      if (item) return g.nope();
      // after the butcher's: the old shop, where the last of it happens
      if (g.flag('m2.done')) {
        g.audio.sfx('creak');
        return g.go('valigia_bottega');
      }
      return say('vg.door');
    } },
    { id: 'grate', obj: hGrate, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      return say('vg.grate');
    } },
  ];

  return {
    id: 'vg_vicolo',
    nameKey: 'place.vgVicolo',
    next: ['vg_vetrina'],
    scene,
    drone: 'map',
    startView: 'main',
    exitTo: 'map',
    views: {
      main: { pos: [-0.2, 1.55, 2.3], look: [-0.1, 1.45, -2.2], yaw: 55, pitch: 18, fov: 66 },
      window: { pos: [wX, 1.5, wZ + 1.8], look: [wX, wY, wZ], parent: 'main', yaw: 20, pitch: 12, fov: 60 },
      door: { pos: [0.6, 1.6, doorZ + 0.2], look: [-W / 2, 1.3, doorZ], parent: 'main', yaw: 20, pitch: 12 },
    },
    hotspots,
    update: (dt, time) => {
      motes.update(dt, time);
      redL.intensity = 1.6 * (0.92 + Math.sin(time * 1.7) * 0.05 + Math.sin(time * 7.3) * 0.03);
    },
    enter: async () => {
      if (g.flag('vg.cellaKey') && !g.flag('vg.woke')) {
        g.set('vg.woke');
        g.set('vg.alley');
        await sleep(400);
        await g.say([{ who: 'diego', key: 'vg.woke1' }, { who: 'diego', key: 'vg.woke2' }]);
      } else if (!g.flag('vg.alley')) {
        g.set('vg.alley');
        await sleep(400);
        await g.say([{ who: 'diego', key: 'vg.alley1' }, { who: 'diego', key: 'vg.alley2' }]);
      }
    },
    hint: () => vgHint(g),
  };
}
