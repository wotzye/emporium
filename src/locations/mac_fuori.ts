import * as THREE from 'three';
import { Game, Location, Hotspot } from '../game';
import { rbox, mesh, mat, hitBox, canvasTex, noise, woodMaterial, cyl, lathe, plasterMaterial, stoneMaterial, textPlane } from '../builders';
import { prop } from '../models';
import { t } from '../i18n';
import { sleep } from './mac2_common';

/**
 * In front of the Premiata Macelleria, at night (after the old photograph of the shop): white
 * wall, the sign with the two cleavers, the window with the salami hanging, the bead curtain in
 * the doorway, the chopping blocks outside, the number 5. Diego closes the door and turns his
 * father's key in the lock: "tonight you close up".
 */
export function createMacFuori(g: Game): Location {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060a);
  scene.fog = new THREE.Fog(0x05060a, 6, 16);
  scene.userData.envIntensity = 0.06;
  scene.add(new THREE.HemisphereLight(0x8090b0, 0x101010, 0.12));
  const W = 7, H = 4;
  // the wall
  const wall = mesh(new THREE.PlaneGeometry(W, H), plasterMaterial({ base: '#c8c4ba', repeat: [3, 2], damp: 0.6 }), 0, H / 2, 0, false);
  scene.add(wall);
  scene.add(rbox(W, 0.14, 0.06, 0.01, stoneMaterial([6, 1], '#5a564e'), 0, 0.07, 0.03));
  const street = mesh(new THREE.PlaneGeometry(W + 4, 6), stoneMaterial([8, 5], '#6a665e'), 0, 0, 3, false);
  street.rotation.x = -Math.PI / 2;
  street.receiveShadow = true;
  scene.add(street);
  // the sign with the cleavers
  const signTex = canvasTex(1024, 256, (c, w, h) => {
    c.fillStyle = '#b8b2a6';
    c.fillRect(0, 0, w, h);
    noise(c, w, h, 6000, 0.12);
    c.strokeStyle = '#4a463e';
    c.lineWidth = 6;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#26221c';
    c.font = "bold 92px 'Times New Roman', serif";
    c.textAlign = 'center';
    c.fillText('PREMIATA', w / 2, 112);
    c.fillText('MACELLERIA', w / 2, 212);
    for (const [x, r] of [[110, -0.6], [w - 110, 0.6]] as const) {
      c.save();
      c.translate(x, h / 2);
      c.rotate(r);
      c.fillRect(-60, -24, 90, 48);
      c.fillRect(30, -8, 50, 16);
      c.restore();
    }
  });
  const sign = mesh(new THREE.PlaneGeometry(3.4, 0.85), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8 }), 1.0, 3.25, 0.03, false);
  scene.add(sign);
  // the door, ajar, the bead curtain behind it
  const DX = -1.8;
  scene.add(mesh(new THREE.PlaneGeometry(1.2, 2.3), new THREE.MeshBasicMaterial({ color: 0x0a0806 }), DX, 1.15, 0.01, false));
  for (const s of [-1, 1]) scene.add(rbox(0.08, 2.4, 0.1, 0.01, woodMaterial({ base: '#d8d2c4' }), DX + s * 0.64, 1.2, 0.04));
  scene.add(rbox(1.36, 0.08, 0.1, 0.01, woodMaterial({ base: '#d8d2c4' }), DX, 2.42, 0.04));
  const beads = new THREE.Group();
  const beadM = mat(0x8a8478, { roughness: 0.4, metalness: 0.3 });
  for (let k = 0; k < 22; k++) beads.add(cyl(0.006, 0.006, 2.2, beadM, DX - 0.55 + k * 0.052, 1.15, -0.05, 4));
  beads.traverse((o) => (o.userData.noPick = true));
  scene.add(beads);
  const pivot = new THREE.Group();
  const leaf = new THREE.Group();
  leaf.add(rbox(1.18, 2.28, 0.05, 0.01, woodMaterial({ base: '#3a2a1c', repeat: [1, 2] }), 0.59, 1.14, 0));
  leaf.add(mesh(new THREE.PlaneGeometry(0.7, 0.8), new THREE.MeshStandardMaterial({ color: 0x9aa4ac, transparent: true, opacity: 0.4, roughness: 0.1 }), 0.59, 1.6, 0.03, false));
  // the lock and, when it's in, the key
  leaf.add(rbox(0.08, 0.16, 0.03, 0.005, mat(0x8a7a50, { metalness: 0.8, roughness: 0.3 }), 1.05, 1.05, 0.04));
  const key = new THREE.Group();
  key.add(cyl(0.006, 0.006, 0.08, mat(0xa89870, { metalness: 0.9, roughness: 0.25 }), 0, 0, 0.04, 6).rotateX(Math.PI / 2));
  key.add(mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 14), mat(0xa89870, { metalness: 0.9, roughness: 0.25 }), 0, 0, 0.09).rotateY(0));
  key.position.set(1.05, 1.02, 0.05);
  key.visible = false;
  leaf.add(key);
  pivot.add(leaf);
  pivot.position.set(DX - 0.59, 0, 0.06);
  scene.add(pivot);
  const lockedNow = () => !!g.flag('m2.locked');
  pivot.rotation.y = lockedNow() ? 0 : -1.1;
  scene.add(textPlane(['5'], 0.16, 0.2, { bg: 'transparent', fg: '#3a3630', size: 120, px: 96 }).translateX(DX + 0.95).translateY(2.0).translateZ(0.02));
  // the shop window, lit from inside: salami and hams on hooks
  const WX = 1.7, WY = 1.65;
  const winLight = new THREE.PointLight(0xffe8c0, lockedNow() ? 0 : 1.6, 3, 1.6);
  winLight.position.set(WX, WY + 0.3, 0.5);
  scene.add(winLight);
  const winBack = mesh(new THREE.PlaneGeometry(1.7, 1.5), new THREE.MeshStandardMaterial({ color: 0x6a6460, emissive: 0xffe0b0, emissiveIntensity: lockedNow() ? 0 : 0.1 }), WX, WY, -0.3, false);
  scene.add(winBack);
  for (const s of [-1, 1]) scene.add(rbox(0.06, 1.6, 0.36, 0.01, mat(0xd8d4cc, { metalness: 0.4 }), WX + s * 0.88, WY, -0.14));
  scene.add(rbox(1.82, 0.06, 0.36, 0.01, mat(0xd8d4cc, { metalness: 0.4 }), WX, WY + 0.8, -0.14));
  scene.add(rbox(1.82, 0.06, 0.4, 0.01, mat(0xd8d4cc, { metalness: 0.4 }), WX, WY - 0.8, -0.12));
  scene.add(rbox(1.6, 0.02, 0.02, 0.003, mat(0xb8b8b8, { metalness: 0.9 }), WX, WY + 0.6, -0.15));
  const sal = mat(0x6a3a30, { roughness: 0.7 });
  for (let k = 0; k < 9; k++) {
    const len = 0.25 + (k % 3) * 0.08;
    const s = lathe([[0.001, 0], [0.03, 0.02], [0.035, len * 0.5], [0.03, len], [0.001, len + 0.02]], sal, WX - 0.7 + k * 0.17, WY + 0.58 - len, -0.15, 10);
    scene.add(s);
  }
  scene.add(mesh(new THREE.PlaneGeometry(1.7, 1.5), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0.7 }), WX, WY, 0.04, false));
  // chopping blocks and crates outside
  const block = new THREE.Group();
  block.add(rbox(0.8, 0.4, 0.6, 0.03, woodMaterial({ base: '#7a6248' }), 0, 0.75, 0));
  for (const sx of [-0.33, 0.33]) for (const sz of [-0.24, 0.24]) block.add(rbox(0.07, 0.6, 0.07, 0.01, woodMaterial({ base: '#5a4630' }), sx, 0.3, sz));
  block.position.set(0.3, 0, 0.45);
  scene.add(block);
  const crate = prop('crate', { width: 0.55, grey: 0.8 });
  if (crate) {
    crate.position.set(3.0, 0, 0.5);
    scene.add(crate);
  }
  // the street lamp
  const lampP = prop('streetLamp', { height: 3.6 });
  if (lampP) {
    lampP.position.set(-3.6, 0, 1.6);
    lampP.traverse((o) => (o.userData.noPick = true));
    scene.add(lampP);
  }
  const street1 = new THREE.SpotLight(0xffe0b0, 26, 12, 0.9, 0.6, 1.3);
  street1.position.set(-3.2, 3.4, 1.8);
  street1.target.position.set(-0.5, 0, 0);
  street1.castShadow = true;
  scene.add(street1, street1.target);

  const hDoor = hitBox(1.3, 2.4, 0.4, DX, 1.2, 0.1, 'door');
  const hWin = hitBox(1.8, 1.6, 0.3, WX, WY, 0.1, 'window');
  const hSign = hitBox(3.4, 0.9, 0.2, 1.0, 3.25, 0.1, 'sign');
  scene.add(hDoor, hWin, hSign);

  const lockUp = async () => {
    g.deselect();
    g.audio.sfx('creak');
    for (let i = 0; i <= 20; i++) {
      pivot.rotation.y = -1.1 * (1 - i / 20);
      await sleep(35);
    }
    g.audio.sfx('thud');
    await sleep(300);
    key.visible = true;
    g.audio.sfx('click');
    await sleep(350);
    // two turns
    for (const turn of [1, 2]) {
      for (let i = 0; i <= 10; i++) {
        key.rotation.z = (turn - 1 + i / 10) * Math.PI;
        await sleep(30);
      }
      g.audio.sfx('unlock');
      await sleep(300);
    }
    // inside, the light goes out
    for (let i = 10; i >= 0; i--) {
      winLight.intensity = 0.16 * i;
      (winBack.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.01 * i;
      await sleep(60);
    }
    g.take('shopkey');
    g.set('m2.locked');
    await sleep(500);
    await g.say([{ who: 'diego', key: 'm2.locked1' }, { who: 'diego', key: 'm2.locked2' }]);
    g.rebuild('map');
  };

  const hotspots: Hotspot[] = [
    { id: 'door', obj: hDoor, view: 'door', tap: async (item) => {
      if (lockedNow()) return item ? g.nope() : g.say('m2.doorLocked');
      if (item === 'shopkey') return lockUp();
      if (item) return g.nope();
      return g.say('m2.doorOpen');
    } },
    { id: 'window', obj: hWin, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      return g.say(lockedNow() ? 'm2.windowDark' : 'm2.window');
    } },
    { id: 'sign', obj: hSign, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      return g.say('m2.sign');
    } },
  ];

  return {
    id: 'mac_fuori',
    nameKey: 'place.macFuori',
    next: ['map'],
    scene,
    drone: 'map',
    startView: 'main',
    exitTo: 'map',
    canLeave: () => lockedNow(),
    views: {
      main: { pos: [0, 1.65, 5.2], look: [0, 1.7, 0], yaw: 40, pitch: 15, fov: 60 },
      door: { pos: [DX + 0.3, 1.5, 2.0], look: [DX, 1.2, 0], parent: 'main', yaw: 20, pitch: 12 },
    },
    hotspots,
    update: (_dt, time) => {
      if (!lockedNow()) winLight.intensity = 1.6 * (0.95 + Math.sin(time * 7) * 0.03);
    },
    enter: async () => {
      if (!g.flag('m2.outside')) {
        g.set('m2.outside');
        await sleep(400);
        await g.say([{ who: 'diego', key: 'm2.outside1' }]);
      }
    },
    hint: () => (lockedNow() ? 'hint.m2.crypt' : 'hint.m2.lock'),
  };
}
