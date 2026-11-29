import * as THREE from 'three';
import { Game, Location, Hotspot } from '../game';
import { rbox, mesh, mat, hitBox, canvasTex, noise, woodMaterial, cyl, figure } from '../builders';
import { realCharacters, realGuest } from '../characters_real';
import { t } from '../i18n';
import { aisle } from '../minigames';
import { sleep, suitcase, dive, vgHint } from './vg_common';

/** a night landscape for the windows: snowy mountains under the moon, endless (it scrolls) */
function landscapeTex() {
  const tex = canvasTex(1024, 256, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0a1020');
    sky.addColorStop(1, '#2a3448');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      c.fillStyle = `rgba(255,255,255,${Math.random() * 0.7})`;
      c.fillRect(Math.random() * w, Math.random() * h * 0.5, 1.5, 1.5);
    }
    // two ranges, the far one pale, the near one dark with snow caps: periodic in x
    const range = (base: number, amp: number, col: string, cap: string | null, seed: number) => {
      const path = new Path2D();
      path.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) {
        const y = base - amp * (0.5 + 0.3 * Math.sin((x / w) * Math.PI * 2 * 3 + seed) + 0.2 * Math.sin((x / w) * Math.PI * 2 * 7 + seed * 2));
        path.lineTo(x, y);
      }
      path.lineTo(w, h);
      path.closePath();
      c.fillStyle = col;
      c.fill(path);
      if (cap) {
        // snow on the high parts: clip to the range, paint a soft band above the snow line
        c.save();
        c.clip(path);
        const line = base - amp * 0.62;
        const gr = c.createLinearGradient(0, line - amp * 0.5, 0, line + 6);
        gr.addColorStop(0, cap);
        gr.addColorStop(0.85, cap);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gr;
        c.fillRect(0, 0, w, line + 6);
        c.restore();
      }
    };
    range(h * 0.75, h * 0.5, '#3a4660', '#c8d0e0', 1);
    range(h * 0.95, h * 0.35, '#141a24', '#8a94a8', 4);
    // telegraph poles
    c.fillStyle = '#05070a';
    for (let x = 30; x < w; x += 170) c.fillRect(x, h * 0.45, 4, h * 0.55);
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/**
 * The carriage, packed like a dream gets packed: people standing in the aisle with their luggage,
 * suitcases everywhere, nobody moving. At the far end, by the door, a suitcase with his tag.
 */
export function createVgVagone(g: Game): Location {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0806);
  scene.fog = new THREE.Fog(0x0a0806, 6, 16);
  scene.userData.envIntensity = 0.08;
  scene.add(new THREE.AmbientLight(0xffe0c0, 0.06));
  const car = new THREE.Group();
  scene.add(car);
  const L = 12, W = 2.8, H = 2.5;
  const panel = woodMaterial({ base: '#5a3a22', repeat: [6, 1] });
  const upper = mat(0x9a9080, { roughness: 0.8 });
  const floor = mesh(new THREE.PlaneGeometry(W, L), woodMaterial({ base: '#3a2a1c', plank: true, repeat: [1, 6] }), 0, 0, -L / 2 + 1, false);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  car.add(floor);
  // a runner down the aisle
  const runner = mesh(new THREE.PlaneGeometry(0.62, L), mat(0x5a1414, { roughness: 1 }), 0, 0.004, -L / 2 + 1, false);
  runner.rotation.x = -Math.PI / 2;
  car.add(runner);
  // curved ceiling
  const ceil = mesh(new THREE.PlaneGeometry(W, L), mat(0xd8cfb8, { roughness: 0.9 }), 0, H, -L / 2 + 1, false);
  ceil.rotation.x = Math.PI / 2;
  // ribs across the ceiling
  for (let z = 1; z > -L + 1; z -= 0.8) car.add(rbox(W, 0.04, 0.05, 0.01, mat(0xb8ae98), 0, H - 0.02, z));
  car.add(ceil);
  const tex = landscapeTex();
  tex.repeat.x = 4;
  const winM = new THREE.MeshBasicMaterial({ map: tex, color: 0xb0b8c8 });
  for (const s of [-1, 1]) {
    // wainscot, windows band, upper
    car.add(rbox(0.06, 0.9, L, 0.01, panel, s * W / 2, 0.45, -L / 2 + 1));
    car.add(rbox(0.06, 0.5, L, 0.01, upper, s * W / 2, H - 0.25, -L / 2 + 1));
    const glass = mesh(new THREE.PlaneGeometry(L, 0.8), winM, s * (W / 2 - 0.01), 1.3, -L / 2 + 1, false);
    glass.rotation.y = -s * Math.PI / 2;
    car.add(glass);
    for (let z = 1; z > -L + 1; z -= 1.6) car.add(rbox(0.07, 0.8, 0.12, 0.01, panel, s * (W / 2 - 0.02), 1.3, z));
    // luggage racks: brass rails and a net
    car.add(rbox(0.36, 0.02, L, 0.005, mat(0x8a7a50, { metalness: 0.8, roughness: 0.3 }), s * (W / 2 - 0.22), 1.95, -L / 2 + 1));
    car.add(cyl(0.012, 0.012, L, mat(0x8a7a50, { metalness: 0.8, roughness: 0.3 }), s * (W / 2 - 0.4), 2.0, -L / 2 + 1, 6).rotateX(Math.PI / 2));
  }
  // the far end: the door with its little window, the end wall
  car.add(mesh(new THREE.PlaneGeometry(W, H), panel, 0, H / 2, -L + 1, false));
  car.add(rbox(0.8, 2.0, 0.05, 0.01, woodMaterial({ base: '#3a2416' }), 0, 1.0, -L + 1.03));
  car.add(mesh(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshBasicMaterial({ color: 0x223040 }), 0, 1.5, -L + 1.06, false));
  car.add(mesh(new THREE.PlaneGeometry(W, H), panel, 0, H / 2, 1.4, false).rotateY(Math.PI));
  // seats facing each other, green velvet
  const velvet = mat(0x5a7a64, { roughness: 0.95 });
  for (let z = 0.2; z > -L + 2; z -= 1.6)
    for (const s of [-1, 1]) {
      const seat = new THREE.Group();
      seat.add(rbox(0.85, 0.12, 0.5, 0.05, velvet, 0, 0.46, 0));
      seat.add(rbox(0.85, 0.65, 0.12, 0.05, velvet, 0, 0.82, -0.26));
      seat.add(rbox(0.85, 0.4, 0.45, 0.02, panel, 0, 0.2, 0));
      seat.position.set(s * 0.92, 0, z);
      car.add(seat);
      const seat2 = seat.clone();
      seat2.rotation.y = Math.PI;
      seat2.position.z = z - 0.95;
      car.add(seat2);
    }
  // lamps
  const lamps: THREE.PointLight[] = [];
  for (let z = -0.5; z > -L + 1; z -= 3.2) {
    car.add(mesh(new THREE.SphereGeometry(0.06, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe0a8 }), 0, H - 0.12, z, false));
    const l = new THREE.PointLight(0xffd8a0, 2.4, 4.5, 1.6);
    l.position.set(0, H - 0.25, z);
    car.add(l);
    lamps.push(l);
  }
  lamps[0].castShadow = true;
  // suitcases on the racks
  for (let z = 0.6; z > -L + 1.5; z -= 0.9)
    for (const s of [-1, 1]) {
      if (Math.random() < 0.3) continue;
      const c = suitcase(0.5 + Math.random() * 0.2, Math.floor(Math.random() * 6), 0.8);
      c.position.set(s * (W / 2 - 0.25), 1.97, z);
      c.rotation.y = Math.PI / 2 + (Math.random() - 0.5) * 0.3;
      car.add(c);
    }

  // ---------------- the crowd in the aisle, and their luggage ----------------
  const crowd: { group: THREE.Group; update?: (dt: number, t: number, c: THREE.Camera) => void; from: THREE.Vector3; to: THREE.Vector3; fromR: number; toR: number }[] = [];
  const looks = [
    { female: false, cloth: '#3a3226', coat: '#2a2622', hat: 'fedora' as const }, { female: true, cloth: '#5a2a3a', coat: '#4a3a34', hat: 'cloche' as const, hatColor: 0x3a2a2a },
    { female: false, cloth: '#222a3a', coat: '#1e2228', hat: 'fedora' as const, hatColor: 0x2a2a2a }, { female: true, cloth: '#2a4a4a', coat: '#5a5048' },
    { female: false, cloth: '#4a3a2a', coat: '#3a3028' },
  ];
  const spots: [number, number, number, number, number, number][] = [
    // x, z in the aisle; x, z where they go (between the seats); rot from, to
    [0.05, -2.3, 0.6, -1.25, 0.3, -Math.PI / 2], [-0.1, -3.1, -0.6, -2.85, -0.4, Math.PI / 2], [0.1, -4.0, 0.6, -4.45, 2.8, -Math.PI / 2], [-0.05, -5.3, -0.6, -6.05, 0.2, Math.PI / 2], [0.08, -6.8, 0.6, -7.65, -2.6, -Math.PI / 2],
  ];
  if (realCharacters())
    looks.forEach((lk, i) => {
      const p = realGuest({ ...lk, lean: i % 2 ? 0.05 : 0 });
      p.group.traverse((o) => (o.userData.noPick = true));
      const sp = spots[i];
      crowd.push({ group: p.group, update: p.update, from: new THREE.Vector3(sp[0], 0, sp[1]), to: new THREE.Vector3(sp[2], 0.05, sp[3]), fromR: sp[4], toR: sp[5] });
      car.add(p.group);
    });
  else
    looks.forEach((_, i) => {
      const f = figure({ height: 1.7, hat: i % 2 === 0 });
      const sp = spots[i];
      crowd.push({ group: f, from: new THREE.Vector3(sp[0], 0, sp[1]), to: new THREE.Vector3(sp[2], 0, sp[3]), fromR: sp[4], toR: sp[5] });
      car.add(f);
    });
  // and every seat taken: people sitting with their coats on, hats on their knees, asleep
  const seated: { update: (dt: number, t: number, c: THREE.Camera) => void }[] = [];
  if (realCharacters()) {
    const SEATS: [number, number, boolean][] = [[0.92, 0.2, true], [-0.92, -0.75, false], [0.92, -2.35, false], [-0.92, -1.4, true], [0.92, -3.0, true], [-0.92, -3.95, false], [-0.92, -4.6, true], [0.92, -5.55, false]];
    const sl = [
      { female: true, cloth: '#3a2a2a', hat: 'cloche' as const, hatColor: 0x2a2020 }, { female: false, cloth: '#2a2a2a' }, { female: false, cloth: '#3a3a30', hat: 'fedora' as const },
      { female: true, cloth: '#2a3a3a' }, { female: false, cloth: '#1e1e22' }, { female: true, cloth: '#4a3a2a', hat: 'cloche' as const }, { female: false, cloth: '#3a2e24', hat: 'fedora' as const }, { female: true, cloth: '#2a2a3a' },
    ];
    const phone = matchMedia('(pointer: coarse)').matches;
    SEATS.forEach(([x, z, fwd], i) => {
      if (phone && i % 2) return;
      const p = realGuest({ ...sl[i], sit: true, lean: i % 3 === 0 ? 0.12 : 0 });
      p.group.traverse((o) => (o.userData.noPick = true));
      p.group.position.set(x + (i % 2 ? 0.16 : -0.16), 0.55 - p.pelvisY, z + (fwd ? -0.12 : 0.12));
      p.group.rotation.y = fwd ? 0 : Math.PI;
      car.add(p.group);
      seated.push(p);
    });
  }
  const bags: { o: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3 }[] = [];
  const bagSpots: [number, number, number, number][] = [[0.15, -0.9, 1.1, -0.2], [-0.2, -3.2, -1.1, -1.7], [0.2, -4.6, 1.1, -3.4], [-0.15, -6.2, -1.1, -5.0], [0.1, -7.6, 1.1, -6.6]];
  bagSpots.forEach(([x, z, tx, tz], i) => {
    const b = suitcase(0.55, i + 1, 0.8);
    b.rotation.y = Math.PI / 2 + (i % 2 ? 0.3 : -0.2);
    car.add(b);
    bags.push({ o: b, from: new THREE.Vector3(x, 0, z), to: new THREE.Vector3(tx, 1.97, tz) });
  });
  // the suitcase at the far end, with his tag: lit
  const goal = suitcase(0.62, 0, 0.6);
  goal.position.set(0, 0, -L + 1.6);
  goal.rotation.y = Math.PI / 2;
  car.add(goal);
  const goalL = new THREE.PointLight(0xfff0d0, 0, 2.5, 1.5);
  goalL.position.set(0, 0.8, -L + 2);
  car.add(goalL);

  let cleared = 0; // 0..1
  const place = (k: number) => {
    crowd.forEach((c) => {
      c.group.position.lerpVectors(c.from, c.to, k);
      c.group.rotation.y = c.fromR + (c.toR - c.fromR) * k;
    });
    bags.forEach((b) => {
      b.o.position.lerpVectors(b.from, b.to, k);
      b.o.position.y += Math.sin(k * Math.PI) * 0.4;
    });
    goalL.intensity = k * 5;
  };
  cleared = g.flag('vg.d1b') ? 1 : 0;
  place(cleared);

  const hCrowd = hitBox(1.2, 2.0, 7.5, 0, 1.0, -4.2, 'crowd');
  const hGoal = hitBox(0.9, 0.9, 0.9, 0, 0.4, -L + 1.6, 'goal');
  car.add(hCrowd, hGoal);

  // the level: the 6x6 board (found by BFS, 11 moves); 'D' is Diego, out on the right
  const PIECES = [
    { id: 'D', x: 0, y: 2, len: 2, horiz: true, me: true },
    { id: 'P0', x: 3, y: 3, len: 2, horiz: false, tone: 1 }, { id: 'P1', x: 2, y: 1, len: 3, horiz: false, tone: 2 },
    { id: 'P2', x: 0, y: 4, len: 3, horiz: true, tone: 3 }, { id: 'P5', x: 4, y: 1, len: 2, horiz: false, tone: 4 },
    { id: 'P6', x: 5, y: 3, len: 3, horiz: false, tone: 0 }, { id: 'P7', x: 4, y: 0, len: 2, horiz: true, tone: 2 },
    { id: 'P8', x: 3, y: 5, len: 2, horiz: true, tone: 1 },
  ];

  const hotspots: Hotspot[] = [
    { id: 'crowd', obj: hCrowd, when: () => !g.flag('vg.d1b'), tap: async (item) => {
      if (item) return g.nope();
      if (!g.flag('vg.crowd')) {
        g.set('vg.crowd');
        await g.say([{ who: 'voci', key: 'vg.crowd1' }, { who: 'diego', key: 'vg.crowd2' }]);
      }
      const ok = await aisle(g.ui, t('vg.aisleTitle'), t('vg.aisleText'), PIECES.map((p) => ({ ...p })), 2, { slide: () => g.audio.sfx('scrape'), done: () => g.audio.sfx('unlock') });
      if (!ok) return;
      g.set('vg.d1b');
      g.audio.sfx('thud');
      for (let i = 0; i <= 30; i++) {
        place(i / 30);
        await sleep(30);
      }
      cleared = 1;
      await g.say([{ who: 'diego', key: 'vg.crowd3' }]);
    } },
    { id: 'goal', obj: hGoal, view: 'end', tap: async (item) => {
      if (item) return g.nope();
      if (!g.flag('vg.d1b')) return g.say('vg.goalFar');
      await g.say([{ who: 'diego', key: 'vg.goal1' }]);
      g.audio.sfx('unlock');
      return dive(g, 'vg_ballo');
    } },
  ];

  return {
    id: 'vg_vagone',
    nameKey: 'place.vgVagone',
    next: ['vg_ballo'],
    scene,
    drone: 'map',
    startView: 'main',
    exitTo: 'vg_stazione',
    views: {
      main: { pos: [0, 1.62, 1.0], look: [0, 1.25, -6], yaw: 40, pitch: 15, fov: 64 },
      end: { pos: [0, 1.5, -L + 4.2], look: [0, 0.4, -L + 1.6], parent: 'main', yaw: 25, pitch: 15 },
    },
    hotspots,
    update: (dt, time) => {
      tex.offset.x = (tex.offset.x + dt * 0.06) % 1;
      // the carriage sways, the lamps flicker over the joints
      car.rotation.z = Math.sin(time * 1.3) * 0.006;
      car.position.y = Math.abs(Math.sin(time * 6)) * 0.004;
      lamps.forEach((l, i) => (l.intensity = 2.4 * (0.94 + Math.sin(time * 9 + i) * 0.04)));
      crowd.forEach((c) => c.update?.(dt, time, g.engine.camera));
      seated.forEach((c) => c.update(dt, time, g.engine.camera));
      void cleared;
    },
    enter: async () => {
      place(g.flag('vg.d1b') ? 1 : 0);
      if (!g.flag('vg.vg')) {
        g.set('vg.vg');
        await sleep(500);
        await g.say([{ who: 'diego', key: 'vg.car1' }]);
      }
    },
    hint: () => vgHint(g),
  };
}
