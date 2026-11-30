import * as THREE from 'three';
import { Engine, View } from './engine';
import { modelsDone, missed, loadNow } from './models';
import { UI, Line } from './ui';
import { Audio, DroneKind } from './audio';
import { t, setLang, getLang, Lang } from './i18n';
import { Save, newSave, loadSave, writeSave, clearSave, loadPrefs, Settings } from './state';
import { drawScareFace } from './builders';
import { createBarberGhost, createBruno, createAdaGhost, createClara, figureGhost, Character } from './characters';
import { realCharacters } from './characters_real';
import { photoImage, preloadPhotos } from './photos';

export interface Hotspot {
  id: string;
  obj: THREE.Object3D;
  /** Zoom to this view on first tap (when not already there and no item is selected). */
  view?: string;
  when?: () => boolean;
  /** Only chosen if nothing else is tappable behind it (e.g. furniture in front of the counter). */
  lowPriority?: boolean;
  /** show a marker even though it is low priority, while this says so */
  marker?: () => boolean;
  tap: (item: string | null) => void | Promise<void>;
  /** a way out (door, stairs, trapdoor): drawn as an arrow, not a dot, while it is open. Guessed from tap when unset. */
  exit?: boolean | (() => boolean);
}

export type Interaction =
  | { kind: 'drag'; obj: THREE.Object3D; when?: () => boolean; plane: THREE.Plane; onStart?: () => void; onMove?: (p: THREE.Vector3) => void; onEnd: (p: THREE.Vector3) => void | Promise<void> }
  | { kind: 'rub'; obj: THREE.Object3D; when?: () => boolean; onRub: (uv: THREE.Vector2, p: THREE.Vector3) => void; onEnd?: () => void | Promise<void> }
  | { kind: 'dial'; obj: THREE.Object3D; when?: () => boolean; center: THREE.Vector3; onTurn: (delta: number) => void; onEnd?: () => void | Promise<void> };

export interface Location {
  id: string;
  nameKey: string;
  scene: THREE.Scene;
  views: Record<string, View>;
  startView: string;
  hotspots: Hotspot[];
  drone: DroneKind;
  enter?: () => void | Promise<void>;
  leave?: () => void;
  update?: (dt: number, t: number) => void;
  /** i18n key of the current hint for Lisa. */
  hint?: () => string;
  /** false = you can't walk out right now (e.g. during a chase). */
  canLeave?: () => boolean;
  /** what the "back" button does at the root view; default goes to the map */
  exitTo?: string;
  /** dark place: the torch switches on by itself the first time */
  dark?: () => boolean;
  /** handles for tests and screenshots */
  debug?: Record<string, unknown>;
  /** places reachable from here that aren't hotspots or exitTo (for background preloading) */
  next?: string[];
  /** per-place exposure multiplier (the open square is brighter than the shops) */
  exposure?: number;
  /** direct manipulation: drag objects, rub surfaces, turn dials */
  interactions?: Interaction[];
}

export type LocationFactory = (g: Game) => Location;

const HINTS_PER_LOCATION = 2;

/** close-up photos for the jumpscares (photos/<key>.jpg) */
preloadPhotos(['macelleria_famiglia', 'mem_bruno_3']);

/** rooms that belong to the same building (the butcher's back rooms are 'mac_…') */
const building = (id: string) => { const g = id.split('_')[0]; return g === 'mac' ? 'macelleria' : g; };

export class Game {
  engine: Engine;
  ui: UI;
  audio = new Audio();
  save: Save;
  loc: Location | null = null;
  private factories: Record<string, LocationFactory> = {};
  private built: Record<string, Location> = {};
  private viewStack: string[] = [];
  private currentView = '';
  selected: string | null = null;
  busy = false;
  private removeUpdater: (() => void) | null = null;

  constructor(root: HTMLElement) {
    const prefs = loadPrefs();
    setLang(prefs.lang);
    this.save = newSave(prefs.lang, prefs.settings);
    this.engine = new Engine(root);
    this.ui = new UI(root);
    this.engine.onTap = (hits) => this.handleTap(hits);
    this.engine.drag = this.dragHandler();
    this.ui.onBack = () => this.back();
    this.ui.onItemTap = (id) => this.itemTap(id);
    this.ui.onDiary = () => {
      this.save.flags.diaryUnread = false;
      this.ui.setUnread('diary', false);
      this.persist();
      this.openDiary();
    };
    this.ui.setUnread('diary', !!this.save.flags.diaryUnread);
    this.ui.onNotebook = () => this.openNotebook();
    this.ui.onLisa = () => this.askLisa();
    this.ui.onSettings = () => this.openSettings();
    this.ui.onTorch = () => this.toggleTorch();
    this.ui.onHeldTap = () => this.setHeld(null);
    this.applySettings();
    this.ui.showHud(false);
    // the UV lens: tap it twice in the inventory to slip it on the torch (or off)
    this.examiners.uvlens = () => this.setUV(!this.uvOn);
    this.examiners.pnote = async () => {
      if (await this.readDoc('ch.tubeTitle', 'ch.tubeNote')) this.note('note.knock');
    };
    this.examiners.blackcard = async () => {
      await this.readDoc('m2.cardTitle', 'm2.card');
    };
    this.engine.addUpdater(() => this.updateUvInk());
  }

  // ---------------- UV light ----------------
  /** The UV lens is gone from the game: what was written in invisible ink is just written now. */
  get uvOn() {
    return true;
  }
  /** Read a document that may hide lines in invisible ink: true if the hidden part was readable (UV on). */
  async readDoc(titleKey: string, textKey: string, hand = true): Promise<boolean> {
    const text = t(textKey);
    const hidden = /⟦/.test(text);
    void hidden;
    await this.ui.doc(t(titleKey), text, hand, true);
    return true;
  }

  setUV(on: boolean) {
    this.set('uvOn', on);
    this.audio.sfx('click');
    if (!this.engine.torchOn) this.setTorch(true, true);
    else this.setTorch(true, true);
    this.ui.toast(t(on ? 'ui.uvOn' : 'ui.uvOff'));
    this.persist();
  }
  /**
   * Every piece of invisible writing becomes a hotspot (with its marker) while it glows:
   * tap it to read it properly; reading it counts as finding it (notes, Lisa's tally...).
   */
  private uvHotspots(L: Location) {
    if (L.scene.userData.uvHs) return;
    L.scene.userData.uvHs = true;
    const inks: THREE.Mesh[] = [];
    L.scene.traverse((o) => {
      if (o.userData.uvInk) inks.push(o as THREE.Mesh);
    });
    // Lisa's messages: the wall around each one is a place you can go and look at, so the beam
    // can be put right on it (the writing itself becomes tappable once it glows)
    L.scene.updateMatrixWorld(true);
    inks.forEach((m, i) => {
      if (!m.userData.lisaWall) return;
      const p = m.getWorldPosition(new THREE.Vector3());
      const n = new THREE.Vector3(0, 0, 1).applyQuaternion(m.getWorldQuaternion(new THREE.Quaternion()));
      const name = 'uvwall' + i;
      const eye = p.clone().addScaledVector(n, 1.4);
      eye.y = Math.max(1.45, p.y - 0.15);
      L.views[name] = { pos: [eye.x, eye.y, eye.z], look: [p.x, p.y, p.z], parent: L.startView, yaw: 25, pitch: 15, fov: 55 };
      const geo = (m.geometry as THREE.PlaneGeometry).parameters;
      const box = new THREE.Mesh(new THREE.BoxGeometry(geo.width + 0.3, geo.height + 0.3, 0.04), new THREE.MeshBasicMaterial({ visible: false }));
      box.position.copy(p).addScaledVector(n, -0.02);
      box.quaternion.copy(m.getWorldQuaternion(new THREE.Quaternion()));
      box.userData.hit = true;
      L.scene.add(box);
      L.hotspots.push({
        id: name,
        obj: box,
        view: name,
        lowPriority: true,
        // with the lens in your pocket and the message still unread, the patch of wall is marked
        marker: () => this.has('uvlens') && !this.flag('uv.' + m.userData.lisaWall),
        tap: async (item) => {
          if (item) return this.nope();
          if (this.flag('uv.' + m.userData.lisaWall)) return this.say('uv.wallSeen');
          return this.say(this.uvOn && this.engine.torchOn ? 'uv.wallAim' : this.has('uvlens') ? 'uv.wallLens' : 'uv.wallNoLens');
        },
      });
    });
    inks.forEach((m, i) =>
      L.hotspots.push({
        id: 'uvink' + i,
        obj: m,
        when: () => (m.material as THREE.MeshBasicMaterial).opacity > 0.3,
        tap: async (item) => {
          if (item) return this.nope();
          this.audio.sfx('paper');
          await this.ui.doc(t('uv.inkTitle'), '⟦' + (m.userData.uvLines as string[]).join('\n') + '⟧', true, true);
          if (!m.userData.uvSeen) {
            m.userData.uvSeen = true;
            await (m.userData.onReveal as (() => Promise<void> | void) | undefined)?.();
          }
        },
      }),
    );
  }

  /** writing in invisible ink: it shows only in the UV torch beam (and may tell you once it's been read) */
  private updateUvInk() {
    const L = this.loc;
    if (!L) return;
    let list = L.scene.userData.uvList as THREE.Mesh[] | undefined;
    if (!list) {
      list = [];
      L.scene.traverse((o) => {
        if (o.userData.uvInk) list!.push(o as THREE.Mesh);
      });
      L.scene.userData.uvList = list;
    }
    for (const m of list) {
      // always readable; looking straight at it counts as reading it
      const k = this.lookingAt(m, 5);
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.9;
      if (k > 0.55 && !m.userData.uvSeen && !this.busy) {
        m.userData.uvSeen = true;
        (m.userData.onReveal as (() => void) | undefined)?.();
      }
    }
  }

  register(id: string, f: LocationFactory) {
    this.factories[id] = f;
  }

  // ---------------- state helpers ----------------
  flag(k: string) {
    return this.save.flags[k];
  }
  set(k: string, v: boolean | number | string = true) {
    this.save.flags[k] = v;
    this.persist();
  }
  has(item: string) {
    return this.save.inventory.includes(item);
  }
  give(item: string) {
    if (this.has(item)) return;
    this.save.inventory.push(item);
    this.audio.sfx('pickup');
    this.ui.renderInventory(this.save.inventory, this.selected, item);
    this.ui.toast(t('ui.got', { item: t(`item.${item}`) }));
    this.persist();
  }
  /** things that have done their job leave the pockets (also tidies saves from older versions) */
  retireItems() {
    const done: [string, string[]][] = [
      ['stetho', ['o.stethOn', 'placedWatch']],
      ['mweight', ['o.mweightOn']],
      ['pnote', ['ch.done']],
      ['shovel', ['ch.dug']],
      ['cemkey', ['ch.done']],
      ['suitcasekey', ['vg.in']],
      ['cellakey', ['m2.cellaOpen']],
      ['shopkey', ['m2.locked']],
      ['ribbon', ['vg.cellaKey']], ['matches', ['vg.cellaKey']], ['salt', ['vg.cellaKey']], ['m2key', ['vg.cellaKey']], ['cellarkey', ['vg.cellaKey']],
    ];
    const before = this.save.inventory.length;
    this.save.inventory = this.save.inventory.filter((it) => !done.some(([id, fl]) => id === it && fl.some((f) => this.flag(f))));
    if (this.save.inventory.length !== before) {
      if (this.selected && !this.save.inventory.includes(this.selected)) this.selected = null;
      this.ui.renderInventory(this.save.inventory, this.selected);
      this.persist();
    }
  }
  take(item: string) {
    this.save.inventory = this.save.inventory.filter((i) => i !== item);
    if (this.selected === item) this.selected = null;
    this.ui.renderInventory(this.save.inventory, this.selected);
    this.persist();
  }
  note(key: string) {
    if (this.save.notebook.includes(key)) return;
    this.save.notebook.push(key);
    this.ui.flash('notebook');
    this.ui.toast(t('ui.noted'));
    this.persist();
  }
  diaryPage(id: string) {
    if (this.save.diary.includes(id)) return;
    this.save.diary.push(id);
    this.ui.flash('diary');
    this.save.flags.diaryUnread = true;
    this.ui.setUnread('diary', true);
    this.persist();
  }
  persist() {
    writeSave(this.save);
  }

  say(lines: Line[] | string, who: Line['who'] = 'diego') {
    const arr = typeof lines === 'string' ? [{ who, key: lines }] : lines;
    return this.ui.say(arr);
  }

  get settings(): Settings {
    return this.save.settings;
  }

  applySettings() {
    const s = this.save.settings;
    this.engine.film.uniforms.keepColor.value = s.color ? 1 : 0;
    if (this.engine.quality !== s.quality) this.engine.setQuality(s.quality);
    this.audio.reduced = s.reducedScares;
    this.audio.setVolume(s.volume);
    const br = s.brightness ?? 1;
    this.engine.film.uniforms.lift.value = [0.15, 0.45, 0.8][br];
    this.engine.film.uniforms.vigFloor.value = [0.35, 0.45, 0.55][br];
    this.engine.renderer.toneMappingExposure = [1.0, 1.15, 1.3][br] * (this.loc?.exposure ?? 1);
    document.documentElement.style.setProperty('--fs', String([1.1, 1.3, 1.55][s.textSize ?? 1]));
    this.updateLisaBadge();
  }

  // ---------------- flow ----------------
  async newGame() {
    const keep = this.save.settings;
    clearSave();
    this.save = newSave(getLang(), keep);
    this.built = {};
    this.persist();
  }

  continueGame(): boolean {
    const s = loadSave();
    if (!s) return false;
    this.save = s;
    // the UV lens was taken out of the game: old saves lose it quietly
    s.inventory = s.inventory.filter((i) => i !== 'uvlens');
    setLang(s.lang);
    this.applySettings();
    return true;
  }

  hasSave() {
    return loadSave() !== null;
  }

  /** Forget a built location so it is rebuilt (e.g. lighting changes with progress). */
  private recent: string[] = [];
  rebuild(id: string) {
    delete this.built[id];
  }

  location(id: string): Location {
    if (!this.built[id]) this.built[id] = this.factories[id](this);
    return this.built[id];
  }

  /** Places you can reach from here: built and compiled quietly in advance. */
  private neighbours(L: Location): string[] {
    const out = new Set<string>([...(L.next ?? [])]);
    if (L.exitTo) out.add(L.exitTo);
    if (L.id !== 'map') out.add('map');
    // only the rooms of this same building (and the square): building every shop in advance
    // from the map filled the phone's memory, and the phone killed the page
    const here = building(L.id);
    return [...out].filter((id) => this.factories[id] && id !== L.id && (id === 'map' || (L.id !== 'map' && building(id) === here)));
  }
  private prewarmTimer = 0;
  private schedulePrewarm(L: Location) {
    clearTimeout(this.prewarmTimer);
    const queue = this.neighbours(L);
    const step = () => {
      const id = queue.shift();
      if (!id || this.loc !== L) return;
      // only hold back while the camera is moving: a dialog on screen is idle time for the GPU
      if (this.engine.moving) {
        queue.unshift(id);
        this.prewarmTimer = window.setTimeout(step, 500);
        return;
      }
      try {
        // a neighbour built before its furniture arrived would be cached bare: don't keep it
        const was = !!this.built[id];
        missed.clear();
        const N = this.location(id);
        if (!was && missed.size && !modelsDone()) {
          delete this.built[id];
          this.engine.disposeScene(N.scene, () => Object.values(this.built).map((b) => b.scene));
          // fetch what it lacks, then build it again (it used to be dropped from the queue here, and
          // the room was then built from scratch, and compiled, only when you walked in)
          const wait = loadNow([...missed]);
          queue.unshift(id);
          void wait.finally(() => {
            if (this.loc === L) this.prewarmTimer = window.setTimeout(step, 200);
          });
          return;
        }
        this.engine.prewarm(N.scene).finally(() => (this.prewarmTimer = window.setTimeout(step, 400)));
      } catch (e) {
        console.warn('prewarm', id, e);
        this.prewarmTimer = window.setTimeout(step, 400);
      }
    };
    this.prewarmTimer = window.setTimeout(step, 700);
  }

  async go(id: string, fade = true) {
    if (fade) await this.ui.fadeOut(300);
    this.loc?.leave?.();
    this.removeUpdater?.();
    this.selected = null;
    this.setHeld(null);
    // a room built before its furniture has arrived would stay bare: build it, see what it asked
    // for that isn't in yet, fetch just that (first in the queue), and build it again
    if (!this.built[id] && !modelsDone()) {
      missed.clear();
      this.location(id);
      if (missed.size) {
        this.ui.toast(t('ui.loading'));
        const nag = window.setInterval(() => this.ui.toast(t('ui.loading')), 2500);
        await Promise.race([loadNow([...missed]), new Promise((r) => setTimeout(r, 25000))]);
        clearInterval(nag);
        const bare = this.built[id] as Location;
        delete this.built[id];
        this.engine.disposeScene(bare.scene, () => Object.values(this.built).map((b) => b.scene));
      }
    }
    const L = this.location(id);
    // keep only this place and its neighbours in memory: phones (iPhone above all) lose the
    // WebGL context, and with it the whole picture, if too many rooms sit on the GPU at once
    const keep = new Set([id, 'map']);
    // a computer has the memory for the last few rooms too: going back is then instant
    this.recent = [...this.recent.filter((r) => r !== id), id].slice(-6);
    const roomy = !matchMedia('(pointer: coarse)').matches;
    if (roomy) this.recent.forEach((r) => keep.add(r));
    const alive = () => Object.values(this.built).map((b) => b.scene);
    for (const k of Object.keys(this.built)) {
      // rooms of the same building stay together (they share state and set each other up)
      if (keep.has(k) || building(k) === building(id)) continue;
      const sc = this.built[k].scene;
      delete this.built[k];
      this.engine.disposeScene(sc, alive);
    }
    this.loc = L;
    this.retireItems();
    this.applySettings();
    this.save.location = id;
    this.persist();
    // compile while the screen is still black (instant if it was prewarmed)
    // never let a slow or stuck compile keep the screen black
    await Promise.race([this.engine.prewarm(L.scene), new Promise((r) => setTimeout(r, 1500))]);
    this.engine.setScene(L.scene);
    this.viewStack = [];
    this.currentView = L.startView;
    await this.engine.goTo(L.views[L.startView], true);
    this.removeUpdater = L.update ? this.engine.addUpdater(L.update) : null;
    this.uvHotspots(L);
    this.removeMarkers?.();
    for (const it of L.interactions ?? []) it.obj.userData.passThrough = true;
    this.removeMarkers = this.engine.addUpdater(this.markers(L));
    this.ui.setPlace(t(L.nameKey));
    this.ui.showHud(true);
    this.ui.renderInventory(this.save.inventory, this.selected);
    this.updateBack();
    this.updateLisaBadge();
    this.audio.drone(L.drone);
    this.engine.torchFlicker = 0;
    if (L.id === 'map') this.setTorch(false, true);
    else if (this.flag('hasTorch') && L.dark?.() && !this.flag('torchAuto.' + L.id)) {
      this.set('torchAuto.' + L.id);
      this.setTorch(true);
      this.ui.toast(t('ui.torchOn'));
    } else this.setTorch(!!this.flag('torchOn') && L.id !== 'map', true);
    // never start a place behind a black screen, whoever faded it out (and never wait on it: a dialog
    // in enter() must be visible)
    if (fade || !this.ui.fade.classList.contains('off')) await this.ui.fadeIn(fade ? 350 : 600);
    this.schedulePrewarm(L);
    setTimeout(() => this.prepScare(L.id), 800);
    if (L.enter) {
      this.busy = true;
      try {
        await L.enter();
      } finally {
        this.busy = false;
      }
    }
  }

  view(name: string, dur = 0.9) {
    if (!this.loc) return Promise.resolve();
    if (name === this.currentView) return Promise.resolve();
    const v = this.loc.views[name];
    if (!v) return Promise.resolve();
    // build stack from parent chain
    this.viewStack = [];
    let p = v.parent;
    while (p) {
      this.viewStack.unshift(p);
      p = this.loc.views[p].parent;
    }
    this.currentView = name;
    this.updateBack();
    return this.engine.goTo(v, false, dur);
  }

  get viewName() {
    return this.currentView;
  }

  private updateBack() {
    if (!this.loc) return;
    if (this.viewStack.length) this.ui.setBack('‹ ' + t('ui.back'));
    else if (this.loc.id === 'map') this.ui.setBack(null);
    else this.ui.setBack('‹ ' + t('ui.exit'));
  }

  async back() {
    if (this.busy || !this.loc) return;
    if (this.viewStack.length) {
      const prev = this.viewStack[this.viewStack.length - 1];
      await this.view(prev);
      return;
    }
    if (this.loc.canLeave && !this.loc.canLeave()) {
      this.ui.toast(t('ui.cantLeave'));
      return;
    }
    if (this.loc.id !== 'map') this.go(this.loc.exitTo ?? 'map');
  }

  private itemTap(id: string) {
    if (this.busy) return;
    if (this.selected === id) {
      // second tap: examine
      this.selected = null;
      this.ui.renderInventory(this.save.inventory, null);
      this.examine(id);
      return;
    }
    this.selected = id;
    this.audio.sfx('click');
    this.ui.renderInventory(this.save.inventory, id);
  }

  examiners: Record<string, () => void | Promise<void>> = {};
  private async examine(id: string) {
    const ex = this.examiners[id];
    this.busy = true;
    try {
      if (ex) await ex();
      else await this.say(`item.${id}.desc`);
    } finally {
      this.busy = false;
    }
  }

  deselect() {
    this.selected = null;
    this.ui.renderInventory(this.save.inventory, null);
  }

  private async handleTap(hits: THREE.Intersection[]) {
    if (this.busy || !this.loc) return;
    let hs: Hotspot | undefined;
    let fallback: Hotspot | undefined;
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      let found: Hotspot | undefined;
      let pass = false;
      while (o) {
        if (!found) found = this.loc.hotspots.find((x) => x.obj === o && (!x.when || x.when()));
        if (o.userData.passThrough) pass = true;
        o = o.parent;
      }
      if (found) {
        if (!found.lowPriority) {
          hs = found;
          break;
        }
        fallback = fallback ?? found;
        continue;
      }
      // first solid, non-hit object blocks what is behind it (unless it is see-through furniture)
      if (!h.object.userData.hit && !pass) break;
    }
    hs = hs ?? fallback;
    if (!hs) {
      if (this.selected) this.deselect();
      return;
    }
    const item = this.selected;
    this.busy = true;
    try {
      if (hs.view && hs.view !== this.currentView && !item) {
        await this.view(hs.view);
      } else {
        await hs.tap(item);
      }
    } finally {
      this.busy = false;
    }
  }

  /** Default answer when an item does nothing here. */
  async nope() {
    this.audio.sfx('wrong');
    this.deselect();
    const keys = ['nope.1', 'nope.2', 'nope.3'];
    await this.say(keys[Math.floor(Math.random() * keys.length)]);
  }

  // ---------------- direct manipulation ----------------
  /** something held in the hand (not in the apron), e.g. a cloth */
  held: string | null = null;
  setHeld(id: string | null) {
    this.held = id;
    this.ui.setHeld(id ? t(`held.${id}`) : null);
  }

  private dragHandler() {
    let cur: Interaction | null = null;
    let startPos: THREE.Vector3 | null = null;
    let offset = new THREE.Vector3();
    let lastAngle = 0;
    const tmp = new THREE.Vector3();
    const screenOf = (p: THREE.Vector3) => {
      const v = p.clone().project(this.engine.camera);
      return [(v.x + 1) / 2 * window.innerWidth, (1 - v.y) / 2 * window.innerHeight];
    };
    const find = (hits: THREE.Intersection[]) => {
      const list = this.loc?.interactions ?? [];
      for (const h of hits) {
        let o: THREE.Object3D | null = h.object;
        while (o) {
          const it = list.find((x) => x.obj === o && (!x.when || x.when()));
          if (it) return { it, hit: h };
          o = o.parent;
        }
        if (!h.object.userData.hit) break;
      }
      return null;
    };
    return {
      start: (hits: THREE.Intersection[], ray: THREE.Ray, x: number, y: number) => {
        if (this.busy || !this.loc || this.ui.modal.classList.contains('on') || this.ui.dialog.classList.contains('on')) return false;
        // with an item in hand, a touch means "use it here", never "pick this up and move it"
        if (this.selected) return false;
        const f = find(hits);
        if (!f) return false;
        cur = f.it;
        if (cur.kind === 'drag') {
          startPos = cur.obj.position.clone();
          const p = ray.intersectPlane(cur.plane, tmp);
          const wp = cur.obj.getWorldPosition(new THREE.Vector3());
          offset = p ? wp.sub(p) : new THREE.Vector3();
          cur.onStart?.();
        } else if (cur.kind === 'rub') {
          if (f.hit.uv) cur.onRub(f.hit.uv, f.hit.point);
        } else {
          const [cx, cy] = screenOf(cur.center);
          // a touch right on the hub has no angle yet: take it from the first real move
          lastAngle = Math.hypot(x - cx, y - cy) < 14 ? NaN : Math.atan2(y - cy, x - cx);
        }
        return true;
      },
      move: (ray: THREE.Ray, x: number, y: number, hits: () => THREE.Intersection[]) => {
        if (!cur) return;
        if (cur.kind === 'drag') {
          startPos = cur.obj.position.clone();
          const p = ray.intersectPlane(cur.plane, tmp);
          if (!p) return;
          const target = p.add(offset);
          cur.obj.parent ? cur.obj.position.copy(cur.obj.parent.worldToLocal(target.clone())) : cur.obj.position.copy(target);
          cur.onMove?.(target);
        } else if (cur.kind === 'rub') {
          for (const h of hits()) {
            let o: THREE.Object3D | null = h.object;
            let on = false;
            while (o) {
              if (o === cur.obj) on = true;
              o = o.parent;
            }
            if (on && h.uv) {
              cur.onRub(h.uv, h.point);
              break;
            }
            if (!h.object.userData.hit) break;
          }
        } else {
          const [cx, cy] = screenOf(cur.center);
          const a = Math.atan2(y - cy, x - cx);
          // too close to the hub the angle is noise: just follow it, don't turn
          if (Math.hypot(x - cx, y - cy) < 14 || Number.isNaN(lastAngle)) {
            lastAngle = Math.hypot(x - cx, y - cy) < 14 ? NaN : a;
            return;
          }
          let d = a - lastAngle;
          if (d > Math.PI) d -= Math.PI * 2;
          if (d < -Math.PI) d += Math.PI * 2;
          lastAngle = a;
          cur.onTurn(d); // clockwise on screen = positive
        }
      },
      end: (ray: THREE.Ray, _x?: number, _y?: number, tap?: boolean) => {
        const it = cur;
        cur = null;
        if (!it) return;
        // only a touch, not a move: put it back where it was and let the tap be a tap
        if (tap && it.kind === 'drag') {
          if (startPos) it.obj.position.copy(startPos);
          return;
        }
        // a dial that was only touched, not turned: nothing to do, let the tap describe it
        if (tap && it.kind === 'dial') return;
        const run = async () => {
          this.busy = true;
          try {
            if (it.kind === 'drag') {
              const p = it.obj.getWorldPosition(new THREE.Vector3());
              await it.onEnd(p);
            } else await it.onEnd?.();
          } finally {
            this.busy = false;
          }
        };
        void ray;
        run();
      },
    };
  }

  /** 0..1: how much the torch is pointing at this object (for writing that only shows in its light). */
  /** how squarely the camera looks at something (1 = dead centre), torch or not */
  lookingAt(obj: THREE.Object3D, maxDist = 4.5) {
    const on = this.engine.torchOn;
    this.engine.torchOn = true;
    try {
      return this.torchOn(obj, maxDist);
    } finally {
      this.engine.torchOn = on;
    }
  }
  torchOn(obj: THREE.Object3D, maxDist = 4.5) {
    if (!this.engine.torchOn) return 0;
    const cam = this.engine.camera;
    const p = obj.getWorldPosition(new THREE.Vector3());
    const c = cam.getWorldPosition(new THREE.Vector3());
    const dir = p.clone().sub(c);
    const dist = dir.length();
    if (dist > maxDist) return 0;
    const fwd = new THREE.Vector3(0, -0.03, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion()));
    const ang = fwd.angleTo(dir.normalize());
    return THREE.MathUtils.clamp(1 - (ang - 0.12) / 0.22, 0, 1);
  }

  // ---------------- torch ----------------
  setTorch(on: boolean, silent = false) {
    const has = !!this.flag('hasTorch');
    on = on && has && this.loc?.id !== 'map';
    if (!silent && on !== this.engine.torchOn) this.audio.sfx('switch');
    this.engine.torchOn = on;
    this.engine.torch.color.set(0xfff4e0);
    if (this.loc?.id !== 'map') this.save.flags.torchOn = on;
    this.ui.setTorch(has && this.loc?.id !== 'map', on, false);
  }
  toggleTorch() {
    if (this.busy && !this.engine.torchOn) return;
    this.setTorch(!this.engine.torchOn);
    this.persist();
  }

  // ---------------- scares ----------------
  /**
   * photo: the close-up for THIS scare (each one has its own, so none repeats); without one,
   * the character itself lunges at the camera.
   */
  async scare(kind: 'barber' | 'bruno' | 'ada' | 'clara', ms = 650, photo?: string) {
    this.audio.stinger();
    this.engine.shake(0.08, 0.6);
    if (this.settings.reducedScares || this.settings.noFlash) {
      await this.ui.fadeOut(200);
      await new Promise((r) => setTimeout(r, 400));
      await this.ui.fadeIn(400);
      return;
    }
    // a real close-up photo, when one ships with the game, beats the puppets
    // 'key#close': the same face, much closer (the eyes), for a second scare in the same place
    const [pKey, variant] = (photo ?? '').split('#');
    const shot = pKey ? photoImage(pKey) : null;
    if (shot) {
      const cv = document.createElement('canvas');
      cv.width = 1024;
      cv.height = 576;
      const c = cv.getContext('2d')!;
      const close = variant === 'close';
      const k = Math.max(cv.width / shot.width, cv.height / shot.height) * (close ? 1.9 : 1.08);
      const w = shot.width * k, h = shot.height * k;
      // soft, like everything else in the world: blurred, washed in fog, dark at the edges
      c.filter = 'blur(3.5px) grayscale(1) contrast(1.15) brightness(0.8)';
      c.drawImage(shot, (cv.width - w) / 2, (cv.height - h) / 2 + (close ? h * 0.12 : -h * 0.04), w, h);
      c.filter = 'none';
      const haze = c.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * 0.15, cv.width / 2, cv.height / 2, cv.width * 0.6);
      haze.addColorStop(0, 'rgba(200,200,196,0.10)');
      haze.addColorStop(0.6, 'rgba(160,160,156,0.18)');
      haze.addColorStop(1, 'rgba(0,0,0,0.85)');
      c.fillStyle = haze;
      c.fillRect(0, 0, cv.width, cv.height);
      // film grain, like the rest of the world
      const img = c.getImageData(0, 0, cv.width, cv.height);
      const px = img.data;
      for (let i = 0; i < px.length; i += 4) {
        const n = (Math.random() - 0.5) * 38;
        px[i] += n;
        px[i + 1] += n;
        px[i + 2] += n;
      }
      c.putImageData(img, 0, 0);
      cv.className = 'photo';
      this.audio.rec(Math.random() < 0.5 ? 'demonlaugh' : 'evillaugh', { gain: 0.7, dur: 1.6 });
      await this.ui.showScare(cv, ms);
      return;
    }
    if (realCharacters()) return this.scare3d(kind, ms);
    const cv = document.createElement('canvas');
    drawScareFace(cv, kind);
    await this.ui.showScare(cv, ms);
  }

  // ---------------- the quieter kinds of fear ----------------
  /**
   * Out of the corner of your eye: one of the townspeople (a photo figure) standing a little way
   * off to one side, for a moment. A whisper, the light stutters, the torch dies, and they're gone.
   */
  async glimpse(figure: string, o: { side?: number; dist?: number; ms?: number } = {}) {
    const scene = this.engine.scene;
    const cam = this.engine.camera;
    const reduced = !!this.settings.reducedScares;
    this.audio.hush(3);
    if (reduced) {
      this.audio.rec('ghostwhisper', { gain: 0.5, dur: 2 });
      return new Promise((r) => setTimeout(r, 900));
    }
    const pos = cam.getWorldPosition(new THREE.Vector3());
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion()));
    fwd.y = 0;
    fwd.normalize();
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const side = o.side ?? (Math.random() < 0.5 ? -1 : 1);
    const f = figureGhost(figure, 1.7);
    // stand them in the room, never inside a wall: as far as 1.5 m, short of whatever is in the way
    const dir = fwd.clone().multiplyScalar(2).addScaledVector(right, side).normalize();
    const ray = new THREE.Raycaster(new THREE.Vector3(pos.x, 1.0, pos.z), dir, 0.1, 4);
    const hit = ray.intersectObjects(scene.children, true).find((h) => (h.object as THREE.Mesh).isMesh && h.object.visible && !h.object.userData.hit && !h.object.userData.noPick);
    const d = Math.max(0.6, Math.min(o.dist ?? 1.5, (hit?.distance ?? 4) - 0.35));
    f.group.position.set(pos.x, 0, pos.z).addScaledVector(dir, d);
    f.group.position.y = 0;
    f.group.traverse((x) => (x.userData.noPick = true));
    scene.add(f.group);
    const stop = this.engine.addUpdater((dt, t) => f.update(dt, t, cam));
    this.audio.rec('ghostwhisper', { gain: 0.65, dur: 2.2 });
    this.audio.sfx('breath');
    this.setFlicker(true, 0.7);
    for (let i = 0; i <= 8; i++) {
      f.setOpacity((i / 8) * 0.8);
      await new Promise((r) => setTimeout(r, 35));
    }
    await new Promise((r) => setTimeout(r, o.ms ?? 900));
    // the torch dies for a beat; when it comes back, there's nobody
    this.engine.torchFlicker = 1;
    this.audio.sfx('heart');
    this.engine.shake(0.03, 0.4);
    await new Promise((r) => setTimeout(r, 260));
    f.setOpacity(0);
    scene.remove(f.group);
    stop();
    await new Promise((r) => setTimeout(r, 300));
    this.engine.torchFlicker = 0;
    this.setFlicker(false);
  }

  /**
   * A memory coming back, too fast: for an instant the screen is an old photo, burnt white,
   * a ringing in the ears, a heartbeat. Then the room again.
   */
  async memoryFlash(photo: string, ms = 700) {
    this.audio.sfx('whistle');
    this.audio.sfx('heart');
    if (this.settings.reducedScares || this.settings.noFlash) return new Promise((r) => setTimeout(r, 500));
    const shot = photoImage(photo);
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 576;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#f4f1ea';
    c.fillRect(0, 0, cv.width, cv.height);
    if (shot) {
      const k = Math.max(cv.width / shot.width, cv.height / shot.height);
      c.filter = 'blur(2.5px) grayscale(1) contrast(1.4) brightness(1.45)';
      c.drawImage(shot, (cv.width - shot.width * k) / 2, (cv.height - shot.height * k) / 2, shot.width * k, shot.height * k);
      c.filter = 'none';
    }
    // burnt at the edges, like film caught in the projector
    const burn = c.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * 0.25, cv.width / 2, cv.height / 2, cv.width * 0.62);
    burn.addColorStop(0, 'rgba(255,255,255,0)');
    burn.addColorStop(0.7, 'rgba(60,40,30,0.35)');
    burn.addColorStop(1, 'rgba(0,0,0,0.95)');
    c.fillStyle = burn;
    c.fillRect(0, 0, cv.width, cv.height);
    cv.className = 'memflash';
    await this.ui.showScare(cv, ms);
  }

  /** No picture at all: the light dies, something slams, your heart. For when the ghost is already there. */
  async shock() {
    this.audio.stinger();
    this.engine.shake(0.06, 0.5);
    this.engine.torchFlicker = 1;
    this.setFlicker(true, 1);
    await new Promise((r) => setTimeout(r, 450));
    this.engine.torchFlicker = 0;
    this.setFlicker(false);
  }

  /** A clue you act out with the phone: blow, shout, shake. */
  physical(kind: 'blow' | 'shout' | 'shake' | 'flip' | 'facedown' | 'jump' | 'silence', textKey: string) {
    return this.ui.sensor(kind, t('ui.sensor.' + kind), t(textKey), this.settings.sensors ?? true);
  }

  /** The real thing: the character itself lunges at the camera, lit from below, face filling the screen. */
  private scareChars: Partial<Record<'barber' | 'bruno' | 'ada' | 'clara', Character & { setOpacity?: (v: number) => void }>> = {};
  private scareChar(kind: 'barber' | 'bruno' | 'ada' | 'clara') {
    let c = this.scareChars[kind];
    if (!c) {
      c = kind === 'barber' ? createBarberGhost(true) : kind === 'bruno' ? createBruno() : kind === 'clara' ? createClara() : createAdaGhost(true);
      c.group.traverse((o) => {
        o.userData.noPick = true;
        // the scare version of the face: black holes, veins, a mouth hanging open
        if (o.userData.faceU) o.userData.faceU.uScare.value = 1;
        const m = o as THREE.Mesh;
        if (kind !== 'bruno' && m.isMesh && /^Eyes$/i.test(m.name)) m.visible = false;
      });
      this.scareChars[kind] = c;
    }
    return c;
  }
  /** Build the jumpscare figure for this place and compile it with the room's lights, so it can strike without a stall. */
  private async prepScare(id: string) {
    const kind = id.startsWith('barbiere') || id === 'radio_terrazzo' ? 'barber' : id.startsWith('mac') ? 'bruno' : id.startsWith('ada') ? 'ada' : id.startsWith('ora') ? 'clara' : null;
    if (!kind || !realCharacters() || this.settings.reducedScares) return;
    const c = this.scareChar(kind);
    const scene = this.engine.scene;
    if (scene.userData['scareWarm' + kind]) return;
    scene.userData['scareWarm' + kind] = true;
    c.setOpacity?.(1);
    c.group.visible = true;
    c.group.position.set(0, -50, 0);
    const under = new THREE.SpotLight(0xffffff, 0, 3, 0.7, 0.3, 1.2);
    const fill = new THREE.PointLight(0xdde6ff, 0, 2.5, 2);
    scene.add(c.group, under, under.target, fill);
    try {
      const r = this.engine.renderer as THREE.WebGLRenderer & { compileAsync?: (s: THREE.Object3D, c: THREE.Camera) => Promise<unknown> };
      if (r.compileAsync) {
        scene.userData.compiling = (scene.userData.compiling ?? 0) + 1;
        await r.compileAsync(scene, this.engine.camera).finally(() => scene.userData.compiling--);
      }
    } catch {
      /* compiles on first sight instead */
    }
    scene.remove(c.group, under, under.target, fill);
  }
  private removeMarkers: (() => void) | null = null;
  private markerLayer: HTMLElement | null = null;
  /**
   * Black and white swallows small things. A soft pulsing ring marks everything you can tap
   * (not the big furniture boxes), so nothing important gets lost in the dark. Can be turned off.
   * They are drawn over the canvas (not in 3D), so the torch, the bloom and a white clock face
   * can never wash them out.
   */
  private markers(L: Location) {
    if (!this.markerLayer) {
      this.markerLayer = document.createElement('div');
      this.markerLayer.id = 'markers';
      (this.engine.renderer.domElement.parentElement ?? document.body).appendChild(this.markerLayer);
    }
    const layer = this.markerLayer;
    type Mk = { h: Hotspot; el: HTMLElement; ph: number; exit: boolean | (() => boolean) };
    let list = L.scene.userData.markers as Mk[] | undefined;
    if (!list) {
      list = [];
      for (const h of L.hotspots) {
        // a way out: an arrow pointing the way in (down for trapdoors, stairs down and crypts)
        const exit = L.id === 'map' ? false : h.exit ?? /\.go\(|\.back\(\)/.test(h.tap.toString());
        if (h.lowPriority && !exit && !h.marker) continue;
        const el = document.createElement('div');
        el.className = 'hsm';
        // exit arrows take taps themselves: they lead straight through the door they point at
        // (tapping the hotspot under them would first zoom in on the door, which felt like a dead tap)
        el.onclick = async () => {
          if (!(el.classList.contains('edge') || el.classList.contains('exit')) || this.busy || this.loc !== L) return;
          this.busy = true;
          try {
            await h.tap(null);
          } finally {
            this.busy = false;
          }
        };
        el.dataset.dir = /trap|crypt|cellar|hatchDown|^down$/i.test(h.id) ? 'down' : 'up';
        list.push({ h, el, ph: Math.random() * 6, exit });
      }
      L.scene.userData.markers = list;
    }
    layer.replaceChildren(...list.map((m) => m.el));
    const v = new THREE.Vector3();
    const items = list;
    const cam = this.engine.camera;
    const canvas = this.engine.renderer.domElement;
    return (_dt: number, time: number) => {
      const on = (this.settings.markers ?? true) && !this.busy && this.loc === L;
      const w = canvas.clientWidth, hh = canvas.clientHeight;
      for (const m of items) {
        const isExit = typeof m.exit === 'function' ? m.exit() : m.exit;
        let show = on && (m.h.obj.visible !== false || !!m.h.marker) && (m.h.when ? m.h.when() : true) && (isExit || !m.h.lowPriority || !!m.h.marker?.());
        let edge = 0;
        if (show) {
          m.h.obj.getWorldPosition(v);
          v.project(cam);
          const inside = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
          // a way out just off the side of a narrow (portrait) screen: an arrow on the edge, pointing to it
          if (!inside && isExit && v.z < 1 && Math.abs(v.y) < 1.2 && L.id !== 'map') edge = v.x < 0 ? -1 : 1;
          show = inside || edge !== 0;
          if (show) {
            const x = edge ? (edge < 0 ? 26 : w - 26) : ((v.x + 1) / 2) * w;
            const y = Math.min(Math.max(((1 - v.y) / 2) * hh, 70), hh - 70);
            m.el.style.transform = `translate(${x}px, ${y}px)` + (edge ? ` rotate(${edge * 90}deg)` : '');
          }
        }
        m.el.classList.toggle('edge', edge !== 0);
        m.el.style.display = show ? 'block' : 'none';
        if (show) {
          m.el.classList.toggle('exit', isExit);
          m.el.style.opacity = String(0.7 + 0.25 * Math.sin(time * 2.2 + m.ph));
        }
      }
    };
  }

  private async scare3d(kind: 'barber' | 'bruno' | 'ada' | 'clara', ms: number) {
    const c = this.scareChar(kind);
    const cam = this.engine.camera;
    const scene = this.engine.scene;
    const camPos = cam.getWorldPosition(new THREE.Vector3());
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion()));
    fwd.y = 0;
    fwd.normalize();
    c.group.position.set(0, 0, 0);
    c.group.rotation.set(0, 0, 0);
    c.group.updateMatrixWorld(true);
    const headOff = c.head.getWorldPosition(new THREE.Vector3());
    c.setOpacity?.(1);
    c.setEyes(true);
    c.group.visible = true;
    scene.add(c.group);
    // light from below, white and hard, like a torch held under the chin
    const under = new THREE.SpotLight(0xffffff, kind === 'barber' ? 1.6 : 3, 3, 0.7, 0.3, 1.2);
    const fill = new THREE.PointLight(0xdde6ff, 0.4, 2.5, 2);
    scene.add(under, under.target, fill);
    const place = (dist: number, t: number) => {
      const head = camPos.clone().addScaledVector(fwd, dist);
      head.y = camPos.y - 0.02 + Math.sin(t * 40) * 0.004;
      c!.group.position.copy(head).sub(headOff);
      c!.group.rotation.set(0, Math.atan2(camPos.x - c!.group.position.x, camPos.z - c!.group.position.z), 0);
      // the head tilts, wrong
      c!.head.rotation.z += Math.sin(t * 23) * 0.004;
      under.position.copy(head).add(new THREE.Vector3(0, -0.55, 0)).addScaledVector(fwd, -0.25);
      under.target.position.copy(head);
      fill.position.copy(head).addScaledVector(fwd, -0.4);
    };
    // let the first frame with it render (any shader compile happens here) before the clock starts
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const t0 = performance.now();
    const total = Math.max(ms, 600);
    this.engine.flickerAmt = 1;
    await new Promise<void>((res) => {
      const step = () => {
        const k = (performance.now() - t0) / total;
        // rushes in from 1.6 m to a hand's breadth in the first fifth, then hangs there, twitching
        const e = Math.min(k / 0.2, 1);
        const dist = 1.6 - (1.6 - 0.32) * (1 - Math.pow(1 - e, 3));
        place(dist, k);
        c!.update(0.016, performance.now() / 1000, cam);
        if (k < 1) requestAnimationFrame(step);
        else res();
      };
      step();
    });
    this.engine.flickerAmt = 0;
    scene.remove(c.group, under, under.target, fill);
    c.setEyes(false);
    await this.ui.fadeOut(80);
    await this.ui.fadeIn(250);
  }


  setFlicker(on: boolean, amt = 1) {
    this.engine.flickerAmt = on && !this.settings.noFlash ? amt : 0;
  }

  // ---------------- panels ----------------
  openDiary() {
    if (this.busy) return;
    const pages = this.save.diary.map((id, i) => ({
      text: `${i + 1}. ${t(`diary.${id}.title`)}`,
      onClick: () => {
        this.ui.closeModal();
        this.audio.sfx('paper');
        this.ui.doc(t(`diary.${id}.title`), t(`diary.${id}.text`), true).then(() => this.openDiary());
      },
    }));
    this.ui.list(t('ui.diary'), pages, t('ui.diaryEmpty'));
  }

  openNotebook() {
    if (this.busy) return;
    this.ui.list(
      t('ui.notebook'),
      this.save.notebook.map((k) => ({ text: '— ' + t(k) })),
      t('ui.notebookEmpty'),
    );
  }

  hintsLeft(): number | null {
    if (this.settings.unlimitedHints) return null;
    const id = this.loc?.id ?? 'map';
    return Math.max(0, HINTS_PER_LOCATION - (this.save.hintsUsed[id] ?? 0));
  }

  updateLisaBadge() {
    this.ui.btnLisa.style.display = this.flag('metLisa') ? '' : 'none';
    this.ui.setLisaBadge(this.hintsLeft());
  }

  async askLisa() {
    if (this.busy || !this.loc) return;
    if (!this.flag('metLisa')) {
      this.ui.toast(t('hint.notYet'));
      return;
    }
    const left = this.hintsLeft();
    if (left === 0) {
      await this.say('hint.none', 'narr');
      return;
    }
    const key = this.loc.hint?.() ?? 'hint.generic';
    this.audio.sfx('whisper');
    if (left !== null) {
      this.save.hintsUsed[this.loc.id] = (this.save.hintsUsed[this.loc.id] ?? 0) + 1;
      this.persist();
    }
    this.updateLisaBadge();
    this.busy = true;
    try {
      await this.say([{ who: 'lisa', key }]);
    } finally {
      this.busy = false;
    }
  }

  private restartArmed = false;
  openSettings() {
    if (this.busy) return;
    const s = this.save.settings;
    const yesNo = (v: boolean, set: (v: boolean) => void) => [
      { label: t('ui.on'), on: v, set: () => { set(true); this.applySettings(); this.persist(); this.openSettings(); } },
      { label: t('ui.off'), on: !v, set: () => { set(false); this.applySettings(); this.persist(); this.openSettings(); } },
    ];
    this.ui.settings([
      {
        label: t('ui.language'),
        value: '',
        options: (['it', 'en'] as Lang[]).map((l) => ({
          label: l.toUpperCase(),
          on: getLang() === l,
          set: () => {
            setLang(l);
            this.save.lang = l;
            this.persist();
            this.ui.refreshStatic();
            if (this.loc) this.ui.setPlace(t(this.loc.nameKey));
            this.refreshTexts();
            this.openSettings();
          },
        })),
      },
      {
        label: t('ui.volume'),
        value: '',
        options: [0, 0.4, 0.8].map((v) => ({
          label: v === 0 ? t('ui.off') : v === 0.4 ? '50%' : '100%',
          on: s.volume === v,
          set: () => { s.volume = v; this.applySettings(); this.persist(); this.openSettings(); },
        })),
      },
      {
        label: t('ui.markers'),
        value: '',
        options: [true, false].map((v) => ({
          label: t(v ? 'ui.on' : 'ui.off'),
          on: (s.markers ?? true) === v,
          set: () => { s.markers = v; this.persist(); this.openSettings(); },
        })),
      },
      {
        label: t('ui.sensors'),
        value: '',
        options: [true, false].map((v) => ({
          label: t(v ? 'ui.on' : 'ui.off'),
          on: (s.sensors ?? true) === v,
          set: () => { s.sensors = v; this.persist(); this.openSettings(); },
        })),
      },
      {
        label: t('ui.brightness'),
        value: '',
        options: [0, 1, 2].map((v) => ({
          label: t(`ui.br.${v}`),
          on: (s.brightness ?? 1) === v,
          set: () => { s.brightness = v; this.applySettings(); this.persist(); this.openSettings(); },
        })),
      },
      {
        label: t('ui.textSize'),
        value: '',
        options: [0, 1, 2].map((v) => ({
          label: t(`ui.ts.${v}`),
          on: (s.textSize ?? 1) === v,
          set: () => { s.textSize = v; this.applySettings(); this.persist(); this.refreshTexts(); this.openSettings(); },
        })),
      },
      {
        label: t('ui.quality'),
        value: '',
        options: (['high', 'medium', 'low'] as const).map((q) => ({
          label: t(`ui.q.${q}`),
          on: s.quality === q,
          set: () => { s.quality = q; this.applySettings(); this.persist(); this.refreshTexts(); this.openSettings(); },
        })),
      },
      { label: t('ui.reducedScares'), value: '', options: yesNo(s.reducedScares, (v) => (s.reducedScares = v)) },
      { label: t('ui.noFlash'), value: '', options: yesNo(s.noFlash, (v) => { s.noFlash = v; if (v) this.engine.flickerAmt = 0; }) },
      { label: t('ui.color'), value: '', options: yesNo(s.color, (v) => (s.color = v)) },
      { label: t('ui.unlimitedHints'), value: '', options: yesNo(s.unlimitedHints, (v) => (s.unlimitedHints = v)) },
      { label: t('ui.credits'), value: '›', action: () => { void this.ui.doc(t('ui.credits'), t('ui.creditsText'), false); } },
      {
        label: t('ui.restart'),
        value: this.restartArmed ? t('ui.restartConfirm') : t('ui.restartBtn'),
        action: () => {
          if (this.restartArmed) {
            clearSave();
            location.reload();
            return;
          }
          this.restartArmed = true;
          this.openSettings();
        },
      },
    ]);
  }

  /** Locations register here to rebuild 3D text (signs) when the language changes. */
  textRefreshers: (() => void)[] = [];
  refreshTexts() {
    // signs are baked in textures: simplest is to rebuild locations lazily
    const current = this.loc?.id;
    this.built = {};
    if (current) {
      const v = this.currentView;
      this.go(current, false).then(() => this.view(v, 0.01));
    }
  }
}

