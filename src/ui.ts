import { ICONS, ITEMS } from './items';
import { t } from './i18n';
import { listen, SensorKind, motionNeedsTap, askMotion } from './sensors';

export interface Line {
  who?: 'diego' | 'mercante' | 'lisa' | 'bruno' | 'narr' | 'ada' | 'ettore' | 'clara' | 'giulio' | 'nello' | 'paolo' | 'ottavio' | 'supremo' | 'vicini' | 'voci';
  key: string;
  vars?: Record<string, string | number>;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
};

export class UI {
  root: HTMLElement;
  hud = el('div');
  place = el('div', 'place');
  btnDiary = el('button');
  btnNotebook = el('button');
  btnLisa = el('button');
  btnSettings = el('button');
  btnTorch = el('button');
  back = el('button');
  inv = el('div');
  invLabel = el('div', 'label');
  dialog = el('div');
  toastEl = el('div');
  modal = el('div');
  fade = el('div', 'off');
  scare = el('div');
  qte = el('button');
  title = el('div');
  card = el('div');
  rotate = el('div');
  held = el('button');
  onHeldTap: () => void = () => {};

  onBack: () => void = () => {};
  onItemTap: (id: string) => void = () => {};
  onDiary: () => void = () => {};
  onNotebook: () => void = () => {};
  onLisa: () => void = () => {};
  onSettings: () => void = () => {};
  onTorch: () => void = () => {};

  private toastTimer = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.hud.id = 'hud';
    const top = el('div', 'top');
    const btns = el('div', 'btns');
    this.btnDiary.innerHTML = ICONS.diary + '<span class="newdot"></span>';
    this.btnNotebook.innerHTML = ICONS.notebook;
    this.btnLisa.innerHTML = ICONS.lisa + '<span class="badge"></span>';
    this.btnSettings.innerHTML = ICONS.settings;
    this.btnTorch.innerHTML = ICONS.torch;
    this.btnTorch.style.display = 'none';
    btns.append(this.btnTorch, this.btnDiary, this.btnNotebook, this.btnLisa, this.btnSettings);
    top.append(this.place, btns);
    this.back.id = 'back';
    this.inv.id = 'inv';
    this.held.id = 'held';
    this.held.hidden = true;
    this.held.onclick = () => this.onHeldTap();
    this.hud.append(top, this.back, this.inv, this.invLabel, this.held);
    this.dialog.id = 'dialog';
    this.toastEl.id = 'toast';
    this.modal.id = 'modal';
    this.fade.id = 'fade';
    this.fade.classList.remove('off');
    this.scare.id = 'scare';
    this.qte.id = 'qte';
    this.title.id = 'title';
    this.card.id = 'card';
    this.rotate.id = 'rotate';
    root.append(this.hud, this.dialog, this.toastEl, this.modal, this.fade, this.scare, this.qte, this.title, this.card, this.rotate);

    this.btnDiary.onclick = () => this.onDiary();
    this.btnNotebook.onclick = () => this.onNotebook();
    this.btnLisa.onclick = () => this.onLisa();
    this.btnSettings.onclick = () => this.onSettings();
    this.btnTorch.onclick = () => this.onTorch();
    this.back.onclick = () => this.onBack();
    this.refreshStatic();
  }

  refreshStatic() {
    this.rotate.innerHTML = `<div><div class="ph"></div><div>${t('ui.rotate')}</div></div>`;
    this.btnDiary.title = t('ui.diary');
    this.btnNotebook.title = t('ui.notebook');
    this.btnLisa.title = t('ui.lisa');
    this.btnSettings.title = t('ui.settings');
    this.btnTorch.title = t('ui.torch');
  }

  showHud(on: boolean) {
    this.hud.style.display = on ? '' : 'none';
  }

  setPlace(name: string) {
    this.place.textContent = name;
  }

  setBack(label: string | null) {
    if (label === null) this.back.hidden = true;
    else {
      this.back.hidden = false;
      this.back.textContent = label;
    }
  }

  setHeld(label: string | null) {
    this.held.hidden = !label;
    this.held.innerHTML = label ? `✋ ${label}<small>${t('ui.putDown')}</small>` : '';
  }

  setTorch(available: boolean, on: boolean, uv = false) {
    this.btnTorch.classList.toggle('uv', uv);
    this.btnTorch.style.display = available ? '' : 'none';
    this.btnTorch.classList.toggle('on', on);
  }

  setLisaBadge(n: number | null) {
    const b = this.btnLisa.querySelector('.badge') as HTMLElement;
    b.textContent = n === null ? '∞' : String(n);
    this.btnLisa.style.opacity = n === 0 ? '0.4' : '1';
  }

  /** a dot on the diary while there's a page you haven't read yet */
  setUnread(btn: 'diary' | 'notebook', on: boolean) {
    (btn === 'diary' ? this.btnDiary : this.btnNotebook).classList.toggle('unread', on);
  }

  flash(btn: 'diary' | 'notebook') {
    const b = btn === 'diary' ? this.btnDiary : this.btnNotebook;
    b.classList.remove('flash');
    void b.offsetWidth;
    b.classList.add('flash');
  }

  /** the inventory can be folded away (it sits in front of things at the bottom of the screen) */
  private invOpen = true;
  private lastInv: [string[], string | null] = [[], null];
  renderInventory(items: string[], selected: string | null, fresh?: string) {
    this.lastInv = [items, selected];
    // something new always unfolds it, so you see what you got
    if (fresh) this.invOpen = true;
    this.inv.innerHTML = '';
    this.inv.classList.toggle('closed', !this.invOpen);
    const tog = el('div', 'tog');
    tog.innerHTML = this.invOpen
      ? '<svg viewBox="0 0 24 24"><path d="M6 9 l6 6 l6 -6"/></svg>'
      : `<svg viewBox="0 0 24 24"><path d="M9 3 a3 1.6 0 0 0 6 0"/><path d="M9 3 V7 h6 V3"/><path d="M9 7 L4 9.5 M15 7 L20 9.5"/><path d="M9 7 L6 21 h12 L15 7"/><path d="M9 13.5 h6 v3.5 h-6z"/></svg>${items.length ? `<b>${items.length}</b>` : ''}`;
    tog.onclick = (e) => {
      e.stopPropagation();
      this.invOpen = !this.invOpen;
      this.renderInventory(...this.lastInv);
    };
    if (!this.invOpen) {
      this.inv.append(tog);
      this.invLabel.textContent = selected ? t(`item.${selected}`) + ' — ' + t('ui.useHint') : '';
      return;
    }
    const slots = Math.max(3, items.length);
    for (let i = 0; i < slots; i++) {
      const id = items[i];
      const s = el('div', 'slot');
      if (id) {
        const def = ITEMS[id];
        s.innerHTML = def.svg;
        if (def.cursed) s.classList.add('cursed');
        if (id === selected) s.classList.add('sel');
        if (id === fresh) s.classList.add('new');
        s.onclick = (e) => {
          e.stopPropagation();
          this.onItemTap(id);
        };
      }
      this.inv.append(s);
    }
    this.inv.append(tog);
    this.invLabel.textContent = selected ? t(`item.${selected}`) + ' — ' + t('ui.useHint') : '';
  }

  toast(text: string, ms = 2600) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('on'), ms);
  }

  /** Typewriter dialog. Resolves after the last line is dismissed. */
  /** a heart that throbs on screen once (with each heartbeat you are listening to) */
  pulseHeart(strong = true) {
    let h = document.getElementById('heartpulse');
    if (!h) {
      h = document.createElement('div');
      h.id = 'heartpulse';
      h.textContent = '\u2665';
      document.getElementById('app')?.append(h) ?? document.body.append(h);
    }
    h.classList.remove('beat', 'soft');
    void h.offsetWidth;
    h.classList.add('beat');
    if (!strong) h.classList.add('soft');
  }

  /** dialogues never overlap: a second one waits for the first (an overwritten one would never end) */
  private sayChain: Promise<void> = Promise.resolve();
  say(lines: Line[]): Promise<void> {
    const run = this.sayChain.then(() => this.sayNow(lines));
    this.sayChain = run.catch(() => undefined);
    return run;
  }
  private sayNow(lines: Line[]): Promise<void> {
    return new Promise((resolve) => {
      let i = 0;
      let typing = 0;
      let full = '';
      const d = this.dialog;
      d.innerHTML = '<div class="box"><div class="who"></div><div class="txt"></div><div class="more">▼</div></div>';
      const who = d.querySelector('.who') as HTMLElement;
      const txt = d.querySelector('.txt') as HTMLElement;
      d.classList.add('on');
      const show = () => {
        const L = lines[i];
        full = t(L.key, L.vars);
        const w = L.who ?? 'narr';
        who.className = 'who ' + w;
        who.textContent = w === 'narr' ? '' : t(`who.${w}`);
        txt.className = 'txt ' + w;
        txt.textContent = '';
        const t0 = performance.now();
        clearInterval(typing);
        // by the clock, not by the tick: a busy phone skips ticks, the text must not crawl
        typing = window.setInterval(() => {
          const n = Math.ceil((performance.now() - t0) / 11);
          txt.textContent = full.slice(0, n);
          if (n >= full.length) clearInterval(typing);
        }, 22);
      };
      const next = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        if (txt.textContent!.length < full.length) {
          clearInterval(typing);
          txt.textContent = full;
          return;
        }
        i++;
        if (i >= lines.length) {
          d.classList.remove('on');
          d.onpointerup = null;
          resolve();
        } else show();
      };
      d.onpointerup = next;
      show();
    });
  }

  // ---------------- modals ----------------
  /** a modal panel for the mini-games (returns the function that closes it) */
  popup(title: string, body: HTMLElement, onClose?: () => void) {
    return this.openModal(title, body, onClose);
  }

  private openModal(title: string, body: HTMLElement, onClose?: () => void) {
    this.modal.innerHTML = '';
    const p = el('div', 'panel');
    const h = el('h2');
    h.textContent = title;
    const x = el('button', 'close', '×');
    p.append(h, x, body);
    this.modal.append(p);
    this.modal.classList.add('on');
    const close = () => {
      this.modal.classList.remove('on');
      this.modal.innerHTML = '';
      onClose?.();
    };
    x.onclick = close;
    this.modal.onpointerup = (e) => {
      if (e.target === this.modal) close();
    };
    return close;
  }

  closeModal() {
    this.modal.classList.remove('on');
    this.modal.innerHTML = '';
  }

  /**
   * A document. Parts written in invisible ink are marked ⟦like this⟧: with the UV torch they glow
   * violet, without it the paper there looks blank (a faint smudge where the ink is).
   */
  doc(title: string, text: string, hand = false, uv = false): Promise<void> {
    return new Promise((res) => {
      const b = el('div', 'paper' + (hand ? ' hand' : ''));
      const parts = text.split(/⟦([\s\S]*?)⟧/);
      parts.forEach((p, i) => {
        if (i % 2 === 0) return p && b.append(document.createTextNode(p));
        const sp = el('span', uv ? 'uvink' : 'uvblank');
        sp.textContent = uv ? p : p.replace(/[^\n]/g, '\u2007');
        b.append(sp);
      });
      this.openModal(title, b, res);
    });
  }

  picture(title: string, src: string, caption?: string): Promise<void> {
    return new Promise((res) => {
      const b = el('div');
      const img = el('img', 'pic') as HTMLImageElement;
      img.src = src;
      b.append(img);
      if (caption) {
        const c = el('div', 'paper hand');
        c.style.marginTop = '12px';
        c.textContent = caption;
        b.append(c);
      }
      this.openModal(title, b, res);
    });
  }

  list(title: string, entries: { text: string; onClick?: () => void }[], empty: string) {
    const b = el('div');
    if (!entries.length) {
      const e = el('div', 'empty');
      e.textContent = empty;
      b.append(e);
    } else {
      const ul = el('ul', 'entries');
      for (const en of entries) {
        const li = el('li', en.onClick ? 'page' : '');
        li.textContent = en.text;
        if (en.onClick) li.onclick = en.onClick;
        ul.append(li);
      }
      b.append(ul);
    }
    this.openModal(title, b);
  }

  /**
   * A physical action: blow into the mic, shout, or shake the phone.
   * Shows what to do and a progress ring; there is always a "hold here" button as an alternative.
   * Resolves true when done, false if closed.
   */
  sensor(kind: SensorKind, title: string, text: string, useSensors: boolean): Promise<boolean> {
    return new Promise((res) => {
      const b = el('div', 'sensor');
      const icon = el('div', 'sicon ' + kind);
      icon.textContent = kind === 'shake' ? '📳' : kind === 'shout' ? '📢' : kind === 'flip' ? '🔄' : kind === 'facedown' ? '🌑' : kind === 'jump' ? '⤒' : kind === 'silence' ? '🤫' : '💨';
      const p = el('div', 'paper');
      p.textContent = text;
      const bar = el('div', 'sbar');
      const fill = el('div', 'sfill');
      bar.append(fill);
      const hold = el('button', 'shold');
      hold.textContent = t('ui.sensorHold');
      b.append(icon, p, bar, hold);
      const cancel = { cancelled: false };
      let done = false;
      let k = 0;
      const set = (v: number) => {
        k = kind === 'silence' ? v : Math.max(k, v);
        fill.style.width = `${Math.round(k * 100)}%`;
        icon.style.transform = kind === 'shake' ? `rotate(${Math.sin(performance.now() / 40) * 18 * v}deg)` : `scale(${1 + v * 0.4})`;
      };
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        cancel.cancelled = true;
        if (ok) {
          close();
          res(true);
        }
      };
      const close = this.openModal(title, b, () => {
        cancel.cancelled = true;
        if (!done) {
          done = true;
          res(false);
        }
      });
      // the touch alternative: hold the button for a moment and a half
      let holdT = 0;
      let holding = false;
      let last = performance.now();
      const loop = () => {
        if (done) return;
        const now = performance.now();
        const dt = Math.min(0.3, (now - last) / 1000);
        last = now;
        if (holding) {
          holdT += dt / 1.5;
          set(holdT);
          if (holdT >= 1) return finish(true);
        }
        requestAnimationFrame(loop);
      };
      hold.onpointerdown = (e) => {
        e.preventDefault();
        holding = true;
      };
      hold.onpointerup = hold.onpointerleave = () => (holding = false);
      loop();
      const start = () => listen(kind, set, cancel).then((ok) => ok && finish(true));
      if (useSensors && (kind === 'shake' || kind === 'flip' || kind === 'facedown' || kind === 'jump') && motionNeedsTap()) {
        // iPhone: the motion sensors need a yes, given from a tap
        const en = el('button', 'senable');
        en.textContent = t('ui.sensorEnable');
        en.onclick = async () => {
          const ok = await askMotion();
          en.remove();
          if (ok) start();
        };
        b.insertBefore(en, hold);
      } else if (useSensors) start();
    });
  }

  /**
   * A torn photograph to put back together: n vertical strips, shuffled. Tap one, then another,
   * to swap them. Resolves true when the picture is whole, false if closed.
   */
  collage(title: string, text: string, src: HTMLCanvasElement, n: number, onSwap?: () => void): Promise<boolean> {
    return new Promise((res) => {
      const b = el('div', 'collage');
      const p = el('div', 'paper');
      p.textContent = text;
      const row = el('div', 'strips');
      b.append(p, row);
      // a shuffle that is never already solved
      let order = [...Array(n).keys()];
      do order.sort(() => Math.random() - 0.5);
      while (order.every((v, i) => v === i));
      let sel = -1;
      let done = false;
      const sw = src.width / n;
      const render = () => {
        row.replaceChildren(
          ...order.map((piece, slot) => {
            const c = document.createElement('canvas');
            c.width = Math.round(sw);
            c.height = src.height;
            const x = c.getContext('2d')!;
            x.drawImage(src, piece * sw, 0, sw, src.height, 0, 0, sw, src.height);
            c.className = 'strip' + (slot === sel ? ' sel' : '');
            c.style.transform = `rotate(${((piece * 37) % 7) - 3}deg)`;
            if (done) c.style.transform = 'none';
            c.onclick = () => {
              if (done) return;
              if (sel < 0) sel = slot;
              else if (sel === slot) sel = -1;
              else {
                [order[sel], order[slot]] = [order[slot], order[sel]];
                sel = -1;
                onSwap?.();
              }
              if (order.every((v, i) => v === i)) {
                done = true;
                render();
                setTimeout(() => {
                  close();
                  res(true);
                }, 1100);
                return;
              }
              render();
            };
            return c;
          }),
        );
      };
      render();
      const close = this.openModal(title, b, () => {
        if (!done) res(false);
      });
    });
  }

  /** The end titles: the logo, the name, then everyone who made it, rolling up. Tap to end early. */
  rollCredits(logo: string, title: string, text: string): Promise<void> {
    return new Promise((res) => {
      const d = el('div', 'credits');
      const roll = el('div', 'roll');
      const img = document.createElement('img');
      img.src = logo;
      const h = el('h1');
      h.textContent = title;
      const body = el('div', 'body');
      body.textContent = text;
      roll.append(img, h, body);
      d.append(roll);
      this.card.parentElement!.append(d);
      let done = false;
      const end = () => {
        if (done) return;
        done = true;
        d.classList.add('out');
        setTimeout(() => {
          d.remove();
          res();
        }, 900);
      };
      d.onclick = end;
      roll.addEventListener('animationend', end);
    });
  }

  /** A choice that matters: one button per option; resolves with the index picked (it can't be closed). */
  choice(title: string, text: string, options: string[]): Promise<number> {
    return new Promise((res) => {
      const b = el('div', 'choice');
      const p = el('div', 'paper');
      p.textContent = text;
      b.append(p);
      let close = () => {};
      // the tap that closed the last line of dialogue must not land on an option as well
      const shown = performance.now();
      options.forEach((o, i) => {
        const btn = el('button', 'opt');
        btn.textContent = o;
        btn.onclick = () => {
          if (performance.now() - shown < 900) return;
          close();
          res(i);
        };
        b.append(btn);
      });
      close = this.openModal(title, b);
      // no way out but to choose
      (this.modal.querySelector('.close') as HTMLElement | null)?.remove();
      this.modal.onpointerup = null;
    });
  }

  /** Numeric keypad. check() decides if the code is right; resolves true when solved, false when closed. */
  keypad(title: string, digits: number, check: (code: string) => boolean, onKey?: () => void): Promise<boolean> {
    return new Promise((res) => {
      let code = '';
      const b = el('div');
      const disp = el('div', 'display');
      const pad = el('div', 'keypad');
      const render = () => (disp.textContent = code.padEnd(digits, '·'));
      let solved = false;
      for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '↵']) {
        const btn = el('button');
        btn.textContent = k;
        btn.onclick = () => {
          onKey?.();
          if (k === 'C') code = '';
          else if (k === '↵') {
            if (check(code)) {
              solved = true;
              close();
              res(true);
              return;
            }
            disp.classList.remove('err');
            void disp.offsetWidth;
            disp.classList.add('err');
            code = '';
          } else if (code.length < digits) code += k;
          render();
        };
        pad.append(btn);
      }
      render();
      b.append(disp, pad);
      const close = this.openModal(title, b, () => {
        if (!solved) res(false);
      });
    });
  }

  /**
   * Telegraph key: press short for a dot, long for a dash. Resolves true when `target` (dots and
   * dashes) has been keyed in one go, false if closed. onKey(true/false) follows the key (for the tone).
   */
  telegraph(title: string, target: string, onKey?: (down: boolean) => void): Promise<boolean> {
    return new Promise((res) => {
      let seq = '';
      let solved = false;
      let downAt = 0;
      let idle: ReturnType<typeof setTimeout> | null = null;
      const b = el('div');
      const disp = el('div', 'display');
      disp.textContent = '·';
      const key = el('button', 'tkey', '');
      const row = el('div', 'trow');
      const dot = el('button', '', '·');
      const dash = el('button', '', '—');
      row.append(dot, dash);
      const render = () => (disp.textContent = seq ? seq.replace(/\./g, '·').replace(/-/g, '—') : '·');
      const push = (s: string) => {
        seq += s;
        render();
        if (idle) clearTimeout(idle);
        if (seq === target) {
          solved = true;
          setTimeout(() => {
            close();
            res(true);
          }, 500);
          return;
        }
        if (!target.startsWith(seq)) {
          disp.classList.remove('err');
          void disp.offsetWidth;
          disp.classList.add('err');
          setTimeout(() => { seq = ''; render(); }, 600);
          return;
        }
        // a long pause ends the sign: start again
        idle = setTimeout(() => { seq = ''; render(); }, 2200);
      };
      key.onpointerdown = (e) => {
        e.preventDefault();
        downAt = performance.now();
        key.classList.add('down');
        onKey?.(true);
      };
      const up = () => {
        if (!downAt) return;
        const d = performance.now() - downAt;
        downAt = 0;
        key.classList.remove('down');
        onKey?.(false);
        push(d < 260 ? '.' : '-');
      };
      key.onpointerup = up;
      key.onpointerleave = up;
      dot.onclick = () => { onKey?.(true); setTimeout(() => onKey?.(false), 90); push('.'); };
      dash.onclick = () => { onKey?.(true); setTimeout(() => onKey?.(false), 270); push('-'); };
      b.append(disp, key, row);
      const close = this.openModal(title, b, () => {
        if (idle) clearTimeout(idle);
        if (!solved) res(false);
      });
    });
  }

  /**
   * Knock on a door: tap the panel with the right rhythm. `gaps` is the rhythm as the pauses between
   * knocks, 'S' short and 'L' long (a pause longer than ~0.45 s). Resolves true when it matches.
   */
  knock(title: string, text: string, gaps: string, onKnock?: () => void): Promise<boolean> {
    return new Promise((res) => {
      const b = el('div');
      const p = el('div', 'paper');
      p.textContent = text;
      const door = el('button', 'kdoor', '');
      const dots = el('div', 'display');
      dots.textContent = '·';
      b.append(p, door, dots);
      let times: number[] = [];
      let solved = false;
      let idle: ReturnType<typeof setTimeout> | null = null;
      const render = () => {
        const g = times.slice(1).map((t, i) => (t - times[i] > 450 ? ' — ' : ' '));
        dots.textContent = times.length ? times.map((_, i) => (i ? g[i - 1] : '') + '●').join('') : '·';
      };
      const check = () => {
        const got = times.slice(1).map((t, i) => (t - times[i] > 450 ? 'L' : 'S')).join('');
        if (got === gaps) {
          solved = true;
          setTimeout(() => {
            close();
            res(true);
          }, 500);
          return;
        }
        dots.classList.remove('err');
        void dots.offsetWidth;
        dots.classList.add('err');
        times = [];
        setTimeout(render, 500);
      };
      door.onpointerdown = (e) => {
        e.preventDefault();
        if (solved) return;
        times.push(performance.now());
        onKnock?.();
        door.classList.remove('hit');
        void door.offsetWidth;
        door.classList.add('hit');
        render();
        if (idle) clearTimeout(idle);
        if (times.length === gaps.length + 1) idle = setTimeout(check, 300);
        else idle = setTimeout(() => {
          // stopped halfway: start over
          if (times.length) check();
        }, 1800);
      };
      const close = this.openModal(title, b, () => {
        if (idle) clearTimeout(idle);
        if (!solved) res(false);
      });
    });
  }

  /**
   * A little maze in a box: tilt the phone to roll the ball to the exit (or push it with a finger).
   * Rows: '#' wall, '.' floor, 'S' start, 'E' exit. Resolves true when the ball reaches the exit.
   */
  tiltMaze(title: string, text: string, rows: string[], useSensors: boolean, onBump?: () => void): Promise<boolean> {
    return new Promise((res) => {
      const b = el('div');
      const p = el('div', 'paper');
      p.textContent = text;
      const cv = el('canvas', 'maze') as HTMLCanvasElement;
      const R = rows.length, C = rows[0].length;
      const cell = 22;
      cv.width = C * cell;
      cv.height = R * cell;
      // keep the board square-celled whatever the modal does to canvases
      cv.style.cssText = `width: min(100%, calc(52vh * ${C / R})); height: auto; aspect-ratio: ${C} / ${R};`;
      b.append(p, cv);
      const ctx = cv.getContext('2d')!;
      let bx = 0, by = 0, vx = 0, vy = 0, ex = 0, ey = 0;
      rows.forEach((r, y) => [...r].forEach((ch, x) => {
        if (ch === 'S') { bx = x + 0.5; by = y + 0.5; }
        if (ch === 'E') { ex = x + 0.5; ey = y + 0.5; }
      }));
      const wall = (x: number, y: number) => {
        const cx = Math.floor(x), cy = Math.floor(y);
        return cy < 0 || cy >= R || cx < 0 || cx >= C || rows[cy][cx] === '#';
      };
      const rad = 0.3;
      const hits = (x: number, y: number) => wall(x - rad, y - rad) || wall(x + rad, y - rad) || wall(x - rad, y + rad) || wall(x + rad, y + rad);
      let tx = 0, ty = 0; // tilt, -1..1
      let drag: { x: number; y: number } | null = null;
      let done = false;
      const onOri = (e: DeviceOrientationEvent) => {
        const a = ((screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) + 360) % 360;
        const beta = e.beta ?? 0, gamma = e.gamma ?? 0;
        let sx = gamma, sy = beta;
        if (a === 90) { sx = beta; sy = -gamma; }
        else if (a === 270) { sx = -beta; sy = gamma; }
        else if (a === 180) { sx = -gamma; sy = -beta; }
        tx = Math.max(-1, Math.min(1, sx / 25));
        ty = Math.max(-1, Math.min(1, sy / 25));
      };
      if (useSensors) window.addEventListener('deviceorientation', onOri);
      const pos = (e: PointerEvent) => {
        const r = cv.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * C, y: ((e.clientY - r.top) / r.height) * R };
      };
      cv.onpointerdown = (e) => { e.preventDefault(); drag = pos(e); cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = (e) => { if (drag) drag = pos(e); };
      cv.onpointerup = () => (drag = null);
      let last = performance.now();
      let bumpT = 0;
      const step = () => {
        if (done) return;
        const now = performance.now();
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        let ax = tx * 14, ay = ty * 14;
        if (drag) { ax = (drag.x - bx) * 12; ay = (drag.y - by) * 12; }
        vx = (vx + ax * dt) * 0.985;
        vy = (vy + ay * dt) * 0.985;
        const n = 4;
        for (let i = 0; i < n; i++) {
          const nx = bx + (vx * dt) / n;
          if (hits(nx, by)) { if (Math.abs(vx) > 2 && now - bumpT > 150) { bumpT = now; onBump?.(); } vx *= -0.3; } else bx = nx;
          const ny = by + (vy * dt) / n;
          if (hits(bx, ny)) { if (Math.abs(vy) > 2 && now - bumpT > 150) { bumpT = now; onBump?.(); } vy *= -0.3; } else by = ny;
        }
        // draw: old wood, brass rails, the hole at the exit
        ctx.fillStyle = '#3a2c1e';
        ctx.fillRect(0, 0, cv.width, cv.height);
        rows.forEach((r, y) => [...r].forEach((ch, x) => {
          if (ch === '#') {
            ctx.fillStyle = '#8a7a52';
            ctx.fillRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
          }
        }));
        ctx.fillStyle = '#050505';
        ctx.beginPath();
        ctx.arc(ex * cell, ey * cell, cell * 0.38, 0, Math.PI * 2);
        ctx.fill();
        const gr = ctx.createRadialGradient(bx * cell - 3, by * cell - 3, 1, bx * cell, by * cell, cell * rad);
        gr.addColorStop(0, '#ffffff');
        gr.addColorStop(1, '#8a8a8a');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(bx * cell, by * cell, cell * rad, 0, Math.PI * 2);
        ctx.fill();
        if (Math.hypot(bx - ex, by - ey) < 0.35) {
          done = true;
          window.removeEventListener('deviceorientation', onOri);
          setTimeout(() => {
            close();
            res(true);
          }, 400);
          return;
        }
        requestAnimationFrame(step);
      };
      const close = this.openModal(title, b, () => {
        window.removeEventListener('deviceorientation', onOri);
        if (!done) {
          done = true;
          res(false);
        }
      });
      requestAnimationFrame(step);
    });
  }

  /**
   * The reliquary of San Michele: a gilded maze under glass. Tilt it (phone, or drag away from the
   * centre to tip it that way) to roll a silver ball. Collect the three relics (R) first: only then
   * the lid over the exit (E) opens. Holes (O) swallow the ball and send it back to the start.
   */
  reliquaryMaze(title: string, text: string, rows: string[], useSensors: boolean, sfx: { bump?: () => void; relic?: () => void; fall?: () => void; open?: () => void } = {}): Promise<boolean> {
    return new Promise((res) => {
      const b = el('div');
      const p = el('div', 'paper');
      p.textContent = text;
      const cv = el('canvas', 'maze') as HTMLCanvasElement;
      const R = rows.length, C = rows[0].length;
      const cell = 30, pad = 18;
      const W = C * cell + pad * 2, H = R * cell + pad * 2;
      cv.width = W;
      cv.height = H;
      cv.style.cssText = `width: min(100%, calc(56vh * ${W / H})); height: auto; aspect-ratio: ${W} / ${H}; touch-action: none; border-radius: 10px;`;
      b.append(p, cv);
      const ctx = cv.getContext('2d')!;
      let sx0 = 0, sy0 = 0, ex = 0, ey = 0;
      const relics: { x: number; y: number; got: boolean }[] = [];
      const holes: { x: number; y: number }[] = [];
      rows.forEach((r, y) => [...r].forEach((ch, x) => {
        if (ch === 'S') { sx0 = x + 0.5; sy0 = y + 0.5; }
        if (ch === 'E') { ex = x + 0.5; ey = y + 0.5; }
        if (ch === 'R') relics.push({ x: x + 0.5, y: y + 0.5, got: false });
        if (ch === 'O') holes.push({ x: x + 0.5, y: y + 0.5 });
      }));
      let bx = sx0, by = sy0, vx = 0, vy = 0;
      const wall = (x: number, y: number) => {
        const cx = Math.floor(x), cy = Math.floor(y);
        return cy < 0 || cy >= R || cx < 0 || cx >= C || rows[cy][cx] === '#';
      };
      const rad = 0.28;
      const hits = (x: number, y: number) => wall(x - rad, y - rad) || wall(x + rad, y - rad) || wall(x - rad, y + rad) || wall(x + rad, y + rad);
      // the board, drawn once: dark velvet, gilded walls with a bevel and a shadow, the holes
      const bg = document.createElement('canvas');
      bg.width = W;
      bg.height = H;
      const g2 = bg.getContext('2d')!;
      const frame = g2.createLinearGradient(0, 0, W, H);
      frame.addColorStop(0, '#c9a65a');
      frame.addColorStop(0.5, '#7a5a26');
      frame.addColorStop(1, '#d8b86a');
      g2.fillStyle = frame;
      g2.fillRect(0, 0, W, H);
      g2.fillStyle = '#1c2a24';
      g2.fillRect(pad - 4, pad - 4, W - pad * 2 + 8, H - pad * 2 + 8);
      for (let i = 0; i < 9000; i++) {
        g2.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.06})`;
        g2.fillRect(pad + Math.random() * (W - pad * 2), pad + Math.random() * (H - pad * 2), 1.5, 1.5);
      }
      // little rosettes in the frame corners
      for (const [x, y] of [[pad / 2, pad / 2], [W - pad / 2, pad / 2], [pad / 2, H - pad / 2], [W - pad / 2, H - pad / 2]]) {
        g2.fillStyle = '#f0d890';
        g2.beginPath();
        g2.arc(x, y, 5, 0, Math.PI * 2);
        g2.fill();
      }
      const X = (x: number) => pad + x * cell, Y = (y: number) => pad + y * cell;
      holes.forEach((h) => {
        const gr = g2.createRadialGradient(X(h.x), Y(h.y), 1, X(h.x), Y(h.y), cell * 0.42);
        gr.addColorStop(0, '#000');
        gr.addColorStop(0.75, '#050505');
        gr.addColorStop(1, '#3a2e18');
        g2.fillStyle = gr;
        g2.beginPath();
        g2.arc(X(h.x), Y(h.y), cell * 0.42, 0, Math.PI * 2);
        g2.fill();
      });
      rows.forEach((r, y) => [...r].forEach((ch, x) => {
        if (ch !== '#') return;
        // a wall block only where it borders the inside, so the frame stays clean
        g2.shadowColor = 'rgba(0,0,0,0.6)';
        g2.shadowBlur = 6;
        g2.shadowOffsetX = 3;
        g2.shadowOffsetY = 4;
        const gr = g2.createLinearGradient(X(x), Y(y), X(x) + cell, Y(y) + cell);
        gr.addColorStop(0, '#f2dc98');
        gr.addColorStop(0.45, '#b8913e');
        gr.addColorStop(1, '#6a4a1c');
        g2.fillStyle = gr;
        g2.fillRect(X(x) + 2, Y(y) + 2, cell - 4, cell - 4);
        g2.shadowColor = 'transparent';
        g2.fillStyle = 'rgba(255,245,210,0.35)';
        g2.fillRect(X(x) + 3, Y(y) + 3, cell - 6, 3);
      }));
      let tx = 0, ty = 0;
      let drag: { x: number; y: number } | null = null;
      let done = false;
      const onOri = (e: DeviceOrientationEvent) => {
        const a = ((screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) + 360) % 360;
        const beta = e.beta ?? 0, gamma = e.gamma ?? 0;
        let sx = gamma, sy = beta;
        if (a === 90) { sx = beta; sy = -gamma; }
        else if (a === 270) { sx = -beta; sy = gamma; }
        else if (a === 180) { sx = -gamma; sy = -beta; }
        tx = Math.max(-1, Math.min(1, sx / 25));
        ty = Math.max(-1, Math.min(1, sy / 25));
      };
      if (useSensors) window.addEventListener('deviceorientation', onOri);
      const pos = (e: PointerEvent) => {
        const r = cv.getBoundingClientRect();
        return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      };
      cv.onpointerdown = (e) => { e.preventDefault(); drag = pos(e); cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = (e) => { if (drag) drag = pos(e); };
      cv.onpointerup = () => (drag = null);
      let last = performance.now();
      let bumpT = 0;
      let falling = 0;
      let lidOpen = 0;
      const allGot = () => relics.every((r) => r.got);
      const step = () => {
        if (done) return;
        const now = performance.now();
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        // dragging tips the board towards where your finger is, from the centre
        let ax = tx * 13, ay = ty * 13;
        if (drag) { ax = Math.max(-1, Math.min(1, (drag.x - 0.5) * 2.6)) * 13; ay = Math.max(-1, Math.min(1, (drag.y - 0.5) * 2.6)) * 13; }
        if (falling > 0) {
          falling -= dt;
          if (falling <= 0) { bx = sx0; by = sy0; vx = vy = 0; }
        } else {
          vx = (vx + ax * dt) * 0.988;
          vy = (vy + ay * dt) * 0.988;
          const n = 5;
          for (let i = 0; i < n; i++) {
            const nx = bx + (vx * dt) / n;
            if (hits(nx, by)) { if (Math.abs(vx) > 2 && now - bumpT > 150) { bumpT = now; sfx.bump?.(); } vx *= -0.3; } else bx = nx;
            const ny = by + (vy * dt) / n;
            if (hits(bx, ny)) { if (Math.abs(vy) > 2 && now - bumpT > 150) { bumpT = now; sfx.bump?.(); } vy *= -0.3; } else by = ny;
          }
          for (const h of holes) if (Math.hypot(bx - h.x, by - h.y) < 0.3) { falling = 0.7; sfx.fall?.(); bx = h.x; by = h.y; }
          for (const r of relics) if (!r.got && Math.hypot(bx - r.x, by - r.y) < 0.35) {
            r.got = true;
            sfx.relic?.();
            if (allGot()) sfx.open?.();
          }
        }
        if (allGot()) lidOpen = Math.min(1, lidOpen + dt * 1.5);
        // draw
        ctx.drawImage(bg, 0, 0);
        // the exit: a gilded lid that slides away when the three relics are home
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(X(ex), Y(ey), cell * 0.42, 0, Math.PI * 2);
        ctx.fill();
        if (lidOpen < 1) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(X(ex), Y(ey), cell * 0.44, 0, Math.PI * 2);
          ctx.clip();
          const lg = ctx.createRadialGradient(X(ex) - 4, Y(ey) - 4, 1, X(ex), Y(ey), cell * 0.44);
          lg.addColorStop(0, '#fff0b8');
          lg.addColorStop(1, '#8a6a2a');
          ctx.fillStyle = lg;
          ctx.fillRect(X(ex) - cell / 2 + lidOpen * cell, Y(ey) - cell / 2, cell, cell);
          ctx.restore();
        }
        // the relics: little gilded crosses, glowing
        const tt = now / 1000;
        relics.forEach((r, i) => {
          if (r.got) return;
          ctx.save();
          ctx.translate(X(r.x), Y(r.y));
          ctx.shadowColor = 'rgba(255,220,140,0.9)';
          ctx.shadowBlur = 10 + Math.sin(tt * 3 + i) * 4;
          ctx.fillStyle = '#ffe9a8';
          ctx.fillRect(-2.5, -9, 5, 18);
          ctx.fillRect(-7, -4, 14, 5);
          ctx.restore();
        });
        // the counter, engraved in the frame
        ctx.fillStyle = '#2a1e0a';
        ctx.font = "bold 13px 'Courier New', monospace";
        ctx.textAlign = 'center';
        ctx.fillText(`✝ ${relics.filter((r) => r.got).length} / ${relics.length}`, W / 2, pad - 5);
        // the ball: a shadow, then polished silver
        const k = falling > 0 ? Math.max(0.05, falling / 0.7) : 1;
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(X(bx) + 3, Y(by) + 4, cell * rad * k, cell * rad * 0.8 * k, 0, 0, Math.PI * 2);
        ctx.fill();
        const gr = ctx.createRadialGradient(X(bx) - 4 * k, Y(by) - 4 * k, 1, X(bx), Y(by), cell * rad * k);
        gr.addColorStop(0, '#ffffff');
        gr.addColorStop(0.35, '#d8dce0');
        gr.addColorStop(1, '#5a5e64');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(X(bx), Y(by), cell * rad * k, 0, Math.PI * 2);
        ctx.fill();
        // the glass over it all
        const gl = ctx.createLinearGradient(0, 0, W, H);
        gl.addColorStop(0, 'rgba(255,255,255,0.10)');
        gl.addColorStop(0.3, 'rgba(255,255,255,0.0)');
        gl.addColorStop(0.55, 'rgba(255,255,255,0.06)');
        gl.addColorStop(0.6, 'rgba(255,255,255,0.0)');
        ctx.fillStyle = gl;
        ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);
        if (lidOpen >= 1 && falling <= 0 && Math.hypot(bx - ex, by - ey) < 0.32) {
          done = true;
          window.removeEventListener('deviceorientation', onOri);
          setTimeout(() => {
            close();
            res(true);
          }, 500);
          return;
        }
        requestAnimationFrame(step);
      };
      const close = this.openModal(title, b, () => {
        window.removeEventListener('deviceorientation', onOri);
        if (!done) {
          done = true;
          res(false);
        }
      });
      requestAnimationFrame(step);
    });
  }

  /** Letter wheels lock. */
  letterLock(title: string, len: number, check: (word: string) => boolean, onKey?: () => void): Promise<boolean> {
    return new Promise((res) => {
      const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const vals = new Array(len).fill(0);
      const b = el('div');
      const wheels = el('div', 'wheels');
      const chs: HTMLElement[] = [];
      let solved = false;
      for (let i = 0; i < len; i++) {
        const w = el('div', 'wheel');
        const up = el('button', '', '▲');
        const ch = el('div', 'ch');
        const dn = el('button', '', '▼');
        up.onclick = () => { vals[i] = (vals[i] + 25) % 26; onKey?.(); draw(); };
        dn.onclick = () => { vals[i] = (vals[i] + 1) % 26; onKey?.(); draw(); };
        chs.push(ch);
        w.append(up, ch, dn);
        wheels.append(w);
      }
      const draw = () => chs.forEach((c, i) => (c.textContent = A[vals[i]]));
      draw();
      const act = el('div', 'actions');
      const ok = el('button');
      ok.textContent = t('ui.tryOpen');
      ok.onclick = () => {
        const word = vals.map((v) => A[v]).join('');
        if (check(word)) {
          solved = true;
          close();
          res(true);
        } else {
          wheels.classList.remove('err');
          void wheels.offsetWidth;
          wheels.style.animation = 'shake 0.4s';
          setTimeout(() => (wheels.style.animation = ''), 400);
        }
      };
      act.append(ok);
      b.append(wheels, act);
      const close = this.openModal(title, b, () => {
        if (!solved) res(false);
      });
    });
  }

  settings(rows: { label: string; value: string; options?: { label: string; on: boolean; set: () => void }[]; action?: () => void }[]) {
    const b = el('div');
    for (const r of rows) {
      const row = el('div', 'row');
      const l = el('span');
      l.textContent = r.label;
      const right = el('span');
      right.style.display = 'flex';
      right.style.gap = '6px';
      if (r.options) {
        for (const o of r.options) {
          const btn = el('button', o.on ? 'on' : '');
          btn.textContent = o.label;
          btn.onclick = () => o.set();
          right.append(btn);
        }
      } else if (r.action) {
        const btn = el('button');
        btn.textContent = r.value;
        btn.onclick = () => r.action!();
        right.append(btn);
      }
      row.append(l, right);
      b.append(row);
    }
    this.openModal(t('ui.settings'), b);
  }

  // ---------------- fade, scare, qte ----------------
  fadeOut(ms = 600): Promise<void> {
    this.fade.style.transitionDuration = ms + 'ms';
    this.fade.classList.remove('off');
    return new Promise((r) => setTimeout(r, ms));
  }
  fadeIn(ms = 600): Promise<void> {
    this.fade.style.transitionDuration = ms + 'ms';
    this.fade.classList.add('off');
    return new Promise((r) => setTimeout(r, ms));
  }

  showScare(cv: HTMLCanvasElement, ms: number): Promise<void> {
    this.scare.innerHTML = '';
    this.scare.append(cv);
    this.scare.classList.add('on');
    return new Promise((r) =>
      setTimeout(() => {
        this.scare.classList.remove('on');
        r();
      }, ms),
    );
  }

  /** Quick action button. Resolves true if tapped in time. */
  quick(label: string, ms: number): Promise<boolean> {
    return new Promise((res) => {
      this.qte.textContent = label;
      this.qte.classList.add('on');
      let done = false;
      const finish = (v: boolean) => {
        if (done) return;
        done = true;
        this.qte.classList.remove('on');
        this.qte.onclick = null;
        res(v);
      };
      this.qte.onclick = (e) => {
        e.stopPropagation();
        finish(true);
      };
      setTimeout(() => finish(false), ms);
    });
  }

  /** A memory: illustrated panels, each with a line of story, like an old film reel. */
  memory(title: string, panels: { draw: (c: CanvasRenderingContext2D, w: number, h: number) => void; text: string }[]): Promise<void> {
    return new Promise((res) => {
      let i = 0;
      const c = this.card;
      c.innerHTML = `<div class="grain"></div><div class="memtitle"></div><div class="memframe"><canvas></canvas></div><div class="txt memtxt"></div><div class="tap"></div>`;
      (c.querySelector('.memtitle') as HTMLElement).textContent = title;
      const cv = c.querySelector('canvas') as HTMLCanvasElement;
      const txt = c.querySelector('.txt') as HTMLElement;
      (c.querySelector('.tap') as HTMLElement).textContent = t('ui.tapContinue');
      c.classList.add('on', 'memory');
      let typing = 0;
      let full = '';
      const show = () => {
        cv.width = 960;
        cv.height = 540;
        const ctx = cv.getContext('2d')!;
        ctx.fillStyle = '#0b0a09';
        ctx.fillRect(0, 0, 960, 540);
        // drawn soft, like a half-remembered photograph
        ctx.filter = 'blur(2.2px) contrast(1.15)';
        panels[i].draw(ctx, 960, 540);
        ctx.filter = 'none';
        // a slow light leak from one side
        const lk = ctx.createLinearGradient(0, 0, 960, 0);
        lk.addColorStop(0, 'rgba(255,240,210,0.10)');
        lk.addColorStop(0.4, 'rgba(255,240,210,0)');
        ctx.fillStyle = lk;
        ctx.fillRect(0, 0, 960, 540);
        // old film: grain, scratches, vignette
        for (let k = 0; k < 9000; k++) {
          const v = Math.random() < 0.5 ? 0 : 255;
          ctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.12})`;
          ctx.fillRect(Math.random() * 960, Math.random() * 540, 2, 2);
        }
        for (let k = 0; k < 4; k++) {
          ctx.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.1})`;
          ctx.fillRect(Math.random() * 960, 0, 1, 540);
        }
        const v = ctx.createRadialGradient(480, 270, 180, 480, 270, 560);
        v.addColorStop(0, 'rgba(0,0,0,0)');
        v.addColorStop(1, 'rgba(0,0,0,0.85)');
        ctx.fillStyle = v;
        ctx.fillRect(0, 0, 960, 540);
        cv.style.animation = 'none';
        void cv.offsetWidth;
        cv.style.animation = '';
        full = panels[i].text;
        txt.textContent = '';
        const t0 = performance.now();
        clearInterval(typing);
        typing = window.setInterval(() => {
          const n = Math.ceil((performance.now() - t0) / 30);
          txt.textContent = full.slice(0, n);
          if (n >= full.length) clearInterval(typing);
        }, 30);
      };
      c.onpointerup = () => {
        if (txt.textContent!.length < full.length) {
          clearInterval(typing);
          txt.textContent = full;
          return;
        }
        i++;
        if (i >= panels.length) {
          c.onpointerup = null;
          c.classList.remove('on', 'memory');
          res();
        } else show();
      };
      show();
    });
  }

  /** Full-screen text cards (intro, chapter ends). */
  cards(keys: string[]): Promise<void> {
    return new Promise((res) => {
      let i = 0;
      const c = this.card;
      c.innerHTML = '<div class="grain"></div><div class="txt"></div><div class="tap"></div>';
      const txt = c.querySelector('.txt') as HTMLElement;
      const tap = c.querySelector('.tap') as HTMLElement;
      tap.textContent = t('ui.tapContinue');
      c.classList.add('on');
      let typing = 0;
      let full = '';
      const show = () => {
        full = t(keys[i]);
        txt.textContent = '';
        const t0 = performance.now();
        clearInterval(typing);
        typing = window.setInterval(() => {
          const n = Math.ceil((performance.now() - t0) / 28);
          txt.textContent = full.slice(0, n);
          if (n >= full.length) clearInterval(typing);
        }, 28);
      };
      c.onpointerup = () => {
        if (txt.textContent!.length < full.length) {
          clearInterval(typing);
          txt.textContent = full;
          return;
        }
        i++;
        if (i >= keys.length) {
          c.onpointerup = null;
          c.classList.remove('on');
          res();
        } else show();
      };
      show();
    });
  }
}
