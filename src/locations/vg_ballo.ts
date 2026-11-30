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
  scene.fog = new THREE.Fog(0x0c0806, 15, 34);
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
  for (const x of [0, 3]) {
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
    // a point light's shadow draws the whole hall six more times a frame: not on a phone
    l.castShadow = z < 0 && !matchMedia('(pointer: coarse)').matches;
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
  // the door to the cloakroom, back left: a velvet curtain under a small sign
  const CLX = -3.0, CLZ = -D / 2 + 0.06;
  const cloak = new THREE.Group();
  cloak.add(rbox(2.3, 3.4, 0.14, 0.03, GOLD(), 0, 1.7, 0));
  cloak.add(rbox(2.6, 0.22, 0.24, 0.03, GOLD(), 0, 3.45, 0.04));
  const cc = drapedSheet(2.0, 3.1, 0.14);
  cc.material = new THREE.MeshStandardMaterial({ color: 0x8a2a20, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x5a1a10, emissiveIntensity: 0.5 });
  cc.position.set(0, 1.58, 0.12);
  cloak.add(cc);
  const signTex = canvasTex(512, 128, (c, w, h) => {
    c.fillStyle = '#1a1208';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e0c060';
    c.lineWidth = 6;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#ffe9a0';
    c.font = "italic bold 70px 'Times New Roman', serif";
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(t('vg.cloakSign'), w / 2, h / 2 + 4);
  });
  const cs = mesh(new THREE.PlaneGeometry(2.0, 0.5), new THREE.MeshBasicMaterial({ map: signTex, fog: false }), 0, 3.85, 0.17, false);
  cloak.add(cs);
  // two sconces and a warm light spilling out under the curtain
  for (const sx of [-1.4, 1.4]) {
    cloak.add(mesh(new THREE.SphereGeometry(0.09, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), sx, 2.6, 0.25, false));
    cloak.add(rbox(0.06, 0.3, 0.12, 0.01, GOLD(), sx, 2.42, 0.18));
  }
  const cloakL = new THREE.PointLight(0xffd8a0, 14, 7, 1.4);
  cloakL.position.set(0, 2.6, 1.0);
  cloak.add(cloakL);
  cloak.add(mesh(new THREE.PlaneGeometry(2.0, 0.6), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.25, depthWrite: false }), 0, 0.01, 0.6, false).rotateX(-Math.PI / 2));
  cloak.position.set(CLX, 0, CLZ);
  scene.add(cloak);
  // the lectern with the dress code, on the right, under its own little lamp
  const LX = 4.4, LZ = -1.6;
  const lectern = new THREE.Group();
  const lw = woodMaterial({ base: '#3a2416' });
  lectern.add(lathe([[0.001, 0], [0.22, 0], [0.2, 0.05], [0.06, 0.1], [0.05, 1.0], [0.08, 1.05], [0.001, 1.05]], lw, 0, 0, 0, 20));
  const top = rbox(0.5, 0.04, 0.38, 0.01, lw, 0, 1.12, 0);
  top.rotation.x = 0.45;
  lectern.add(top);
  const codeCard = mesh(new THREE.PlaneGeometry(0.36, 0.26), new THREE.MeshStandardMaterial({ map: canvasTex(256, 186, (c, w, h) => {
    c.fillStyle = '#f2ead8';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#b08a40';
    c.lineWidth = 6;
    c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = '#3a2a1a';
    c.font = "italic 30px 'Times New Roman', serif";
    c.textAlign = 'center';
    c.fillText('Dress code', w / 2, 70);
    c.font = "20px 'Times New Roman', serif";
    c.fillText('— Gran Ballo —', w / 2, 110);
    for (let k = 0; k < 3; k++) c.fillRect(60, 130 + k * 14, w - 120, 3);
  }), roughness: 0.6 }), 0, 1.15, 0.01, false);
  codeCard.rotation.x = -Math.PI / 2 + 0.45;
  lectern.add(codeCard);
  lectern.position.set(LX, 0, LZ);
  lectern.rotation.y = -0.5;
  scene.add(lectern);
  const lecL = new THREE.SpotLight(0xfff0d0, 4, 5, 0.3, 0.5, 1.4);
  lecL.position.set(LX, H - 0.5, LZ + 0.4);
  lecL.target = lectern;
  scene.add(lecL);

  // ---------------- the guests: couples in the waltz hold, two who only watch ----------------
  type Guest = ReturnType<typeof realGuest>;
  const pairs: { g: THREE.Group; ps: Guest[]; i: number }[] = [];
  const watchers: Guest[] = [];
  // a full hall: how many depends on the graphics setting (each guest is a whole skinned body)
  const q = g.save.settings.quality;
  const phone = matchMedia('(pointer: coarse)').matches;
  const NP = phone ? (q === 'high' ? 5 : 3) : q === 'high' ? 10 : q === 'low' ? 5 : 8;
  const NW = phone ? (q === 'high' ? 3 : 2) : q === 'high' ? 8 : q === 'low' ? 3 : 6;
  const MEN = ['#111111', '#1a1a24', '#141414', '#22201c', '#0e0e10'];
  const GOWNS = ['#6a1a2a', '#1a3a5a', '#c8b88a', '#2a4a2a', '#5a2a5a', '#d8d0c0', '#3a2a1a', '#7a6a8a', '#1a1a1a', '#8a3a3a'];
  const HAIR = [0x2a2622, 0x6a4a2a, 0x1a1412, 0x8a6a4a, 0xb8a888];
  if (realCharacters()) {
    for (let i = 0; i < NP; i++) {
      const pg = new THREE.Group();
      const man = realGuest({ female: false, cloth: MEN[i % MEN.length], hair: i % 3 ? 'hairParted' : 'hairBuzzed', dance: 'lead', scale: 0.95 + (i % 3) * 0.03 });
      const wom = realGuest({ female: true, cloth: GOWNS[i % GOWNS.length], gown: GOWNS[i % GOWNS.length], hair: i % 2 ? 'hairBuns' : 'hairLong', hairColor: HAIR[i % HAIR.length], dance: 'follow', scale: 0.88 + (i % 2) * 0.03 });
      man.group.position.z = -0.19;
      wom.group.position.z = 0.19;
      wom.group.rotation.y = Math.PI;
      for (const p of [man, wom]) {
        p.group.traverse((o) => (o.userData.noPick = true));
        pg.add(p.group);
      }
      scene.add(pg);
      pairs.push({ g: pg, ps: [man, wom], i });
    }
    // those who watch: along the walls, in twos and threes
    const SPOTS: [number, number, number, boolean][] = [[-6.2, -3.0, 1.2, true], [-6.0, -2.3, 1.6, false], [6.2, -3.6, -1.3, false], [6.0, -2.9, -1.7, true], [-6.2, 2.4, 1.4, true], [6.1, 2.0, -1.4, false], [-1.8, -6.2, 0.2, false], [2.2, -6.2, -0.2, true]];
    SPOTS.slice(0, NW).forEach(([x, z, r, f], i) => {
      const p = realGuest({ female: f, cloth: f ? GOWNS[(i + 3) % GOWNS.length] : MEN[i % MEN.length], gown: GOWNS[(i + 3) % GOWNS.length], hair: f ? (i % 2 ? 'hairLong' : 'hairBuns') : 'hairParted', hairColor: HAIR[(i + 1) % HAIR.length] });
      p.group.traverse((o) => (o.userData.noPick = true));
      p.group.position.set(x, 0, z);
      p.group.rotation.y = r;
      scene.add(p.group);
      watchers.push(p);
    });
  }
  // the big suitcase in the middle: only once he is dressed properly
  const big = suitcase(1.5, 4, 0.6);
  big.position.set(0, 0, -0.4);
  big.rotation.y = 0.4;
  scene.add(big);
  const bigL = new THREE.SpotLight(0xfff0d0, 0, 9, 0.35, 0.6, 1.4);
  bigL.position.set(0, H - 0.2, -0.4);
  bigL.target = big;
  scene.add(bigL);

  const hLectern = hitBox(0.7, 1.3, 0.7, LX, 0.65, LZ, 'lectern');
  const hCloak = hitBox(2.3, 3.4, 0.5, CLX, 1.7, CLZ + 0.25, 'cloak');
  const hBig = hitBox(1.7, 1.0, 1.2, 0, 0.5, -0.4, 'big');
  const hGram = hitBox(0.8, 1.5, 0.8, 5.6, 0.75, -5.4, 'gram');
  scene.add(hLectern, hCloak, hBig, hGram);
  const camPos = new THREE.Vector3(0, 1.6, 6.6);
  const RIGHT = 'tux,shirtwhite,bowblack,patent';
  const outfitOk = () => g.flag('vg.outfit') === RIGHT;
  const sync = () => {
    const dressed = !!g.flag('vg.d2');
    big.visible = dressed;
    bigL.intensity = dressed ? 40 : 0;
    // naked: everybody stares; badly dressed: they still look, less
    const st = dressed ? 0 : g.flag('vg.outfit') ? 0.6 : 1;
    pairs.forEach((q) => q.ps.forEach((p) => p.setStare(st)));
    watchers.forEach((p) => p.setStare(dressed ? 0 : 1));
  };
  sync();

  const hotspots: Hotspot[] = [
    { id: 'lectern', obj: hLectern, view: 'lectern', tap: async (item) => {
      if (item) return g.nope();
      g.audio.sfx('paper');
      await g.ui.doc(t('vg.inviteTitle'), t('vg.invite'));
      if (!g.flag('vg.invite')) {
        g.set('vg.invite');
        g.note('note.vgInvite');
        await g.say([{ who: 'diego', key: 'vg.inviteAfter' }]);
      }
    } },
    { id: 'cloak', obj: hCloak, exit: () => !g.flag('vg.d2'), tap: async (item) => {
      if (item) return g.nope();
      if (g.flag('vg.d2')) return g.say('vg.railsDone');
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

  let stopMusic: (() => void) | null = null;
  let danceT = 7;
  let part = g.flag('vg.d2') ? 1 : 0;
  const aside = new THREE.Vector3();
  return {
    id: 'vg_ballo',
    nameKey: 'place.vgBallo',
    next: ['vg_guardaroba', 'vg_cane'],
    scene,
    drone: 'none',
    startView: 'main',
    exitTo: 'vg_vetrina',
    views: {
      main: { pos: camPos.toArray() as [number, number, number], look: [0, 1.3, -2], yaw: 60, pitch: 18, fov: 62 },
      lectern: { pos: [LX - 0.9, 1.75, LZ + 1.3], look: [LX, 1.1, LZ], parent: 'main', yaw: 25, pitch: 15 },
      big: { pos: [0.4, 1.8, 2.6], look: [0, 0.5, -0.4], parent: 'main', yaw: 25, pitch: 15 },
    },
    hotspots,
    update: (dt, time) => {
      const dressed = !!g.flag('vg.d2');
      // naked, the music plays on but nobody dances: they stand where they were and stare
      const dancing = dressed || !!g.flag('vg.outfit');
      // dressed properly: the couples stop and step aside, two rows along the walls, and leave him
      // a clear way to the big suitcase (like the passengers in the train)
      if (dressed) part = Math.min(1, part + dt / 2.2);
      if (dancing && part === 0) danceT += dt;
      const e = part * part * (3 - 2 * part);
      // the waltz: a slow turn around the hall, each couple turning gently on itself; when they
      // stare at him they stop where they are
      pairs.forEach((q) => {
        {
          // two rings of dancers: inner and outer, each evenly spread
          const ring = q.i % 2, nr = Math.ceil(NP / 2);
          const a = danceT * (ring ? 0.07 : 0.09) + Math.floor(q.i / 2) * ((Math.PI * 2) / nr) + ring * 0.4;
          const R = ring ? 3.6 : 2.1;
          q.g.position.set(Math.cos(a) * R, 0, -0.6 + Math.sin(a) * R * 0.85);
          if (dancing) q.g.rotation.y = -a + Math.sin(danceT * 0.9 + q.i) * 0.6;
          if (e > 0) {
            const side = q.i % 2 ? 1 : -1, row = Math.floor(q.i / 2);
            const fromR = q.g.rotation.y;
            q.g.position.lerp(aside.set(side * 3.8, 0, -3.6 + row * 1.6), e);
            // side by side along the wall, both turned towards the middle of the hall
            q.g.rotation.y = fromR + (((side > 0 ? 0 : Math.PI) - fromR + Math.PI * 3) % (Math.PI * 2) - Math.PI) * e;
          }
        }
        if (!dressed && !g.flag('vg.outfit')) {
          // naked: frozen, turned towards him
          const to = camPos.clone().sub(q.g.position);
          const want = Math.atan2(to.x, to.z) + Math.PI / 2;
          q.g.rotation.y += (((want - q.g.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 2);
        }
        q.ps.forEach((p) => p.update(dt, time, g.engine.camera));
      });
      watchers.forEach((p) => p.update(dt, time, g.engine.camera));
      chand.forEach((l, i) => (l.intensity = 26 * (0.96 + Math.sin(time * 3 + i * 2) * 0.03)));
    },
    enter: async () => {
      sync();
      stopMusic = g.audio.waltz({ gain: 0.4 });
      if (!g.flag('vg.outfit') && !g.flag('vg.d2')) {
        // naked: he says it every time he walks in like that
        g.set('vg.ballo');
        await sleep(600);
        await g.say([{ who: 'diego', key: 'vg.naked1' }, { who: 'diego', key: 'vg.naked2' }]);
      } else if (g.flag('vg.outfit') && !g.flag('vg.d2')) {
        await sleep(400);
        if (outfitOk()) {
          g.set('vg.d2');
          sync();
          g.audio.sfx('bell');
          await g.say([{ who: 'diego', key: 'vg.dressed1' }, { who: 'diego', key: 'vg.dressed2' }]);
        } else {
          await g.say([{ who: 'voci', key: 'vg.wrong0' }, { who: 'diego', key: g.flag('vg.invite') ? 'vg.wrong2' : 'vg.wrong1' }]);
        }
      }
    },
    leave: () => {
      stopMusic?.();
      stopMusic = null;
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
    { key: 'giacca', options: ['check', 'tails', 'cardigan', 'tux', 'tuxwhite'], right: 'tux' },
    { key: 'camicia', options: ['shirtflower', 'shirtwhite', 'tshirt', 'shirtcheck'], right: 'shirtwhite' },
    { key: 'collo', options: ['tie', 'bowwhite', 'foulard', 'bowblack', 'woolscarf'], right: 'bowblack' },
    { key: 'scarpe', options: ['bootsW', 'brogue', 'patent', 'sandal', 'slipper'], right: 'patent' },
  ];
  const hotspots: Hotspot[] = [
    { id: 'rails', obj: hRails, view: 'rails', tap: async (item) => {
      if (item) return g.nope();
      if (g.flag('vg.d2')) return g.say('vg.railsDone');
      const out: Record<string, string> = {};
      const ok = await dressUp(g.ui, t('vg.dressTitle'), t('vg.dressText'), ROWS, { pick: () => g.audio.sfx('sheet'), wrong: () => g.audio.sfx('wrong'), ok: () => g.audio.sfx('sheet') }, out);
      if (!ok) return;
      g.set('vg.outfit', ROWS.map((r) => out[r.key]).join(','));
      await g.say([{ who: 'diego', key: 'vg.dressOn' }]);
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
