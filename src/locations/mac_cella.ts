import * as THREE from 'three';
import { Game, Location, Hotspot, Interaction } from '../game';
import { room, rbox, mesh, mat, hitBox, dust, lathe, textPlane, canvasTex, noise, cyl } from '../builders';
import { prop } from '../models';
import { createBruno } from '../characters';
import { t } from '../i18n';
import { holdBreath } from '../minigames';
import { sleep, mac2Hint, smear } from './mac2_common';

/**
 * The cold room of the Premiata Macelleria, opened with the key Lisa gave him in the dream.
 * Frost on the steel, carcasses on the rail, a shape under a sheet. On the floor, in a block of
 * ice, a bundle wrapped in a lace shawl: what is left of Lisa. Touch it, and Bruno's steps come
 * down the shop: hide, and hold your breath while he searches with his lantern. When he is gone:
 * the thermostat to DEFROST, then warm the ice with your hands until it gives her up.
 */
export function createMacCella(g: Game): Location {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.Fog(0x05070a, 2, 6.5);
  scene.userData.envIntensity = 0.06;
  const W = 2.8, H = 2.3, D = 3.2;
  const frost = new THREE.MeshStandardMaterial({
    map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#9aa2a8';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 400; i++) {
        c.fillStyle = `rgba(235,240,245,${Math.random() * 0.25})`;
        c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 6, 1 + Math.random() * 2);
      }
      noise(c, w, h, 3000, 0.1);
    }, [3, 2]),
    roughness: 0.55,
    metalness: 0.3,
  });
  scene.add(room(W, H, D, { wall: frost, floor: mat(0x4a5054, { roughness: 0.3, metalness: 0.2 }), ceil: frost }));
  scene.add(new THREE.AmbientLight(0xc8d8ff, 0.05));
  const cold = new THREE.PointLight(0xdfe8ff, 1.6, 5, 1.6);
  cold.position.set(0, 2.1, -0.6);
  scene.add(cold);
  const lamp = rbox(0.5, 0.05, 0.12, 0.01, new THREE.MeshBasicMaterial({ color: 0xe8f0ff }), 0, H - 0.03, -0.6);
  lamp.userData.noPick = true;
  scene.add(lamp);
  const motes = dust([-1.3, 0.2, -1.5], [1.3, 2.2, 1.5], 160);
  scene.add(motes.points);

  // rail and carcasses (hide behind them)
  const steel = new THREE.MeshStandardMaterial({ color: 0xa8b0b4, metalness: 1, roughness: 0.3 });
  scene.add(rbox(2.4, 0.04, 0.04, 0.01, steel, 0, 2.0, -0.9));
  const meat = new THREE.MeshStandardMaterial({
    map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#6a5856';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 30; i++) {
        c.strokeStyle = `rgba(220,212,200,${0.1 + Math.random() * 0.25})`;
        c.lineWidth = 0.5 + Math.random() * 3;
        c.beginPath();
        let x = Math.random() * w, y = Math.random() * h;
        c.moveTo(x, y);
        for (let k = 0; k < 6; k++) c.lineTo((x += (Math.random() - 0.5) * 60), (y += (Math.random() - 0.5) * 60));
        c.stroke();
      }
      for (let i = 0; i < 300; i++) {
        c.fillStyle = `rgba(230,236,240,${Math.random() * 0.3})`;
        c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1);
      }
      noise(c, w, h, 2500, 0.1);
    }, [1, 2]),
    roughness: 0.45,
  });
  const fat = mat(0xd8d2c8, { roughness: 0.6 });
  for (const x of [-0.9, -0.3, 0.3]) {
    const c = new THREE.Group();
    const body = lathe([[0, -0.75], [0.12, -0.6], [0.24, -0.15], [0.22, 0.25], [0.07, 0.55], [0, 0.6]], meat, 0, 0, 0, 14);
    body.scale.z = 0.7;
    c.add(body);
    const cut = lathe([[0, -0.7], [0.1, -0.56], [0.2, -0.14], [0.18, 0.22], [0.06, 0.5], [0, 0.54]], fat, 0, 0, 0.03, 14);
    cut.scale.set(0.9, 0.95, 0.6);
    c.add(cut);
    const hook = prop('meatHook', { height: 0.3, grey: 0.6 });
    if (hook) {
      hook.position.set(0, 0.55, 0);
      c.add(hook);
    }
    c.position.set(x, 1.3, -0.9);
    c.userData.sway = x * 3;
    c.traverse((o) => (o.userData.noPick = true));
    scene.add(c);
  }
  // the shape under the sheet, along the right wall (hide under the sheet next to it)
  const corpse = prop('corpse', { width: 0.85, turn: Math.PI / 2, grey: 1.4 });
  if (corpse) {
    corpse.position.set(W / 2 - 0.45, 0, 0.0);
    corpse.traverse((o) => (o.userData.noPick = true));
    scene.add(corpse);
  } else scene.add(rbox(0.6, 0.25, 1.7, 0.1, mat(0xcfcac0, { roughness: 1 }), W / 2 - 0.45, 0.12, 0.0));
  scene.add(smear(0.8, 1.6, W / 2 - 0.6, 0.6, 0.2, 9));

  // the thermostat on the left wall, by the door: a big black dial
  const TX = -W / 2 + 0.02, TY = 1.35, TZ = 1.05;
  const panel = textPlane([t('m2.thermo1'), '', '', '', t('m2.thermo2')], 0.34, 0.42, { bg: '#c8c4b8', fg: '#2a2a2a', size: 22, px: 160 });
  panel.position.set(TX + 0.01, TY, TZ);
  panel.rotation.y = Math.PI / 2;
  scene.add(panel);
  const knob = new THREE.Group();
  knob.add(cyl(0.085, 0.09, 0.05, mat(0x141414, { roughness: 0.4 }), 0, 0, 0, 24).rotateZ(Math.PI / 2));
  knob.add(rbox(0.012, 0.11, 0.02, 0.003, mat(0xe8e4dc), 0.03, 0.04, 0));
  knob.position.set(TX + 0.05, TY - 0.02, TZ);
  scene.add(knob);
  const knobAngle0 = 0.6, knobDefrost = -2.0;
  let knobA = g.flag('m2.thermo') ? knobDefrost : knobAngle0;
  const syncKnob = () => (knob.rotation.x = knobA);
  syncKnob();

  // the block of ice with the bundle frozen inside
  const iceX = -0.45, iceZ = 0.15;
  const iceM = new THREE.MeshStandardMaterial({ color: 0xb8ccd8, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.15, depthWrite: false });
  const ice = rbox(0.9, 0.42, 0.62, 0.06, iceM, iceX, 0.21, iceZ);
  scene.add(ice);
  const lace = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#d8d2c4';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(120,110,95,0.6)';
    c.lineWidth = 2;
    for (let y = 0; y < h; y += 16)
      for (let x = (y / 16) % 2 ? 8 : 0; x < w; x += 16) {
        c.beginPath();
        c.arc(x, y, 6, 0, Math.PI * 2);
        c.stroke();
      }
    noise(c, w, h, 2000, 0.1);
  }, [2, 2]);
  const bundle = new THREE.Group();
  const wrap = lathe([[0.001, 0], [0.14, 0.01], [0.2, 0.08], [0.21, 0.16], [0.16, 0.24], [0.07, 0.28], [0.001, 0.29]], new THREE.MeshStandardMaterial({ map: lace, roughness: 0.9 }), 0, 0, 0, 20);
  wrap.scale.set(1.5, 0.75, 0.9);
  bundle.add(wrap);
  // the knot, and a lock of pale hair coming out of it
  bundle.add(mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 14), mat(0xe8e4dc), 0.22, 0.12, 0).rotateY(Math.PI / 2));
  const hair = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.2, 0.16, 0.05), new THREE.Vector3(0.28, 0.1, 0.1), new THREE.Vector3(0.32, 0.02, 0.06)]), 10, 0.012, 5), mat(0xb8a888, { roughness: 0.8 }));
  bundle.add(hair);
  bundle.position.set(iceX, 0.04, iceZ);
  bundle.rotation.y = 0.3;
  scene.add(bundle);
  const puddle = mesh(new THREE.CircleGeometry(0.7, 28), new THREE.MeshStandardMaterial({ color: 0x1a2024, transparent: true, opacity: 0, roughness: 0.02, metalness: 0.4, depthWrite: false }), iceX, 0.004, iceZ, false);
  puddle.rotation.x = -Math.PI / 2;
  puddle.userData.noPick = true;
  scene.add(puddle);
  let thaw = Number(g.flag('m2.thaw') ?? 0);
  const syncIce = () => {
    const k = g.flag('m2.thawed') ? 1 : thaw;
    ice.visible = k < 1;
    ice.scale.set(1 - k * 0.35, 1 - k * 0.75, 1 - k * 0.35);
    ice.position.y = 0.21 * (1 - k * 0.75);
    iceM.opacity = 0.55 - k * 0.3;
    (puddle.material as THREE.MeshStandardMaterial).opacity = Math.min(0.75, k * 0.9);
    puddle.scale.setScalar(0.4 + k * 0.6);
    bundle.visible = !g.flag('m2.remains');
  };
  syncIce();

  // the inside of the door: scratched by a child, low down
  const scratches = textPlane(['DIEGO', 'DIEGO', 'DIEGO'], 0.55, 0.45, { bg: 'transparent', fg: '#4a5054', size: 34, px: 128, font: "'Bradley Hand', 'Segoe Print', cursive" });
  scratches.position.set(0, 0.75, D / 2 - 0.085);
  scratches.rotation.y = Math.PI;
  scene.add(scratches);
  const doorPivot = new THREE.Group();
  doorPivot.add(rbox(1.2, 2.1, 0.06, 0.02, new THREE.MeshStandardMaterial({ color: 0x8a9094, metalness: 0.4, roughness: 0.75 }), 0.6, 1.05, 0));
  doorPivot.position.set(-0.6, 0, D / 2 - 0.05);
  scene.add(doorPivot);

  // Bruno, with his lantern
  const brunoC = createBruno();
  const bruno = brunoC.group;
  bruno.visible = false;
  bruno.traverse((o) => (o.userData.noPick = true));
  const lantern = new THREE.PointLight(0xffd8a0, 0, 4, 1.6);
  lantern.position.set(0.25, 1.0, 0.35);
  bruno.add(lantern);
  const lm = prop('lantern', { height: 0.28 });
  if (lm) {
    lm.position.set(0.25, 0.8, 0.35);
    lm.traverse((o) => (o.userData.noPick = true));
    bruno.add(lm);
  }
  scene.add(bruno);

  // ---------------- hotspots ----------------
  const hIce = hitBox(1.0, 0.5, 0.75, iceX, 0.25, iceZ, 'ice');
  const hKnob = hitBox(0.2, 0.5, 0.45, TX + 0.08, TY, TZ, 'thermo');
  const hDoor = hitBox(1.3, 2.1, 0.3, 0, 1.05, D / 2 - 0.15, 'door');
  const hMeat = hitBox(2.0, 1.4, 0.6, -0.3, 1.3, -0.9, 'hideMeat');
  const hSheet = hitBox(0.8, 0.6, 1.9, W / 2 - 0.45, 0.3, 0, 'hideSheet');
  const hBehindDoor = hitBox(0.6, 2.0, 0.5, W / 2 - 0.4, 1.0, D / 2 - 0.35, 'hideDoor');
  scene.add(hIce, hKnob, hDoor, hMeat, hSheet, hBehindDoor);
  const say = (k: string) => g.say(k);

  // ---------------- Bruno's search ----------------
  type Spot = 'meat' | 'sheet' | 'door';
  const SPOT_POS: Record<Spot, THREE.Vector3> = { meat: new THREE.Vector3(-0.3, 0, -1.3), sheet: new THREE.Vector3(W / 2 - 0.45, 0, 0), door: new THREE.Vector3(W / 2 - 0.4, 0, D / 2 - 0.35) };
  // where he walks [x, z, seconds to get there, seconds to stay]
  const PATH: Record<Spot, [number, number, number, number][]> = {
    meat: [[0, 1.1, 1.2, 0.4], [-0.3, 0.6, 1.4, 1.6], [-0.15, -0.6, 1.8, 2.4], [0.4, 0.2, 1.6, 1.0], [-0.6, -0.62, 1.8, 2.2], [0, 1.0, 2.0, 0.4], [0, 1.9, 1.0, 0]],
    sheet: [[0, 1.1, 1.2, 0.4], [-0.3, 0.6, 1.4, 1.6], [0.3, 0.4, 1.4, 2.8], [-0.3, -0.3, 1.8, 1.0], [0.55, -0.2, 1.6, 3.0], [0, 1.0, 2.0, 0.4], [0, 1.9, 1.0, 0]],
    door: [[0, 1.1, 1.2, 0.6], [0.5, 1.2, 1.0, 0]],
  };
  let hidingAt: Spot | null = null;
  let choosing = false;
  let pick: ((s: Spot | null) => void) | null = null;
  let walkStart = 0, walkPath: [number, number, number, number][] = [];
  const brunoAt = (time: number) => {
    // position along the path at this time; and whether he's moving
    let t0 = 0;
    let from = new THREE.Vector2(0, D / 2 + 0.3);
    for (const [x, z, go, stay] of walkPath) {
      const to = new THREE.Vector2(x, z);
      if (time < t0 + go) {
        const k = (time - t0) / go;
        return { p: from.clone().lerp(to, k), moving: true, dir: to.clone().sub(from), done: false };
      }
      t0 += go;
      if (time < t0 + stay) return { p: to, moving: false, dir: null, done: false };
      t0 += stay;
      from = to;
    }
    return { p: from, moving: false, dir: null, done: true };
  };
  let searching = false;
  const danger = () => {
    if (!hidingAt || !bruno.visible) return 0;
    const s = SPOT_POS[hidingAt];
    const d = Math.hypot(bruno.position.x - s.x, bruno.position.z - s.z);
    return THREE.MathUtils.clamp(1.35 - d * 0.95, 0, 1);
  };
  const resetBruno = () => {
    bruno.visible = false;
    lantern.intensity = 0;
    bruno.userData.moving = false;
    doorPivot.rotation.y = 0;
    searching = false;
  };
  const doorAnim = async (to: number, ms = 600) => {
    const from = doorPivot.rotation.y;
    for (let i = 0; i <= 15; i++) {
      doorPivot.rotation.y = from + (to - from) * (i / 15);
      await sleep(ms / 15);
    }
  };
  const caught = async (key: string) => {
    searching = false;
    bruno.userData.moving = false;
    brunoC.setEyes(true);
    g.audio.rec('growl', { gain: 1.0, rate: 0.85 });
    await g.scare('bruno', 650);
    await g.ui.fadeOut(400);
    resetBruno();
    hidingAt = null;
    await g.view('main', 0);
    await g.ui.fadeIn(500);
    brunoC.setEyes(false);
    await g.say([{ who: 'diego', key }, { who: 'diego', key: 'm2.tryAgain' }]);
  };

  let inHide = false;
  const hidePhase = async (): Promise<void> => {
    inHide = true;
    // the steps in the shop, coming closer
    g.audio.steps(4, 0.6);
    await g.say([{ who: 'diego', key: 'm2.steps1' }]);
    await g.view('main', 0.5);
    choosing = true;
    hidingAt = null;
    // the hiding places must take taps while this tap is still running
    g.busy = false;
    const timer = document.createElement('div');
    timer.className = 'mg-hide-timer';
    document.body.append(timer);
    let left = 9;
    timer.textContent = t('m2.hideNow', { n: left });
    g.audio.steps(2, 0.7);
    const spot = await new Promise<Spot | null>((res) => {
      pick = res;
      const iv = window.setInterval(() => {
        left--;
        timer.textContent = t('m2.hideNow', { n: left });
        if (left % 2 === 0) g.audio.steps(1, 0.6);
        if (left <= 0) {
          clearInterval(iv);
          res(null);
        }
      }, 1000);
      const done = res;
      pick = (s) => {
        clearInterval(iv);
        done(s);
      };
    });
    timer.remove();
    choosing = false;
    pick = null;
    if (!spot) {
      // too slow: he's in the doorway
      bruno.visible = true;
      bruno.position.set(0, 0, D / 2 - 0.4);
      bruno.rotation.y = Math.PI;
      lantern.intensity = 3;
      await doorAnim(-1.3, 400);
      await caught('m2.caughtSlow');
      return hidePhase();
    }
    hidingAt = spot;
    g.audio.sfx('sheet');
    await g.view('hide_' + spot, 0.6);
    // he comes in
    await sleep(900);
    g.audio.sfx('creak');
    bruno.visible = true;
    bruno.position.set(0, 0, D / 2 + 0.3);
    lantern.intensity = 3;
    void doorAnim(-1.3, 700);
    walkPath = PATH[spot];
    walkStart = performance.now();
    searching = true;
    if (spot === 'door') {
      // the first place anybody looks: he swings the door back
      await sleep(2800);
      await doorAnim(0, 400);
      await caught('m2.caughtDoor');
      return hidePhase();
    }
    if (g.engine.torchOn) {
      // a lit torch under a sheet: he sees the glow at once
      await sleep(1600);
      await caught('m2.caughtTorch');
      return hidePhase();
    }
    const ok = await holdBreath({
      danger,
      over: () => brunoAt((performance.now() - walkStart) / 1000).done,
      lungs: spot === 'sheet' ? 3.4 : 3.8,
      labels: { hold: t('m2.breathHold'), near: t('m2.breathNear'), far: t('m2.breathFar'), out: t('m2.breathOut') },
    });
    if (!ok) {
      g.audio.sfx('breath');
      await caught('m2.caughtBreath');
      return hidePhase();
    }
    // he's gone
    searching = false;
    await doorAnim(0, 700);
    g.audio.sfx('thud');
    resetBruno();
    hidingAt = null;
    g.set('m2.bruno');
    await g.view('main', 0.8);
    inHide = false;
    await g.say([{ who: 'diego', key: 'm2.gone1' }, { who: 'diego', key: 'm2.gone2' }]);
  };

  // ---------------- thawing ----------------
  let lastRub = 0;
  const interactions: Interaction[] = [
    {
      kind: 'dial',
      obj: hKnob,
      center: new THREE.Vector3(TX + 0.05, TY - 0.02, TZ),
      when: () => g.viewName === 'thermo' && !!g.flag('m2.bruno') && !g.flag('m2.thermo'),
      onTurn: (delta) => {
        knobA = THREE.MathUtils.clamp(knobA - delta, knobDefrost - 0.2, knobAngle0 + 0.2);
        syncKnob();
        g.audio.sfx('tick');
      },
      onEnd: async () => {
        if (knobA <= knobDefrost + 0.25) {
          knobA = knobDefrost;
          syncKnob();
          g.set('m2.thermo');
          g.audio.sfx('clunk');
          cold.intensity = 1.0;
          await say('m2.thermoOk');
        }
      },
    },
    {
      kind: 'rub',
      obj: hIce,
      when: () => g.viewName === 'ice' && !!g.flag('m2.bruno') && !!g.flag('m2.thermo') && !g.flag('m2.thawed'),
      onRub: () => {
        const now = performance.now();
        if (now - lastRub < 70) return;
        lastRub = now;
        thaw = Math.min(1, thaw + 0.012);
        if (Math.random() < 0.15) g.audio.sfx('water');
        syncIce();
      },
      onEnd: async () => {
        g.set('m2.thaw', thaw);
        if (thaw >= 1) {
          g.set('m2.thawed');
          g.audio.sfx('glass');
          syncIce();
          return g.say([{ who: 'diego', key: 'm2.thawed1' }, { who: 'lisa', key: 'm2.thawed2' }]);
        }
        if (thaw > 0.5 && !g.flag('m2.thawHalf')) {
          g.set('m2.thawHalf');
          return say('m2.thawHalf');
        }
      },
    },
  ];

  const hotspots: Hotspot[] = [
    { id: 'ice', obj: hIce, view: 'ice', when: () => !g.flag('m2.remains') && !inHide, tap: async (item) => {
      if (item) return g.nope();
      if (!g.flag('m2.bruno')) {
        await g.say([{ who: 'diego', key: 'm2.ice1' }, { who: 'diego', key: 'm2.ice2' }]);
        return hidePhase();
      }
      if (g.flag('m2.thawed')) {
        g.set('m2.remains');
        g.give('lisaremains');
        g.audio.sfx('pickup');
        syncIce();
        g.audio.rec('ghostwhisper', { gain: 0.5 });
        return g.say([{ who: 'diego', key: 'm2.remains1' }, { who: 'lisa', key: 'm2.remains2' }, { who: 'diego', key: 'm2.remains3' }]);
      }
      if (!g.flag('m2.thermo')) return say('m2.iceCold');
      return say('m2.iceRub');
    } },
    { id: 'thermo', obj: hKnob, view: 'thermo', when: () => !inHide, tap: async (item) => {
      if (item) return g.nope();
      if (g.flag('m2.thermo')) return say('m2.thermoDone');
      if (!g.flag('m2.bruno')) return say('m2.thermoLook');
      return say('m2.thermoTurn');
    } },
    { id: 'hideMeat', obj: hMeat, when: () => choosing, tap: async () => pick?.('meat') },
    { id: 'hideSheet', obj: hSheet, when: () => choosing, tap: async () => pick?.('sheet') },
    { id: 'hideDoor', obj: hBehindDoor, when: () => choosing, tap: async () => pick?.('door') },
    { id: 'door', obj: hDoor, view: 'door', when: () => !inHide, tap: async (item) => {
      if (item) return g.nope();
      if (g.viewName === 'door' && !g.flag('m2.scratches')) {
        g.set('m2.scratches');
        return g.say([{ who: 'diego', key: 'm2.scratch1' }, { who: 'diego', key: 'm2.scratch2' }]);
      }
      g.audio.steps(3, 0.5, false);
      return g.go('macelleria');
    } },
  ];

  return {
    id: 'mac_cella',
    nameKey: 'place.macCella',
    next: ['macelleria'],
    scene,
    drone: 'macelleria',
    startView: 'main',
    exitTo: 'macelleria',
    canLeave: () => !inHide,
    dark: () => false,
    views: {
      main: { pos: [0, 1.65, 1.35], look: [0, 0.55, -0.9], yaw: 60, pitch: 20 },
      ice: { pos: [iceX + 0.15, 1.15, iceZ + 0.85], look: [iceX, 0.15, iceZ], parent: 'main', yaw: 20, pitch: 12, fov: 55 },
      thermo: { pos: [-0.4, 1.4, 1.0], look: [TX, TY, TZ], parent: 'main', yaw: 15, pitch: 10, fov: 50 },
      door: { pos: [0, 1.1, 0.1], look: [0, 0.75, D / 2], parent: 'main', yaw: 20, pitch: 12, fov: 55 },
      // from the hiding places: looking out at the door
      hide_meat: { pos: [-0.62, 1.0, -1.32], look: [0.3, 0.9, D / 2], yaw: 10, pitch: 8, fov: 60 },
      hide_sheet: { pos: [W / 2 - 0.4, 0.3, -0.5], look: [0, 0.8, D / 2], yaw: 10, pitch: 8, fov: 65 },
      hide_door: { pos: [W / 2 - 0.35, 1.5, D / 2 - 0.35], look: [-0.5, 1.0, 0], yaw: 10, pitch: 8, fov: 60 },
    },
    hotspots,
    interactions,
    update: (dt, time) => {
      motes.update(dt, time);
      if (!searching) cold.intensity = Math.random() < 0.01 ? 0.3 : g.flag('m2.thermo') ? 1.0 : 1.6;
      scene.traverse((o) => {
        if (o.userData.sway !== undefined) o.rotation.z = Math.sin(time * 0.4 + o.userData.sway) * 0.02;
      });
      // the ice slowly freezes back if you stop warming it
      if (!g.flag('m2.thawed') && g.flag('m2.thermo') && thaw > 0 && performance.now() - lastRub > 900) {
        thaw = Math.max(0, thaw - dt * 0.035);
        syncIce();
      }
      if (searching) {
        const s = brunoAt((performance.now() - walkStart) / 1000);
        bruno.position.set(s.p.x, 0, s.p.y);
        bruno.userData.moving = s.moving;
        if (s.dir && s.dir.lengthSq() > 1e-6) bruno.rotation.y = Math.atan2(s.dir.x, s.dir.y);
        else if (hidingAt) {
          // standing still, he swings the lantern around
          bruno.rotation.y += Math.sin(time * 1.3) * dt * 1.2;
        }
        lantern.intensity = 3 * (0.9 + Math.sin(time * 11) * 0.06);
      }
      if (bruno.visible) brunoC.update(dt, time, g.engine.camera);
    },
    enter: async () => {
      syncIce();
      if (!g.flag('m2.cellaEntered')) {
        g.set('m2.cellaEntered');
        await sleep(500);
        g.audio.sfx('whisper');
        await g.say([{ who: 'diego', key: 'm2.cellaEnter1' }, { who: 'diego', key: 'm2.cellaEnter2' }]);
      }
    },
    leave: () => {
      document.querySelectorAll('.mg-hide-timer, .mg-breath').forEach((e) => e.remove());
    },
    hint: () => mac2Hint(g),
    debug: { hidePhase, pickSpot: (s: Spot) => pick?.(s), setThaw: (v: number) => { thaw = v; syncIce(); } },
  };
}
