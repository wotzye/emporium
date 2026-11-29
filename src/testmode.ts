/**
 * TEST MODE — to be switched off (TEST_MODE = false) in the final version.
 * A button on the title screen: start from a chosen point of the story, with the flags and the
 * objects you would have by then, instead of replaying everything.
 */
import type { Game } from './game';

export const TEST_MODE = true;

type Flags = Record<string, boolean | number | string>;
interface Point { label: string; go: string; flags: Flags; items?: string[] }

const BASE: Flags = { introMap: true, metMerchant: true, metLisa: true, fledButcher: true, hasTorch: true };
const ALL5: Flags = { ...BASE, placedRazor: true, placedGlasses: true, placedWatch: true, placedCamera: true, placedRadio: true, chapter2: true, demoEnd: true };
const CHURCH: Flags = { ...ALL5, churchKeyGiven: true, 'ch.unlocked': true, 'ch.entered': true };
const AFTER_CHURCH: Flags = { ...CHURCH, 'ch.cryptDone': true, 'ch.dug': true, 'ch.coffin': true, 'ch.done': true, 'vg.call': true };
const VG_IN: Flags = { ...AFTER_CHURCH, 'vg.alley': true, 'vg.in': true, 'vg.inside': true, 'vg.d1in': true };
const VG_D1: Flags = { ...VG_IN, 'vg.st': true, 'vg.ticket': true, 'vg.d1': true };
const VG_D2: Flags = { ...VG_D1, 'vg.vg': true, 'vg.crowd': true, 'vg.d1b': true };
const VG_D3: Flags = { ...VG_D2, 'vg.ballo': true, 'vg.invite': true, 'vg.outfit': 'tux,shirtwhite,bowblack,patent', 'vg.d2': true, 'vg.balloDressed': true, 'vg.d2b': true };
const VG_D4: Flags = { ...VG_D3, 'vg.caneIn': true, 'vg.dogStep': 4, 'vg.boxOpen': true, 'vg.d3': true, 'vg.d3b': true };

const M2: Flags = { ...VG_D4, 'vg.cellaOpen': true, 'vg.cellaKey': true, 'vg.d4': true };
export const POINTS: Point[] = [
  { label: 'Mappa, dopo la macelleria (tutte le botteghe)', go: 'map', flags: BASE },
  { label: "Lo Specchio d'Argento (barbiere)", go: 'barbiere', flags: BASE },
  { label: 'Il Villino del Glicine (Ada)', go: 'ada_giardino', flags: BASE },
  { label: "L'Ultimo Scatto (fotografo)", go: 'foto_negozio', flags: BASE },
  { label: "Voci dall'Etere (radio)", go: 'radio_negozio', flags: BASE },
  { label: "L'Ora Ferma (orologi)", go: 'ora_bottega', flags: BASE },
  { label: 'Chiesa: i 5 oggetti sono a casa, chiave di San Michele', go: 'map', flags: { ...ALL5, churchKeyGiven: true, 'ch.unlocked': true }, items: ['churchkey'] },
  { label: 'Chiesa: dentro San Michele', go: 'chiesa_navata', flags: CHURCH },
  { label: 'Cimitero: dopo la cripta, con la pala', go: 'chiesa_cimitero', flags: { ...CHURCH, 'ch.cemEntered': true, 'ch.gate': true, 'ch.crypt': true, 'ch.cryptDone': true, 'ch.shed': true, 'ch.shovel': true, 'ch.tube': true }, items: ['shovel'] },
  { label: 'Valigia dei Sogni: il vicolo', go: 'vg_vicolo', flags: AFTER_CHURCH, items: ['suitcasekey'] },
  { label: 'Sogno 1: la stazione', go: 'vg_stazione', flags: VG_IN },
  { label: 'Sogno 1: il vagone', go: 'vg_vagone', flags: VG_D1 },
  { label: 'Sogno 2: il gran ballo (nudo)', go: 'vg_ballo', flags: VG_D2 },
  { label: 'Sogno 3: il cane che dorme', go: 'vg_cane', flags: VG_D3 },
  { label: 'Sogno 4: la cella di Lisa', go: 'vg_cella', flags: VG_D4 },
  { label: 'Dopo i sogni: risveglio nel vicolo, chiave della cella', go: 'vg_vicolo', flags: M2, items: ['cellakey'] },
  { label: 'Macelleria parte 2: entrare (aprire la cella)', go: 'macelleria', flags: { ...M2, 'vg.woke': true, 'm2.entered': true }, items: ['cellakey'] },
  { label: 'Cella: arriva Bruno (nascondersi)', go: 'mac_cella', flags: { ...M2, 'vg.woke': true, 'm2.entered': true, 'm2.cellaOpen': true, 'm2.cellaEntered': true } },
  { label: 'Cella: Bruno è andato via (scongelare)', go: 'mac_cella', flags: { ...M2, 'vg.woke': true, 'm2.entered': true, 'm2.cellaOpen': true, 'm2.cellaEntered': true, 'm2.bruno': true } },
  { label: 'Macelleria: Bruno ti aspetta (grembiule)', go: 'macelleria', flags: { ...M2, 'vg.woke': true, 'm2.entered': true, 'm2.cellaOpen': true, 'm2.cellaEntered': true, 'm2.bruno': true, 'm2.thermo': true, 'm2.thawed': true, 'm2.remains': true }, items: ['lisaremains'] },
  { label: 'In strada: chiudere la bottega', go: 'mac_fuori', flags: { ...M2, 'vg.woke': true, 'm2.entered': true, 'm2.cellaOpen': true, 'm2.bruno': true, 'm2.thermo': true, 'm2.thawed': true, 'm2.remains': true, 'm2.apron': true, 'm2.done': true }, items: ['lisaremains', 'shopkey'] },
  { label: 'Cripta: riportare Lisa nella sua tomba', go: 'chiesa_cripta', flags: { ...M2, 'vg.woke': true, 'm2.cellaOpen': true, 'm2.bruno': true, 'm2.remains': true, 'm2.apron': true, 'm2.done': true, 'm2.outside': true, 'm2.locked': true, 'ch.cryptEntered': true }, items: ['lisaremains'] },
];

/** the list, in the game's own modal; resolves when a point has been loaded (false if closed) */
export function testMenu(game: Game, beforeGo: () => Promise<void>): Promise<boolean> {
  return new Promise((res) => {
    // over the title screen
    const modal = document.getElementById('modal');
    if (modal) modal.style.zIndex = '80';
    const box = document.createElement('div');
    box.className = 'testmenu';
    const p = document.createElement('div');
    p.className = 'paper';
    p.textContent = 'Modalità test: scegli da dove partire. Il salvataggio attuale viene sostituito.';
    box.append(p);
    let chosen = false;
    POINTS.forEach((pt) => {
      const b = document.createElement('button');
      b.textContent = pt.label;
      b.onclick = async () => {
        chosen = true;
        close();
        await game.newGame();
        Object.assign(game.save.flags, pt.flags);
        game.save.inventory = [...(pt.items ?? [])];
        game.persist();
        game.ui.refreshStatic();
        game.ui.renderInventory(game.save.inventory, null);
        game.updateLisaBadge();
        await beforeGo();
        await game.go(pt.go);
        res(true);
      };
      box.append(b);
    });
    const close0 = game.ui.popup('Test', box, () => {
      if (modal) modal.style.zIndex = '';
      if (!chosen) res(false);
    });
    const close = () => {
      if (modal) modal.style.zIndex = '';
      close0();
    };
  });
}
