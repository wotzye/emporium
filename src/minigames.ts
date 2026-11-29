/**
 * The mini-games of the Dream Suitcase: packing for the mountains, the crowded carriage (sliding
 * luggage), the ballroom wardrobe, Lisa's pile of books. Plain DOM in the game's modal, styled
 * like paper, leather and brass (see style.css, .mg-*).
 */
import type { UI } from './ui';
import { t } from './i18n';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
};
const svg = (body: string, cls = '') => `<svg viewBox="0 0 40 40" class="${cls}">${body}</svg>`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- line icons
export const ICON: Record<string, string> = {
  // packing
  sweater: '<path d="M14 7 L8 10 L4 20 L9 22 L11 16 L11 34 L29 34 L29 16 L31 22 L36 20 L32 10 L26 7 Q20 11 14 7 Z"/><path d="M11 29 H29 M15 7 Q20 12 25 7"/>',
  boots: '<path d="M8 6 H17 V24 L28 27 Q33 28 33 32 V34 H8 Z"/><path d="M8 30 H33 M11 10 H15 M11 14 H15 M11 18 H15"/>',
  mittens: '<path d="M10 34 V18 Q10 8 17 8 Q22 8 22 15 V34 Z"/><path d="M10 20 Q5 18 6 13 Q8 10 10 13"/><path d="M10 29 H22"/><path d="M24 34 V20 Q24 12 30 12 Q35 12 35 18 V34 Z" opacity=".55"/>',
  scarf: '<path d="M8 10 Q20 4 32 10 L30 15 Q20 10 10 15 Z"/><path d="M24 13 L28 34 L22 34 L19 14"/><path d="M22 30 L28 30 M22 34 V37 M25 34 V37 M28 34 V37"/>',
  beanie: '<path d="M7 28 Q7 12 20 12 Q33 12 33 28 Z"/><rect x="6" y="27" width="28" height="6" rx="2"/><circle cx="20" cy="9" r="3"/><path d="M14 16 V27 M20 14 V27 M26 16 V27"/>',
  skis: '<path d="M10 4 Q8 6 9 8 L15 36 M15 4 Q13 6 14 8 L20 36"/><path d="M28 6 V34 M34 6 V34 M26 30 H30 M32 30 H36"/>',
  swimsuit: '<path d="M12 6 L15 16 Q20 19 25 16 L28 6"/><path d="M15 16 L11 30 Q20 36 29 30 L25 16"/><path d="M11 30 Q16 26 20 34 Q24 26 29 30"/>',
  flippers: '<path d="M8 6 Q12 4 14 8 L16 22 L20 36 Q12 37 6 34 L10 22 Z"/><path d="M24 6 Q28 4 30 8 L32 22 L36 36 Q28 37 22 34 L26 22 Z"/><path d="M10 12 H14 M26 12 H30"/>',
  umbrella: '<path d="M4 20 Q20 2 36 20 Q32 17 28 20 Q24 17 20 20 Q16 17 12 20 Q8 17 4 20 Z"/><path d="M20 20 V36 Q20 38 17 37"/><path d="M20 4 V6"/>',
  mask: '<path d="M6 14 Q20 8 34 14 V24 Q27 27 22 22 Q20 21 18 22 Q13 27 6 24 Z"/><path d="M4 18 H6 M34 18 H36"/><path d="M30 10 V4 Q30 2 32 2 H34"/>',
  bucket: '<path d="M10 14 H30 L27 34 H13 Z"/><path d="M10 14 Q20 2 30 14"/><path d="M29 10 L35 4 L37 6 L31 12"/>',
  ring: '<circle cx="20" cy="20" r="14"/><circle cx="20" cy="20" r="7"/><path d="M20 6 V13 M20 27 V34 M6 20 H13 M27 20 H34"/>',
  // ballroom wardrobe
  tux: '<path d="M12 6 L20 12 L28 6 L34 12 L32 36 H8 L6 12 Z" fill="currentColor" fill-opacity=".85"/><path d="M14 6 L20 22 L26 6" fill="#e9e4d6"/><path d="M17 10 L20 13 L23 10 L23 14 L20 12 L17 14 Z" fill="#111"/><path d="M14 6 L18 26 M26 6 L22 26" stroke="#e9e4d6" stroke-opacity=".6"/>',
  tails: '<path d="M12 6 L20 12 L28 6 L33 12 L32 22 L30 38 L24 26 L20 22 L16 26 L10 38 L8 22 L7 12 Z" fill="currentColor" fill-opacity=".85"/><path d="M15 6 L20 18 L25 6" fill="#e9e4d6"/><path d="M17 9 L20 12 L23 9 L23 13 L20 11 L17 13 Z" fill="#fff" stroke="#111"/>',
  check: '<path d="M12 6 L20 12 L28 6 L34 12 L32 36 H8 L6 12 Z"/><path d="M14 6 L20 20 L26 6"/><path d="M8 18 H32 M8 26 H32 M14 12 V36 M26 12 V36" stroke-opacity=".5"/>',
  anorak: '<path d="M14 6 Q20 2 26 6 L34 12 L33 34 H7 L6 12 Z"/><path d="M20 8 V34 M14 6 Q20 12 26 6 M8 22 H16 M24 22 H32"/>',
  bowblack: '<path d="M8 12 L18 18 L8 26 Z M32 12 L22 18 L32 26 Z" fill="currentColor"/><rect x="17" y="16" width="6" height="6" rx="1" fill="currentColor"/>',
  bowwhite: '<path d="M8 12 L18 18 L8 26 Z M32 12 L22 18 L32 26 Z"/><rect x="17" y="16" width="6" height="6" rx="1"/>',
  tie: '<path d="M16 4 H24 L22 10 L27 30 L20 37 L13 30 L18 10 Z"/><path d="M15 16 L25 13 M14 23 L26 19 M15 30 L25 26"/>',
  woolscarf: '<path d="M8 10 Q20 4 32 10 L30 15 Q20 10 10 15 Z"/><path d="M14 13 L12 34 L18 34 L19 14"/>',
  patent: '<path d="M4 26 Q4 20 10 20 L20 18 Q26 14 32 18 Q37 21 36 28 H4 Z" fill="currentColor"/><path d="M4 30 H36" /><path d="M24 19 Q28 18 31 20" stroke="#fff" stroke-opacity=".7"/>',
  bootsW: '<path d="M8 6 H17 V24 L28 27 Q33 28 33 32 V34 H8 Z"/><path d="M8 30 H33"/>',
  sandal: '<path d="M6 30 Q6 24 12 24 H30 Q36 24 36 30 Z"/><path d="M12 24 L18 14 L24 24 M18 14 L28 24"/>',
  slipper: '<path d="M4 28 Q4 22 12 22 H28 Q36 22 36 28 Q36 32 28 32 H12 Q4 32 4 28 Z"/><path d="M8 22 Q14 14 22 22"/>',
  tuxwhite: '<path d="M12 6 L20 12 L28 6 L34 12 L32 36 H8 L6 12 Z"/><path d="M14 6 L20 22 L26 6"/><path d="M17 10 L20 13 L23 10 L23 14 L20 12 L17 14 Z" fill="currentColor"/>',
  cardigan: '<path d="M14 6 L8 10 L5 22 L10 23 L11 17 V35 H29 V17 L30 23 L35 22 L32 10 L26 6 L20 20 Z"/><path d="M20 20 V35"/><circle cx="22" cy="24" r="1"/><circle cx="22" cy="29" r="1"/>',
  shirtwhite: '<path d="M13 6 L7 10 L5 20 L10 21 L11 16 V35 H29 V16 L30 21 L35 20 L33 10 L27 6 L20 12 Z"/><path d="M13 6 L17 12 L20 12 L23 12 L27 6 M20 12 V35"/><circle cx="20" cy="18" r=".8"/><circle cx="20" cy="24" r=".8"/><circle cx="20" cy="30" r=".8"/>',
  shirtflower: '<path d="M13 6 L7 10 L5 20 L10 21 L11 16 V35 H29 V16 L30 21 L35 20 L33 10 L27 6 L20 12 Z"/><circle cx="15" cy="20" r="2.5"/><circle cx="25" cy="17" r="2"/><circle cx="23" cy="28" r="2.5"/><circle cx="15" cy="30" r="1.6"/>',
  shirtcheck: '<path d="M13 6 L7 10 L5 20 L10 21 L11 16 V35 H29 V16 L30 21 L35 20 L33 10 L27 6 L20 12 Z"/><path d="M11 20 H29 M11 27 H29 M16 12 V35 M24 12 V35" stroke-opacity=".55"/>',
  tshirt: '<path d="M14 6 L5 11 L8 18 L12 16 V35 H28 V16 L32 18 L35 11 L26 6 Q20 11 14 6 Z"/>',
  foulard: '<path d="M14 8 Q20 13 26 8"/><path d="M17 11 Q14 20 18 26 Q20 28 22 26 Q26 20 23 11"/><circle cx="20" cy="17" r="1.5"/>',
  brogue: '<path d="M4 26 Q4 20 10 20 L20 18 Q26 14 32 18 Q37 21 36 28 H4 Z"/><path d="M4 30 H36"/><path d="M22 19 L26 22 L30 19" /><circle cx="12" cy="24" r=".8"/><circle cx="16" cy="23" r=".8"/>',
};

// ---------------------------------------------------------------- 1. packing
export interface PackItem { id: string; keep: boolean }
/** Take out what you won't need where you're going. Taking out what you need: it goes back in. */
export function packSuitcase(ui: UI, title: string, text: string, items: PackItem[], sfx: { out?: () => void; no?: () => void; close?: () => void } = {}): Promise<boolean> {
  return new Promise((res) => {
    const b = el('div', 'mg mg-pack');
    const p = el('div', 'paper');
    p.textContent = text;
    const bag = el('div', 'mg-bag');
    const lid = el('div', 'mg-lid');
    const inside = el('div', 'mg-lining');
    bag.append(lid, inside);
    const msg = el('div', 'mg-msg');
    b.append(p, bag, msg);
    let done = false;
    const left = () => items.filter((i) => !i.keep && !i.id.startsWith('~')).length;
    items.forEach((it) => {
      const c = el('button', 'mg-card', svg(ICON[it.id] ?? '') + `<span>${t('pack.' + it.id)}</span>`);
      c.style.setProperty('--r', `${(Math.random() - 0.5) * 10}deg`);
      c.onclick = async () => {
        if (done) return;
        if (it.keep) {
          sfx.no?.();
          c.classList.remove('nope');
          void c.offsetWidth;
          c.classList.add('nope');
          msg.textContent = t('pack.need.' + it.id);
          return;
        }
        sfx.out?.();
        it.id = '~' + it.id;
        c.classList.add('out');
        msg.textContent = '';
        await sleep(450);
        c.remove();
        if (left() === 0) {
          done = true;
          msg.textContent = t('pack.done');
          lid.classList.add('shut');
          sfx.close?.();
          await sleep(1100);
          close();
          res(true);
        }
      };
      inside.append(c);
    });
    const close = ui.popup(title, b, () => {
      if (!done) {
        done = true;
        res(false);
      }
    });
  });
}

// ---------------------------------------------------------------- 2. the crowded carriage
export interface Piece { id: string; x: number; y: number; len: number; horiz: boolean; me?: boolean; tone?: number }
/** Slide the luggage up and down the aisle until Diego can get through to the end (right side, row `exitRow`). */
export function aisle(ui: UI, title: string, text: string, pieces: Piece[], exitRow: number, sfx: { slide?: () => void; done?: () => void } = {}): Promise<boolean> {
  return new Promise((res) => {
    const N = 6;
    const b = el('div', 'mg mg-aisle');
    const p = el('div', 'paper');
    p.textContent = text;
    const board = el('div', 'mg-board');
    const exit = el('div', 'mg-exit');
    exit.style.top = `calc(${exitRow} * var(--c))`;
    board.append(exit);
    const moves = el('div', 'mg-msg');
    b.append(p, board, moves);
    let n = 0;
    let done = false;
    const occ = (skip: Piece) => {
      const g: boolean[][] = Array.from({ length: N }, () => new Array(N).fill(false));
      for (const q of pieces) {
        if (q === skip) continue;
        for (let k = 0; k < q.len; k++) g[q.horiz ? q.y : q.y + k][q.horiz ? q.x + k : q.x] = true;
      }
      return g;
    };
    const place = (q: Piece, e: HTMLElement, off = 0) => {
      const x = q.x + (q.horiz ? off : 0), y = q.y + (q.horiz ? 0 : off);
      e.style.left = `calc(${x} * var(--c))`;
      e.style.top = `calc(${y} * var(--c))`;
    };
    pieces.forEach((q) => {
      const e = el('div', 'mg-piece' + (q.me ? ' me' : '') + (q.len === 3 ? ' trunk' : ''));
      e.style.width = `calc(${q.horiz ? q.len : 1} * var(--c) - 6px)`;
      e.style.height = `calc(${q.horiz ? 1 : q.len} * var(--c) - 6px)`;
      if (!q.me) e.style.setProperty('--tone', String(q.tone ?? Math.random()));
      e.dataset.dir = q.horiz ? 'h' : 'v';
      e.innerHTML = q.me ? '<i class="head"></i><i class="body"></i>' : '<i class="handle"></i><i class="strap"></i><i class="strap b"></i>';
      place(q, e);
      board.append(e);
      let start = 0, off = 0, lo = 0, hi = 0;
      e.onpointerdown = (ev) => {
        if (done) return;
        ev.preventDefault();
        e.setPointerCapture(ev.pointerId);
        const r = board.getBoundingClientRect();
        const c = r.width / N;
        start = q.horiz ? ev.clientX / c : ev.clientY / c;
        // how far it can slide each way
        const g = occ(q);
        lo = 0;
        while (true) {
          const nx = q.horiz ? q.x + lo - 1 : q.x, ny = q.horiz ? q.y : q.y + lo - 1;
          if (nx < 0 || ny < 0 || g[ny][nx]) break;
          lo--;
        }
        hi = 0;
        while (true) {
          const nx = q.horiz ? q.x + q.len + hi : q.x, ny = q.horiz ? q.y : q.y + q.len + hi;
          if (nx >= N || ny >= N || g[ny][nx]) break;
          hi++;
        }
        // Diego can walk out through the end of the aisle
        if (q.me && q.horiz) hi += 0;
        e.classList.add('drag');
        off = 0;
      };
      e.onpointermove = (ev) => {
        if (!e.classList.contains('drag')) return;
        const r = board.getBoundingClientRect();
        const c = r.width / N;
        const cur = q.horiz ? ev.clientX / c : ev.clientY / c;
        off = Math.max(lo, Math.min(hi, cur - start));
        place(q, e, off);
      };
      e.onpointerup = async () => {
        if (!e.classList.contains('drag')) return;
        e.classList.remove('drag');
        const d = Math.round(off);
        if (d !== 0) {
          if (q.horiz) q.x += d;
          else q.y += d;
          n++;
          moves.textContent = t('aisle.moves', { n });
          sfx.slide?.();
        }
        place(q, e);
        if (q.me && q.x + q.len === N) {
          done = true;
          e.classList.add('gone');
          sfx.done?.();
          await sleep(700);
          close();
          res(true);
        }
      };
    });
    const close = ui.popup(title, b, () => {
      if (!done) {
        done = true;
        res(false);
      }
    });
  });
}

// ---------------------------------------------------------------- 3. the wardrobe
export interface DressRow { key: string; options: string[]; right: string }
/** One jacket, one collar, one pair of shoes: put on what the invitation asks for. */
/** With `out`, anything can be worn: the choice is written into `out` and judged later, by the room. */
export function dressUp(ui: UI, title: string, text: string, rows: DressRow[], sfx: { pick?: () => void; wrong?: () => void; ok?: () => void } = {}, out?: Record<string, string>): Promise<boolean> {
  return new Promise((res) => {
    const b = el('div', 'mg mg-dress');
    const p = el('div', 'paper');
    p.textContent = text;
    b.append(p);
    const chosen: Record<string, string | null> = {};
    rows.forEach((r) => {
      chosen[r.key] = null;
      const lab = el('div', 'mg-rowlab', t('dress.' + r.key));
      const row = el('div', 'mg-rail');
      r.options.forEach((o) => {
        const c = el('button', 'mg-card hanger', svg(ICON[o] ?? '') + `<span>${t('dress.' + o)}</span>`);
        c.onclick = () => {
          row.querySelectorAll('.mg-card').forEach((x) => x.classList.remove('on'));
          c.classList.add('on');
          chosen[r.key] = o;
          sfx.pick?.();
        };
        row.append(c);
      });
      b.append(lab, row);
    });
    const msg = el('div', 'mg-msg');
    const act = el('div', 'actions');
    const go = el('button', '', t('dress.wear'));
    act.append(go);
    b.append(msg, act);
    let done = false;
    go.onclick = async () => {
      const miss = rows.find((r) => !chosen[r.key]);
      if (miss) {
        msg.textContent = t('dress.missing.' + miss.key);
        return;
      }
      if (out) {
        for (const r of rows) out[r.key] = chosen[r.key]!;
        done = true;
        sfx.ok?.();
        msg.textContent = t('dress.on');
        await sleep(700);
        close();
        res(true);
        return;
      }
      const wrong = rows.find((r) => chosen[r.key] !== r.right);
      if (wrong) {
        sfx.wrong?.();
        msg.textContent = t('dress.no.' + chosen[wrong.key]);
        return;
      }
      done = true;
      sfx.ok?.();
      msg.textContent = t('dress.ok');
      await sleep(900);
      close();
      res(true);
    };
    const close = ui.popup(title, b, () => {
      if (!done) {
        done = true;
        res(false);
      }
    });
  });
}

// ---------------------------------------------------------------- 4. Lisa's books
/**
 * A pile of books on the left; the one she wants is at the bottom. Move the books one at a time
 * between three piles, never a bigger one on a smaller one, until it's free: then take it.
 * `titles` from the top (smallest) to the bottom (the one she wants).
 */
export function bookPile(ui: UI, title: string, text: string, titles: string[], sfx: { lift?: () => void; drop?: () => void; no?: () => void; done?: () => void } = {}): Promise<boolean> {
  return new Promise((res) => {
    const b = el('div', 'mg mg-books');
    const p = el('div', 'paper');
    p.textContent = text;
    const table = el('div', 'mg-table');
    const msg = el('div', 'mg-msg');
    b.append(p, table, msg);
    const n = titles.length;
    // piles hold indices, bottom first; index = size (bigger index, bigger book)
    const piles: number[][] = [Array.from({ length: n }, (_, i) => n - 1 - i), [], []];
    let held: number | null = null, from = -1, done = false, moves = 0;
    const cols = [0, 1, 2].map((i) => {
      const c = el('div', 'mg-pile');
      c.onclick = () => tap(i);
      table.append(c);
      return c;
    });
    const draw = () => {
      cols.forEach((c, i) => {
        c.innerHTML = '';
        piles[i].forEach((k, j) => {
          const bk = el('div', 'mg-book' + (k === n - 1 ? ' target' : '') + (held !== null && i === from && j === piles[i].length - 1 ? ' up' : ''));
          bk.style.width = `${60 + (k / (n - 1)) * 38}%`;
          bk.style.setProperty('--h', String((k * 47) % 360));
          bk.textContent = titles[k];
          c.append(bk);
        });
      });
    };
    const tap = async (i: number) => {
      if (done) return;
      if (held === null) {
        if (!piles[i].length) return;
        // the bottom book alone on its pile, uncovered: take it
        if (piles[i].length === 1 && piles[i][0] === n - 1) {
          done = true;
          sfx.done?.();
          msg.textContent = t('books.got');
          await sleep(900);
          close();
          res(true);
          return;
        }
        held = piles[i][piles[i].length - 1];
        from = i;
        sfx.lift?.();
      } else {
        if (i === from) {
          held = null;
          from = -1;
        } else {
          const top = piles[i][piles[i].length - 1];
          if (top !== undefined && top < held) {
            sfx.no?.();
            msg.textContent = t('books.noBig');
            return;
          }
          piles[from].pop();
          piles[i].push(held);
          held = null;
          from = -1;
          moves++;
          sfx.drop?.();
          msg.textContent = piles.some((q) => q.length === 1 && q[0] === n - 1) ? t('books.free') : t('books.moves', { n: moves });
        }
      }
      draw();
    };
    draw();
    const close = ui.popup(title, b, () => {
      if (!done) {
        done = true;
        res(false);
      }
    });
  });
}

// ---------------------------------------------------------------- 5. holding your breath
/**
 * Hidden, while Bruno searches the cold room: hold the button to hold your breath when he is
 * close (the eye opens), let go to breathe when he moves away. Breath runs out; if you gasp or
 * breathe while he is near, he hears you. `danger()` (0..1) and `over()` come from the scene.
 * Not a modal: the room stays visible behind it.
 */
export function holdBreath(o: { danger: () => number; over: () => boolean; lungs?: number; labels: { hold: string; near: string; far: string; out: string } }): Promise<boolean> {
  return new Promise((res) => {
    const box = el('div', 'mg-breath');
    const eye = el('div', 'mg-eye');
    const status = el('div', 'mg-bstatus');
    const bar = el('div', 'mg-bbar');
    const fill = el('i');
    bar.append(fill);
    const btn = el('button', 'mg-bbtn', o.labels.hold);
    box.append(eye, status, bar, btn);
    document.body.append(box);
    let holding = false, breath = 1, done = false, gaspT = 0, exposed = 0;
    const lungs = o.lungs ?? 3.6;
    const down = (e: Event) => { e.preventDefault(); if (gaspT <= 0) holding = true; };
    const up = () => (holding = false);
    btn.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    const kd = (e: KeyboardEvent) => { if (e.code === 'Space') down(e); };
    const ku = (e: KeyboardEvent) => { if (e.code === 'Space') up(); };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    let last = performance.now();
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      box.classList.add(ok ? 'ok' : 'caught');
      setTimeout(() => box.remove(), 500);
      res(ok);
    };
    const tick = () => {
      if (done) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const d = o.danger();
      if (gaspT > 0) gaspT -= dt;
      if (holding) {
        breath -= dt / lungs;
        if (breath <= 0) {
          // can't hold it any more: a gasp
          breath = 0;
          holding = false;
          gaspT = 0.8;
          status.textContent = o.labels.out;
        }
      } else breath = Math.min(1, breath + dt * 0.45);
      // breathing while he's close: a moment's grace, then he hears it
      exposed = !holding && d > 0.6 ? exposed + dt : 0;
      if (exposed > 0.45) return finish(false);
      fill.style.width = `${breath * 100}%`;
      box.classList.toggle('hold', holding);
      eye.style.setProperty('--open', String(Math.min(1, d * 1.2)));
      if (gaspT <= 0) status.textContent = d > 0.45 ? o.labels.near : o.labels.far;
      box.classList.toggle('near', d > 0.45);
      if (o.over()) return finish(true);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
