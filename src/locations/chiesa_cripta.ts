import * as THREE from 'three';
import { Game, Location, Hotspot } from '../game';
import { room, rbox, mesh, dust, hitBox, mat, textPlane, cyl, lathe } from '../builders';
import { t } from '../i18n';
import { photoOr, oldPhoto } from '../photos';
import { createMerchant } from '../characters';
import { stoneWall, stoneFloor, candle, sleep, churchHint, lisaGhostAt, FAMILY } from './chiesa_common';
import { prop } from '../models';

/**
 * The Corsini family tomb, under the chapel. On the back wall, the niches of the family: Bruno's
 * grandparents Franco and Amelia, his parents Vittorio and Carolina, Bruno, his wife Gloria; and two
 * more, open and empty, with the names
 * of the children already carved: Diego, Lisa. One candle that somebody keeps lit; on the stone
 * table, Lisa's diary. Reading it, Diego remembers (the 13th of March, the butcher's, the cold
 * room). Then Lisa: «I am not buried where everyone thinks.»
 */
export function createChiesaCripta(g: Game): Location {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.Fog(0x000000, 2.5, 8);
  scene.userData.envIntensity = 0.03;
  const W = 4, H = 2.6, D = 5;
  scene.add(room(W, H, D, { wall: stoneWall(), floor: stoneFloor(), ceil: stoneWall() }));
  scene.add(new THREE.AmbientLight(0xffffff, 0.02));
  const motes = dust([-1.8, 0.2, -2.3], [1.8, 2.4, 2.3], 120);
  scene.add(motes.points);
  // the side walls: older plates, worn smooth, and two stone benches
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const pl = textPlane(['✝', '· · ·'], 0.5, 0.36, { bg: '#a8a296', fg: '#4a463e', size: 22, px: 128 });
      pl.position.set(sd * (W / 2 - 0.015), 1.5, -1.4 + i * 1.1);
      pl.rotation.y = -sd * Math.PI / 2;
      scene.add(pl);
    }
    if (sd > 0) scene.add(rbox(0.35, 0.42, 1.6, 0.02, mat(0x6a665e, { roughness: 1 }), sd * (W / 2 - 0.2), 0.21, 0.6));
  }
  // the family wall: four columns, two rows. Bottom right, the children's niches: open, empty
  const marble = mat(0xc8c2b6, { roughness: 0.5 });
  const NICHES: { lines: string[]; photo: string; open?: boolean }[] = [
    { lines: ['Franco ' + FAMILY, '1868 – 1931'], photo: 'fam_franco' },
    { lines: ['Amelia Rossetti', 'in ' + FAMILY, '1872 – 1940'], photo: 'fam_amelia' },
    { lines: ['Vittorio ' + FAMILY, '1899 – 1960'], photo: 'fam_vittorio' },
    { lines: ['Carolina Marchetti', 'in ' + FAMILY, '1903 – 1966'], photo: 'fam_carolina' },
    { lines: ['Bruno ' + FAMILY, '1927 – 1975'], photo: 'fam_bruno' },
    { lines: ['Gloria Ferrante', 'in ' + FAMILY, '1931 – 1973'], photo: 'fam_gloria' },
    { lines: ['LISA ' + FAMILY.toUpperCase()], photo: 'fam_lisa', open: true },
    { lines: ['DIEGO ' + FAMILY.toUpperCase()], photo: 'fam_diego', open: true },
  ];
  const nW = 0.78, nH = 0.62, wallZ = -D / 2 + 0.02;
  const nichePos = (i: number) => new THREE.Vector3(-1.2 + (i % 4) * 0.8, 1.55 - Math.floor(i / 4) * 0.72, wallZ);
  scene.add(rbox(3.4, 1.6, 0.1, 0.01, mat(0x9a948a, { roughness: 0.8 }), 0, 1.2, wallZ + 0.03));
  // the little oval portrait on each plate, the way they do it here: a photo on porcelain
  const portrait = (key: string) => {
    const tex = oldPhoto(key, 200, 282, (c, w, h) => {
      c.fillStyle = '#d6d0c4';
      c.fillRect(0, 0, w, h);
    }, { age: 0.15, border: false });
    return mesh(new THREE.PlaneGeometry(0.22, 0.31), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.1 }), 0, 0, 0, false);
  };
  let lisaSlab: THREE.Group | null = null;
  let lisaHole: THREE.Mesh | null = null;
  NICHES.forEach((n, i) => {
    const p = nichePos(i);
    if (n.open) {
      // a dark empty hole, the slab leaning against the wall below it, the name and photo already on it
      const hole = mesh(new THREE.PlaneGeometry(nW - 0.08, nH - 0.1), new THREE.MeshBasicMaterial({ color: 0x030303 }), p.x, p.y, wallZ + 0.085, false);
      scene.add(hole);
      if (i === 6) lisaHole = hole;
      const slab = new THREE.Group();
      slab.add(textPlane(['', '', '', n.lines[0]], nW - 0.1, nH - 0.14, { bg: '#c8c2b6', fg: '#2a2620', size: 30, px: 200, lineH: 1.1 }));
      const ph = portrait(n.photo);
      ph.scale.setScalar(0.8);
      ph.position.set(0, 0.06, 0.002);
      slab.add(ph);
      slab.position.set(p.x + 0.05, 0.3, wallZ + 0.3);
      slab.rotation.set(-0.25, 0.1 * (i === 6 ? 1 : -1), 0);
      scene.add(slab);
      if (i === 6) {
        lisaSlab = slab;
        // already back home: the slab is in place
        if (g.flag('m2.rest')) {
          slab.position.set(p.x, p.y, wallZ + 0.1);
          slab.rotation.set(0, 0, 0);
        }
      }
      return;
    }
    const plate = textPlane(['✝', ...n.lines], 0.42, nH - 0.14, { bg: '#d6d0c4', fg: '#2a2620', size: 22, px: 200, lineH: 1.25 });
    scene.add(rbox(nW - 0.06, nH - 0.08, 0.02, 0.004, mat(0xd6d0c4, { roughness: 0.4 }), p.x, p.y, wallZ + 0.08));
    plate.position.set(p.x + 0.13, p.y, wallZ + 0.092);
    scene.add(plate);
    const ph = portrait(n.photo);
    ph.position.set(p.x - 0.22, p.y + 0.01, wallZ + 0.093);
    scene.add(ph);
    // a little bronze lamp under each plate; fresh flowers only under Bruno's
    scene.add(cyl(0.02, 0.025, 0.05, mat(0x6a5a3a, { metalness: 0.8, roughness: 0.4 }), p.x, p.y - nH / 2 + 0.06, wallZ + 0.12, 8));
  });
  const bp = nichePos(4);
  for (let k = 0; k < 5; k++) scene.add(mesh(new THREE.SphereGeometry(0.03, 6, 4), mat(0xd8d4cc), bp.x - 0.1 + k * 0.05, bp.y - nH / 2 + 0.12, wallZ + 0.14));
  scene.add(textPlane(['FAMIGLIA ' + FAMILY.toUpperCase()], 1.6, 0.16, { bg: '#9a948a', fg: '#1a1814', size: 40, px: 96 }).translateY(2.15).translateZ(wallZ + 0.09));
  const lisa = lisaGhostAt(scene, 0.9, 0, -0.9, -0.4);
  // the stone table, the candle, the diary
  const tX = -0.95, tZ = 0.75;
  // the old family sarcophagus in the middle: Lisa's diary lies on its lid
  const sarc = prop('tombB', { height: 0.85, grey: 0.8 });
  if (sarc) {
    sarc.position.set(tX, 0, tZ);
    sarc.rotation.y = Math.PI / 2;
    scene.add(sarc);
  } else scene.add(rbox(0.7, 0.85, 1.2, 0.02, mat(0x6a665e, { roughness: 1 }), tX, 0.425, tZ));
  // church candles under Bruno's niche, burnt low
  for (const dx of [-0.12, 0.1]) {
    const c = prop('candleM', { height: 0.12 + (dx > 0 ? 0.03 : 0) });
    if (!c) break;
    c.position.set(bp.x + dx, 0, -D / 2 + 0.25);
    scene.add(c);
  }
  const cnd = candle(0.25);
  cnd.group.position.set(tX - 0.1, 0.85, tZ - 0.35);
  scene.add(cnd.group);
  const diary = new THREE.Group();
  diary.add(rbox(0.22, 0.04, 0.3, 0.006, mat(0x3a1a1a, { roughness: 0.7 }), 0, 0.02, 0));
  diary.position.set(tX + 0.05, 0.86, tZ + 0.1);
  diary.rotation.y = -0.2;
  scene.add(diary);
  // the stairs back up
  for (let i = 0; i < 6; i++) scene.add(rbox(1.0, 0.05, 0.3, 0.01, stoneFloor(), 0, 0.15 + i * 0.3, D / 2 - 0.3 - i * 0.05));

  const hDiary = hitBox(0.35, 0.15, 0.4, tX + 0.05, 0.9, tZ + 0.1, 'diary');
  const hUp = hitBox(1.1, 2.0, 0.6, 0, 1.0, D / 2 - 0.4, 'up');
  const hNiches = hitBox(W, 2.0, 4.4, 0, 1.0, -0.1, 'niches');
  const hWall = NICHES.map((_, i) => {
    const p = nichePos(i);
    const hb = hitBox(nW, nH, 0.2, p.x, p.y, wallZ + 0.12, 'niche' + i);
    scene.add(hb);
    return hb;
  });
  scene.add(hDiary, hUp, hNiches);
  const say = (k: string) => g.say(k);

  // Diego's memory: drawn panels, or photos/mem_diego_N.jpg if they ship
  const draw = (i: number) => (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.fillStyle = ['#2a2622', '#1a1816', '#d8d2c6', '#0d0c0b', '#4a463f'][i];
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#0d0c0b';
    if (i === 0 || i === 1) {
      // two kids behind a counter; a big shadow with a cleaver
      c.fillRect(w * 0.3, h * 0.55, w * 0.06, h * 0.4);
      c.fillRect(w * 0.4, h * 0.6, w * 0.05, h * 0.35);
      c.fillRect(w * 0.65, h * 0.2, w * 0.12, h * 0.8);
    }
    if (i === 3) {
      c.fillStyle = '#d6cfc2';
      c.beginPath();
      c.ellipse(w * 0.7, h * 0.4, 30, 40, 0, 0, Math.PI * 2);
      c.fill();
    }
  };
  const panels = [0, 1, 2, 3, 4].map((i) => ({ text: t('mem.diego.' + (i + 1)), draw: photoOr('mem_diego_' + (i + 1), draw(i)) }));

  // the man in black, and his hourglass: he comes down for the last of his things
  const merC = createMerchant();
  const mer = merC.group;
  mer.position.set(-0.5, 0, -0.35);
  mer.rotation.y = 0.25;
  mer.visible = false;
  mer.traverse((o) => (o.userData.noPick = true));
  scene.add(mer);
  const fadeMer = (k: number) =>
    mer.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
        x.transparent = true;
        x.opacity = k;
        x.depthWrite = k > 0.9;
      }
    });
  const brass = mat(0x8a7444, { metalness: 0.85, roughness: 0.35 });
  const hourglass = new THREE.Group();
  hourglass.add(lathe([[0, 0], [0.045, 0], [0.045, 0.006], [0.04, 0.03], [0.006, 0.075], [0.04, 0.12], [0.045, 0.144], [0.045, 0.15], [0, 0.15]], new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.05 }), 0, 0, 0, 16));
  for (const y of [0, 0.15]) hourglass.add(cyl(0.055, 0.055, 0.012, brass, 0, y, 0, 16));
  const sandTop = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.04, 14), mat(0xcfc4a8, { roughness: 1 }));
  sandTop.position.y = 0.11;
  sandTop.rotation.x = Math.PI;
  hourglass.add(sandTop);
  hourglass.scale.setScalar(1.6);
  hourglass.position.set(tX + 0.1, 0.87, tZ - 0.2);
  hourglass.visible = false;
  hourglass.traverse((o) => (o.userData.noPick = true));
  scene.add(hourglass);
  // when he goes: sand, falling out of him
  const sandFall = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 500 * 3 }, (_, i) => (i % 3 === 1 ? Math.random() * 1.9 : (Math.random() - 0.5) * 0.5)), 3)),
    new THREE.PointsMaterial({ color: 0xcfc4a8, size: 0.02, transparent: true, opacity: 0 }),
  );
  sandFall.position.copy(mer.position);
  sandFall.userData.noPick = true;
  scene.add(sandFall);
  let sandK = -1;
  // the little bundle in the open niche
  const p6 = nichePos(6);
  const inNiche = mesh(new THREE.SphereGeometry(0.16, 14, 10), mat(0xd8d2c4, { roughness: 0.9 }), p6.x, p6.y - 0.12, wallZ + 0.0, false);
  inNiche.scale.set(1.3, 0.6, 0.8);
  inNiche.visible = !!g.flag('m2.rest') || !!g.flag('m2.inNiche');
  scene.add(inNiche);

  const closeSlab = async () => {
    const p = nichePos(6);
    if (!lisaSlab) return;
    const from = lisaSlab.position.clone();
    const r0 = lisaSlab.rotation.clone();
    g.audio.sfx('scrape');
    for (let k = 0; k <= 30; k++) {
      const f = k / 30;
      lisaSlab.position.set(from.x + (p.x - from.x) * f, from.y + (p.y - from.y) * f, from.z + (wallZ + 0.1 - from.z) * f);
      lisaSlab.rotation.set(r0.x * (1 - f), r0.y * (1 - f), 0);
      await sleep(45);
    }
    g.audio.sfx('thud');
  };
  const credits = async () => {
    g.audio.musicBox({ gain: 0.35, bars: 24 });
    await g.ui.rollCredits(`${import.meta.env.MODE === 'single' ? './' : import.meta.env.BASE_URL}logo.jpg`, t('title.name'), t('fin.creditsHead') + '\n\n' + t('ui.creditsText') + '\n\n' + t('fin.creditsTail'));
    await g.go('map', false);
  };

  // Lisa comes home; and the man in black comes for her, and makes his offer
  const bringHome = async () => {
    g.deselect();
    g.take('lisaremains');
    g.set('m2.inNiche');
    g.audio.sfx('sheet');
    inNiche.visible = true;
    if (lisaHole) (lisaHole.material as THREE.MeshBasicMaterial).color.set(0x1a1814);
    await g.say([{ who: 'diego', key: 'ch.home1' }]);
    // he is here
    g.audio.hush(6);
    g.audio.sfx('creak');
    await sleep(700);
    mer.visible = true;
    fadeMer(0);
    for (let i = 0; i <= 20; i++) {
      fadeMer(i / 20);
      await sleep(50);
    }
    merC.setEyes(true);
    hourglass.visible = true;
    await g.view('main', 0.8);
    await g.say([
      { who: 'mercante', key: 'fin.c1' },
      { who: 'mercante', key: 'fin.c2' },
      { who: 'diego', key: 'fin.c3' },
      { who: 'mercante', key: 'fin.c4' },
    ]);
    const c = await g.ui.choice(t('fin.choiceTitle'), t('fin.cChoiceText'), [t('fin.cAccept'), t('fin.cBury')]);
    g.set('demoEnd2');
    if (c === 0) {
      // he takes his hand: Lisa goes with the man in black, Diego gets the shop
      g.set('finaleAccept');
      await g.say([{ who: 'diego', key: 'fin.a1' }, { who: 'mercante', key: 'fin.a2' }]);
      g.audio.rec('ghostwhisper', { gain: 0.6 });
      await lisa.appear();
      await g.say([{ who: 'lisa', key: 'fin.a3' }]);
      await lisa.vanish();
      inNiche.visible = false;
      g.set('finale');
      g.diaryPage('finaleAccept');
      g.rebuild('map');
      g.rebuild('emporio');
      await g.ui.fadeOut(1500);
      await g.ui.cards(['fin.acc1', 'fin.acc2', 'fin.acc3', 'fin.acc4', 'fin.end5']);
      return credits();
    }
    // no: she stays with her family
    g.set('finaleBury');
    await g.say([{ who: 'diego', key: 'fin.b1' }, { who: 'mercante', key: 'fin.m4' }]);
    g.audio.rec('ghostwhisper', { gain: 0.6 });
    await lisa.appear();
    await g.say([{ who: 'lisa', key: 'fin.l1' }]);
    g.audio.sfx('heart');
    for (;;) {
      const ok = await g.physical('flip', 'fin.flipText');
      if (ok) break;
      await g.say([{ who: 'lisa', key: 'fin.l2' }]);
    }
    // the sand runs out of him
    hourglass.rotation.z = Math.PI;
    g.audio.rec('possessed', { gain: 0.5, dur: 3 });
    g.engine.shake(0.06, 1.2);
    merC.setEyes(false);
    sandK = 0;
    for (let i = 20; i >= 0; i--) {
      fadeMer(i / 20);
      mer.scale.y = 0.4 + (i / 20) * 0.6;
      await sleep(90);
    }
    mer.visible = false;
    hourglass.visible = false;
    await sleep(800);
    await g.view('wall', 0.8);
    await closeSlab();
    g.set('m2.rest');
    await g.say([{ who: 'lisa', key: 'ch.home2' }, { who: 'diego', key: 'ch.home3' }, { who: 'lisa', key: 'ch.home4' }]);
    await lisa.vanish();
    await g.say([{ who: 'diego', key: 'ch.home5' }]);
    g.audio.musicBox({ gain: 0.5, runDown: true, bars: 13 });
    await sleep(1500);
    g.set('finale');
    g.diaryPage('finaleBury');
    g.rebuild('map');
    g.rebuild('emporio');
    await g.ui.fadeOut(1500);
    await g.ui.cards(['fin.bury1', 'fin.bury2', 'fin.bury3', 'fin.bury4', 'fin.end5']);
    return credits();
  };

  const hotspots: Hotspot[] = [
    { id: 'diary', obj: hDiary, view: 'table', tap: async (item) => {
      if (item) return g.nope();
      g.audio.sfx('paper');
      await g.ui.doc(t('ch.diaryTitle'), t('ch.diary'), true);
      if (g.flag('ch.cryptDone')) return;
      // and then he remembers
      await g.ui.fadeOut(800);
      g.audio.rec('possessed', { gain: 0.35, dur: 4 });
      await g.ui.memory(t('mem.diego.title'), panels);
      g.diaryPage('memDiego');
      await g.ui.fadeIn(600);
      // she's here: a flash of her, as she was; then her
      await g.memoryFlash('mem_bruno_3', 900);
      g.audio.rec('ghostwhisper', { gain: 0.6 });
      await lisa.appear();
      await g.say([{ who: 'lisa', key: 'ch.lisa1' }, { who: 'diego', key: 'ch.lisa2' }, { who: 'lisa', key: 'ch.lisa3' }, { who: 'lisa', key: 'ch.lisa4' }]);
      await lisa.vanish();
      g.set('ch.cryptDone');
      g.note('note.notHere');
      await g.say([{ who: 'diego', key: 'ch.lisa5' }]);
    } },
    ...hWall.map((hb, i): Hotspot => ({
      id: 'niche' + i,
      obj: hb,
      view: 'wall',
      tap: async (item) => {
        if (i === 6 && item === 'lisaremains') return bringHome();
        if (i === 6 && g.flag('m2.rest')) return item ? g.nope() : say('ch.nicheLisaRest');
        if (i === 6 && g.flag('finaleAccept')) return item ? g.nope() : say('ch.nicheEmpty');
        if (item) return g.nope();
        return say('ch.niche' + i);
      },
    })),
    { id: 'niches', obj: hNiches, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      return say('ch.niches');
    } },
    { id: 'up', obj: hUp, lowPriority: true, tap: async (item) => {
      if (item) return g.nope();
      g.audio.steps(6, 0.5, false);
      return g.go('chiesa_cimitero');
    } },
  ];

  return {
    id: 'chiesa_cripta',
    nameKey: 'place.chCripta',
    next: ['chiesa_cimitero'],
    scene,
    drone: 'cripta',
    startView: 'main',
    exitTo: 'chiesa_cimitero',
    dark: () => true,
    views: {
      main: { pos: [0, 1.6, 1.6], look: [0, 0.9, -2.0], yaw: 60, pitch: 18 },
      table: { pos: [tX + 0.75, 1.45, tZ + 0.5], look: [tX, 0.86, tZ + 0.1], parent: 'main', yaw: 20, pitch: 12, fov: 55 },
      wall: { pos: [0, 1.4, 0.4], look: [0, 1.2, -D / 2], parent: 'main', yaw: 25, pitch: 15, fov: 62 },
    },
    hotspots,
    update: (dt, time) => {
      motes.update(dt, time);
      lisa.update(dt, time, g.engine.camera);
      if (mer.visible) merC.update(dt, time, g.engine.camera);
      if (sandK >= 0) {
        sandK += dt;
        const pm = sandFall.material as THREE.PointsMaterial;
        pm.opacity = Math.max(0, 0.9 - sandK * 0.25);
        sandFall.position.y = -sandK * 0.6;
        if (pm.opacity <= 0) sandK = -1;
      }
      const f = 0.85 + Math.sin(time * 9) * 0.08 + Math.sin(time * 23) * 0.05;
      cnd.light.intensity = 0.8 * f;
      cnd.flame.scale.y = 1.8 * f;
    },
    enter: async () => {
      if (!g.flag('ch.cryptEntered')) {
        g.set('ch.cryptEntered');
        await sleep(400);
        await g.say([{ who: 'diego', key: 'ch.crypt1' }, { who: 'diego', key: 'ch.crypt2' }]);
      }
    },
    hint: () => churchHint(g),
  };
}
