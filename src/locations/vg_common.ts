import * as THREE from 'three';
import type { Game } from '../game';
import { noise, normalFromCanvas, mesh, mat, canvasTex } from '../builders';
import { prop, type ModelId } from '../models';

/**
 * La Valigia dei Sogni — shared bits. In the alley Lisa's keys shrink Diego into the shop window;
 * four suitcases, one after the other, each a dream: the station, the ballroom, the sleeping dog,
 * and the cold room where Lisa waits with her book.
 */
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** stacked thin stones, like the alley in the photo: with relief */
let stoneM: THREE.MeshStandardMaterial | null = null;
export function stackedStone(repeat: [number, number] = [3, 2]) {
  if (stoneM) {
    const m = stoneM.clone();
    m.map = stoneM.map!.clone();
    m.map.repeat.set(repeat[0], repeat[1]);
    m.map.needsUpdate = true;
    m.normalMap = stoneM.normalMap!.clone();
    m.normalMap.repeat.set(repeat[0], repeat[1]);
    m.normalMap.needsUpdate = true;
    return m;
  }
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#1e1c1a';
  c.fillRect(0, 0, 512, 512);
  let y = 0;
  while (y < 512) {
    const rh = 14 + Math.random() * 16;
    let x = -Math.random() * 80;
    while (x < 512) {
      const rw = 40 + Math.random() * 120;
      const v = 70 + Math.random() * 50;
      c.fillStyle = `rgb(${v},${v * 0.98},${v * 0.95})`;
      c.beginPath();
      c.roundRect(x + 2, y + 2, rw - 4, rh - 4, 3);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.08)';
      c.fillRect(x + 3, y + 2, rw - 6, 2);
      x += rw;
    }
    y += rh;
  }
  noise(c, 512, 512, 14000, 0.12);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat[0], repeat[1]);
  stoneM = new THREE.MeshStandardMaterial({ map, normalMap: normalFromCanvas(cv, 6, repeat), normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.92 });
  stoneM.userData.shared = true;
  return stackedStone(repeat);
}

/** crazy paving: irregular flagstones */
export function flagstones(repeat: [number, number] = [3, 3]) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#121110';
  c.fillRect(0, 0, 512, 512);
  // jittered grid → polygons
  const n = 7, s = 512 / n;
  const P: [number, number][][] = [];
  for (let i = 0; i <= n; i++) {
    P.push([]);
    for (let j = 0; j <= n; j++) {
      const edge = i === 0 || j === 0 || i === n || j === n;
      P[i].push([j * s + (edge ? 0 : (Math.random() - 0.5) * s * 0.6), i * s + (edge ? 0 : (Math.random() - 0.5) * s * 0.6)]);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const v = 60 + Math.random() * 40;
      c.fillStyle = `rgb(${v},${v * 0.97},${v * 0.93})`;
      const q = [P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]];
      // pull the corners in a little: the joints
      const cx = q.reduce((a, b) => a + b[0], 0) / 4, cy = q.reduce((a, b) => a + b[1], 0) / 4;
      c.beginPath();
      q.forEach(([x, yy], k) => {
        const px = cx + (x - cx) * 0.92, py = cy + (yy - cy) * 0.92;
        if (k) c.lineTo(px, py);
        else c.moveTo(px, py);
      });
      c.closePath();
      c.fill();
    }
  noise(c, 512, 512, 16000, 0.1);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat[0], repeat[1]);
  return new THREE.MeshStandardMaterial({ map, normalMap: normalFromCanvas(cv, 5, repeat), roughness: 0.85 });
}

/** a suitcase from the models (old, grey) or a plain box */
const KINDS: ModelId[] = ['suitA', 'suitB', 'suitC', 'suitD', 'trunkA', 'suitcase'];
export function suitcase(w: number, kind = 0, grey = 0.75) {
  const o = prop(KINDS[kind % KINDS.length], { width: w, grey });
  if (o) return o;
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(w, w * 0.32, w * 0.55), mat(0x4a3a2c, { roughness: 0.7 }), 0, w * 0.16, 0));
  return g;
}

/** the dream transition: everything goes white, and he falls into the next one */
export async function dive(g: Game, target: string) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;z-index:60;pointer-events:none;background:radial-gradient(circle at 50% 55%, #fff 0%, #f4efe4 40%, #d8d2c4 100%);opacity:0;transition:opacity 0.9s ease-in';
  document.body.append(d);
  g.audio.sfx('whisper');
  g.audio.sfx('steam');
  await sleep(30);
  d.style.opacity = '1';
  await sleep(950);
  // lift the white as soon as the new room is on screen, not after its opening lines
  // (those would otherwise be said, and tapped away, behind the white)
  const going = g.go(target, false);
  await arrived(g, target);
  d.style.transition = 'opacity 1.2s ease-out';
  d.style.opacity = '0';
  setTimeout(() => d.remove(), 1300);
  await going;
}

/** resolves once the game has switched to that room (before its enter() has finished) */
export async function arrived(g: Game, target: string) {
  for (let i = 0; i < 600 && g.loc?.id !== target; i++) await sleep(50);
  await sleep(150);
}

/** a little picture for a luggage tag or a thought bubble */
export function iconTex(draw: (c: CanvasRenderingContext2D, s: number) => void, bg = '#e8e1cf', round = false) {
  return canvasTex(256, 256, (c, w) => {
    if (round) {
      c.clearRect(0, 0, w, w);
      c.fillStyle = bg;
      c.beginPath();
      c.arc(w / 2, w / 2, w / 2 - 6, 0, Math.PI * 2);
      c.fill();
    } else {
      c.fillStyle = bg;
      c.fillRect(0, 0, w, w);
    }
    c.strokeStyle = '#1e1a14';
    c.fillStyle = '#1e1a14';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    draw(c, w);
  });
}

/** where in the dreams Diego has got to: one hint chain for all of them */
export function vgHint(g: Game): string {
  if (g.flag('vg.cellaKey')) return 'hint.vg.done';
  if (!g.flag('vg.in')) return 'hint.vg.window';
  if (!g.flag('vg.d1')) return g.flag('vg.ticket') ? 'hint.vg.pack' : 'hint.vg.ticket';
  if (!g.flag('vg.d1b')) return 'hint.vg.aisle';
  if (!g.flag('vg.d2')) return !g.flag('vg.outfit') ? 'hint.vg.naked' : g.flag('vg.invite') ? 'hint.vg.dress' : 'hint.vg.invite';
  if (!g.flag('vg.d2b')) return 'hint.vg.bigcase';
  if (!g.flag('vg.d3')) return 'hint.vg.dog' + Math.min(3, Number(g.flag('vg.dogStep') ?? 0));
  if (!g.flag('vg.d3b')) return 'hint.vg.dogcase';
  if (!g.flag('vg.cellaOpen')) return 'hint.vg.cella';
  return 'hint.vg.books';
}

/** the thought bubble over the sleeping dog */
export function bubbleTex(kind: 'ball' | 'bone' | 'hand' | 'stick') {
  return iconTex((c, s) => {
    c.lineWidth = 10;
    if (kind === 'stick') {
      // a stick flying, with motion lines
      c.save();
      c.translate(s / 2, s / 2);
      c.rotate(-0.6);
      c.lineWidth = 14;
      c.beginPath();
      c.moveTo(-s * 0.26, 0);
      c.lineTo(s * 0.26, 0);
      c.moveTo(s * 0.08, 0);
      c.lineTo(s * 0.16, -s * 0.08);
      c.stroke();
      c.restore();
      c.lineWidth = 5;
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.moveTo(s * 0.18, s * (0.62 + k * 0.07));
        c.lineTo(s * 0.32, s * (0.62 + k * 0.07));
        c.stroke();
      }
    } else if (kind === 'ball') {
      // the red ball (dark in the bubble: the white one would be white)
      c.fillStyle = '#5a2a2a';
      c.beginPath();
      c.arc(s / 2, s / 2, s * 0.24, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(s / 2 - s * 0.36, s / 2, s * 0.3, -0.6, 0.6);
      c.stroke();
      c.beginPath();
      c.arc(s / 2 + s * 0.36, s / 2, s * 0.3, Math.PI - 0.6, Math.PI + 0.6);
      c.stroke();
    } else if (kind === 'bone') {
      c.save();
      c.translate(s / 2, s / 2);
      c.rotate(-0.5);
      c.beginPath();
      c.roundRect(-s * 0.24, -s * 0.05, s * 0.48, s * 0.1, 8);
      c.stroke();
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        c.beginPath();
        c.arc(sx * s * 0.27, sy * s * 0.06, s * 0.07, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    } else {
      // a hand, stroking: palm and fingers, and a little heart
      c.beginPath();
      c.roundRect(s * 0.3, s * 0.42, s * 0.3, s * 0.26, 18);
      c.stroke();
      for (let k = 0; k < 4; k++) {
        c.beginPath();
        c.moveTo(s * (0.34 + k * 0.075), s * 0.44);
        c.lineTo(s * (0.34 + k * 0.075), s * (0.26 + Math.abs(k - 1.5) * 0.03));
        c.stroke();
      }
      c.beginPath();
      c.moveTo(s * 0.3, s * 0.56);
      c.lineTo(s * 0.2, s * 0.46);
      c.stroke();
      c.beginPath();
      c.moveTo(s * 0.72, s * 0.3);
      c.bezierCurveTo(s * 0.62, s * 0.18, s * 0.82, s * 0.14, s * 0.76, s * 0.27);
      c.bezierCurveTo(s * 0.7, s * 0.14, s * 0.9, s * 0.18, s * 0.8, s * 0.3);
      c.stroke();
    }
  }, '#f2eee4', true);
}
