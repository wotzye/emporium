import * as THREE from 'three';
import type { Game } from '../game';
import { canvasTex, noise, mesh, tileMaterial, plasterMaterial } from '../builders';
import { prop } from '../models';

/**
 * The butcher's, second time. With the cold room key Lisa gave him in the dream, Diego goes
 * back for her: her remains are frozen in there. Bruno comes; Diego hides; then thaws her free,
 * and finds his father waiting in the shop. The apron, the words a father wanted to hear, the
 * keys; he locks the shop himself and takes Lisa to the family crypt. Rooms: the shop, the cold
 * room, and the street in front of the shop.
 */
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** part two is on once the crypt is done; over once Bruno is at peace */
export const act2 = (g: Game) => !!g.flag('vg.cellaKey');
export const brunoFreed = (g: Game) => !!g.flag('m2.done');


export const butcherTiles = (w: number, h: number) =>
  tileMaterial({ a: '#d9d6cf', b: '#cdc9c1', n: 10, repeat: [w / 1.6, h / 1.6], grout: '#5c5952', grime: 1, rough: 0.25, checker: false });
export const butcherPlaster = (w: number, h: number) => plasterMaterial({ base: '#7a756b', repeat: [w / 2.5, h / 1.2], damp: 1.3 });
export const butcherFloor = () => tileMaterial({ a: '#7f7a72', b: '#36332f', n: 8, repeat: [3, 3], grout: '#24211e', grime: 1, rough: 0.4 });

/** a dark smear on the floor (dried, so it reads black in the noir filter) */
export function smear(w: number, d: number, x: number, z: number, rot = 0, seed = 1) {
  const m = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({
    map: canvasTex(256, 256, (c, W, H) => {
      let s = seed;
      const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
      for (let i = 0; i < 40; i++) {
        const x0 = r() * W, y0 = H * 0.1 + r() * H * 0.8, rad = 6 + r() * 30;
        const gr = c.createRadialGradient(x0, y0, 0, x0, y0, rad);
        gr.addColorStop(0, 'rgba(22,10,9,0.8)');
        gr.addColorStop(1, 'rgba(22,10,9,0)');
        c.fillStyle = gr;
        c.fillRect(0, 0, W, H);
      }
      // drag marks
      c.strokeStyle = 'rgba(20,9,8,0.55)';
      for (let k = 0; k < 4; k++) {
        c.lineWidth = 4 + r() * 6;
        c.beginPath();
        c.moveTo(W * 0.2 + k * 12, 0);
        c.bezierCurveTo(W * 0.4, H * 0.3, W * 0.6, H * 0.6, W * 0.5 + k * 10, H);
        c.stroke();
      }
      noise(c, W, H, 600, 0.05);
    }),
    transparent: true,
    roughness: 0.15,
    depthWrite: false,
  }), x, 0.007, z, false);
  m.rotation.set(-Math.PI / 2, 0, rot);
  m.userData.noPick = true;
  return m;
}

/** a human torso hung from a hook by a rope, pale and bloodless (null if the model isn't in) */
export function hangingTorso(height = 0.95) {
  const t = prop('torso', { height, rot: [Math.PI, 0, 0] });
  if (!t) return null;
  const skin = new THREE.MeshStandardMaterial({
    map: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#a9a39b';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        c.fillStyle = `rgba(60,40,38,${Math.random() * 0.18})`;
        c.beginPath();
        c.arc(Math.random() * w, Math.random() * h, 4 + Math.random() * 18, 0, Math.PI * 2);
        c.fill();
      }
      noise(c, w, h, 4000, 0.12);
    }, [2, 2]),
    roughness: 0.55,
  });
  t.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.material = skin;
  });
  const g = new THREE.Group();
  g.add(t);
  // t hangs from its top (the hips, upside down) down to the shoulders
  const rope = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 5), new THREE.MeshStandardMaterial({ color: 0x8c8578, roughness: 1 }), 0, height + 0.15, 0);
  g.add(rope);
  g.traverse((o) => (o.userData.noPick = true));
  return g;
}

/** one hint chain for all of part two */
export function mac2Hint(g: Game): string {
  if (!g.flag('m2.cellaOpen')) return 'hint.m2.cella';
  if (!g.flag('m2.bruno')) return 'hint.m2.ice';
  if (!g.flag('m2.thermo')) return 'hint.m2.thermo';
  if (!g.flag('m2.thawed')) return 'hint.m2.rub';
  if (!g.flag('m2.remains')) return 'hint.m2.take';
  if (!g.flag('m2.done')) return 'hint.m2.apron';
  if (!g.flag('m2.locked')) return 'hint.m2.lock';
  return 'hint.m2.crypt';
}
