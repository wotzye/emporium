/**
 * PHOTO MODE (?foto, only while TEST_MODE is on) — the game as a film set.
 * Builds any location straight from its factory (no dialogs, no scares, no save touched), puts the
 * camera on one of its views and saves a 1920×1080 PNG: the starting point for the painted
 * pictures of the online escape rooms (see IMMAGINI.md in emporium-online).
 *
 * Drag on the picture to adjust the framing, then "Blocca inquadratura" (the engine slowly pulls
 * the camera back otherwise); the dashed box is what ends up in the file.
 */
import * as THREE from 'three';
import type { Game, Location } from './game';

type Factory = (g: Game) => Location;

const W = 1920;
const H = 1080;

export async function photoMode(game: Game, factories: Record<string, Factory>, ready: Promise<unknown>) {
  await ready;
  const engine = game.engine;
  engine.torchOn = false;

  // ---------------- the panel ----------------
  const css = document.createElement('style');
  css.textContent = `
    #foto { position: fixed; top: 8px; right: 8px; z-index: 200; width: 300px; max-height: calc(100vh - 16px); overflow: auto;
      background: rgba(12,11,10,.92); color: #e8e0cf; font: 13px system-ui, sans-serif; border: 1px solid #444; border-radius: 8px; padding: 12px; }
    #foto h3 { margin: 0 0 8px; font-size: 14px; }
    #foto label { display: block; margin: 8px 0 3px; color: #aaa; }
    #foto select, #foto input[type=text] { width: 100%; background: #1d1b18; color: #eee; border: 1px solid #555; border-radius: 4px; padding: 5px; }
    #foto button { margin: 8px 6px 0 0; background: #2a2620; color: #eee; border: 1px solid #666; border-radius: 4px; padding: 6px 10px; cursor: pointer; }
    #foto button.main { background: #d9a24a; color: #1a1207; border-color: #d9a24a; font-weight: bold; }
    #foto .row { display: flex; gap: 8px; align-items: center; margin-top: 6px; }
    #foto code { display: block; white-space: pre-wrap; font-size: 11px; color: #bbb; margin-top: 8px; user-select: all; }
    #fotoGuide { position: fixed; z-index: 150; pointer-events: none; border: 2px dashed rgba(217,162,74,.9); box-shadow: 0 0 0 4000px rgba(0,0,0,.35); }
  `;
  document.head.append(css);
  const guide = document.createElement('div');
  guide.id = 'fotoGuide';
  document.body.append(guide);
  const placeGuide = () => {
    const h = window.innerHeight, w = (h * W) / H;
    Object.assign(guide.style, { height: `${h}px`, width: `${w}px`, top: '0px', left: `${(window.innerWidth - w) / 2}px` });
  };
  placeGuide();
  window.addEventListener('resize', placeGuide);

  const box = document.createElement('div');
  box.id = 'foto';
  const ids = Object.keys(factories).sort();
  box.innerHTML = `
    <h3>Modalità foto · 1920×1080</h3>
    <label>Luogo</label><select id="fLoc">${ids.map((i) => `<option ${i === 'radio_negozio' ? 'selected' : ''}>${i}</option>`).join('')}</select>
    <label>Inquadratura</label><select id="fView"></select>
    <label>Flag di gioco (separati da virgola, es. rl.power)</label><input type="text" id="fFlags" value="rl.power">
    <div class="row"><input type="checkbox" id="fFilm"><span>Filtro pellicola (bianco e nero)</span></div>
    <label>Esposizione <span id="fExpV"></span></label><input type="range" id="fExp" min="0.4" max="4" step="0.1" value="1.6" style="width:100%">
    <div class="row"><input type="checkbox" id="fTorch"><span>Torcia accesa</span></div>
    <button id="fBuild">Ricarica luogo</button>
    <button id="fLock">Blocca inquadratura</button>
    <button id="fShot" class="main">Salva PNG</button>
    <button id="fAll">Salva tutte le inquadrature</button>
    <button id="fHide">Nascondi pannello (H)</button>
    <code id="fCam"></code>`;
  document.body.append(box);
  const $ = <T extends HTMLElement>(id: string) => box.querySelector<T>('#' + id)!;

  let loc: Location | null = null;
  let stopUpdate: (() => void) | null = null;

  const film = () => $<HTMLInputElement>('fFilm').checked;
  const applyLook = () => {
    engine.film.enabled = film();
    const e = Number($<HTMLInputElement>('fExp').value);
    engine.renderer.toneMappingExposure = e;
    $('fExpV').textContent = e.toFixed(1);
    engine.torchOn = $<HTMLInputElement>('fTorch').checked;
  };
  for (const id of ['fFilm', 'fExp', 'fTorch']) $(id).addEventListener('input', applyLook);

  async function build() {
    const id = $<HTMLSelectElement>('fLoc').value;
    // flags only in memory: the player's save on this device is never written
    const flags: Record<string, boolean> = {};
    for (const f of $<HTMLInputElement>('fFlags').value.split(',').map((s) => s.trim()).filter(Boolean)) flags[f] = true;
    Object.assign(game.save.flags, flags);
    const old = loc;
    stopUpdate?.();
    loc = factories[id](game);
    engine.setScene(loc.scene);
    await engine.prewarm(loc.scene);
    const views = Object.keys(loc.views);
    $<HTMLSelectElement>('fView').innerHTML = views.map((v) => `<option ${v === loc!.startView ? 'selected' : ''}>${v}</option>`).join('');
    await setView();
    const l = loc;
    stopUpdate = engine.addUpdater((dt, t) => l.update?.(dt, t));
    if (old && old !== loc) engine.disposeScene(old.scene);
    applyLook();
    // the game starts behind a black fade that only game.go() lifts: lift it here
    void game.ui.fadeIn(300);
  }

  async function setView() {
    if (!loc) return;
    await engine.goTo(loc.views[$<HTMLSelectElement>('fView').value], true);
  }

  /** render once at 1920×1080 and download it */
  async function shoot(name: string) {
    const r = engine.renderer;
    const ratio = r.getPixelRatio();
    r.setPixelRatio(1);
    r.setSize(W, H, false);
    engine.composer.setPixelRatio(1);
    engine.composer.setSize(W, H);
    engine.camera.aspect = W / H;
    engine.camera.updateProjectionMatrix();
    engine.film.uniforms.resolution.value.set(W, H);
    engine.composer.render();
    const blob = await new Promise<Blob | null>((res) => r.domElement.toBlob(res, 'image/png'));
    r.setPixelRatio(ratio);
    engine.composer.setPixelRatio(ratio);
    engine.resize();
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // the engine slowly pulls a dragged camera back to its view: make the current framing the view
  $('fLock').addEventListener('click', () => {
    const c = engine.camera, d = new THREE.Vector3();
    c.getWorldDirection(d);
    const look = c.position.clone().addScaledVector(d, 2);
    void engine.goTo({ pos: [c.position.x, c.position.y, c.position.z], look: [look.x, look.y, look.z], fov: c.fov, yaw: 28, pitch: 16 }, true);
  });
  $('fLoc').addEventListener('change', build);
  $('fView').addEventListener('change', setView);
  $('fBuild').addEventListener('click', build);
  // encoding a 1920×1080 PNG takes several seconds: say so, or it looks like nothing happened
  const busy = async (btn: HTMLButtonElement, job: () => Promise<void>) => {
    if (btn.disabled) return;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Salvataggio… (qualche secondo)';
    try { await job(); } finally { btn.disabled = false; btn.textContent = label; }
  };
  $('fShot').addEventListener('click', () => busy($<HTMLButtonElement>('fShot'), () => shoot(`${$<HTMLSelectElement>('fLoc').value}_${$<HTMLSelectElement>('fView').value}`)));
  $('fAll').addEventListener('click', () => busy($<HTMLButtonElement>('fAll'), async () => {
    if (!loc) return;
    const sel = $<HTMLSelectElement>('fView');
    for (const v of Object.keys(loc.views)) {
      sel.value = v;
      await setView();
      await new Promise((r) => setTimeout(r, 400)); // let shadows and AO settle
      await shoot(`${$<HTMLSelectElement>('fLoc').value}_${v}`);
    }
  }));
  const toggle = () => {
    box.style.display = box.style.display === 'none' ? '' : 'none';
    guide.style.display = box.style.display;
  };
  $('fHide').addEventListener('click', toggle);
  window.addEventListener('keydown', (e) => { if (e.key === 'h' || e.key === 'H') toggle(); });

  // where the camera is now (after dragging), ready to paste as a new view in a location file
  const dir = new THREE.Vector3();
  const r2 = (n: number) => Math.round(n * 100) / 100;
  setInterval(() => {
    const c = engine.camera;
    c.getWorldDirection(dir);
    const look = c.position.clone().addScaledVector(dir, 2);
    $('fCam').textContent = `{ pos: [${r2(c.position.x)}, ${r2(c.position.y)}, ${r2(c.position.z)}], look: [${r2(look.x)}, ${r2(look.y)}, ${r2(look.z)}], fov: ${r2(c.fov)} }`;
  }, 500);

  await build();
}
