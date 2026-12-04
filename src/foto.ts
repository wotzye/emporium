/**
 * Entry point of foto.html: the photo mode on its own page, so the game itself (main.ts) is
 * untouched. Lists every location; photomode.ts does the rest.
 */
import './style.css';
import { Game } from './game';
import { preloadModels } from './models';
import { TEST_MODE } from './testmode';
import { photoMode } from './photomode';
import { createMap } from './locations/map';
import { createEmporio } from './locations/emporio';
import { createMacelleria } from './locations/macelleria';
import { createMacFuori } from './locations/mac_fuori';
import { createMacCella } from './locations/mac_cella';
import { createBarbiere } from './locations/barbiere';
import { createBarbiereRetro } from './locations/barbiere_retro';
import { createBarbiereCantina } from './locations/barbiere_cantina';
import { createBarbiereCortile } from './locations/barbiere_cortile';
import { createBarbiereAlloggio } from './locations/barbiere_alloggio';
import { createAdaSoggiorno } from './locations/ada_soggiorno';
import { createAdaCucina } from './locations/ada_cucina';
import { createAdaSoffitta } from './locations/ada_soffitta';
import { createAdaGiardino } from './locations/ada_giardino';
import { createAdaCamera } from './locations/ada_camera';
import { createAdaCucito } from './locations/ada_cucito';
import { createFotoNegozio } from './locations/foto_negozio';
import { createFotoStudio } from './locations/foto_studio';
import { createFotoOscura } from './locations/foto_oscura';
import { createFotoArchivio } from './locations/foto_archivio';
import { createFotoCasa } from './locations/foto_casa';
import { createFotoRitocco } from './locations/foto_ritocco';
import { createRadioNegozio } from './locations/radio_negozio';
import { createRadioCantina } from './locations/radio_cantina';
import { createRadioLaboratorio } from './locations/radio_laboratorio';
import { createRadioCamera } from './locations/radio_camera';
import { createRadioTerrazzo } from './locations/radio_terrazzo';
import { createChiesaNavata } from './locations/chiesa_navata';
import { createChiesaCampanile } from './locations/chiesa_campanile';
import { createChiesaSagrestia } from './locations/chiesa_sagrestia';
import { createChiesaCimitero } from './locations/chiesa_cimitero';
import { createChiesaCripta } from './locations/chiesa_cripta';
import { createOraBottega } from './locations/ora_bottega';
import { createOraLaboratorio } from './locations/ora_laboratorio';
import { createOraCamera } from './locations/ora_camera';
import { createOraTorre } from './locations/ora_torre';

const root = document.getElementById('app')!;
if (!TEST_MODE) {
  root.textContent = 'Modalità foto disattivata.';
} else {
  const game = new Game(root);
  void photoMode(game, {
    map: createMap,
    emporio: createEmporio,
    macelleria: createMacelleria,
    mac_fuori: createMacFuori,
    mac_cella: createMacCella,
    barbiere: createBarbiere,
    barbiere_retro: createBarbiereRetro,
    barbiere_cantina: createBarbiereCantina,
    barbiere_cortile: createBarbiereCortile,
    barbiere_alloggio: createBarbiereAlloggio,
    ada_soggiorno: createAdaSoggiorno,
    ada_cucina: createAdaCucina,
    ada_soffitta: createAdaSoffitta,
    ada_giardino: createAdaGiardino,
    ada_camera: createAdaCamera,
    ada_cucito: createAdaCucito,
    foto_negozio: createFotoNegozio,
    foto_studio: createFotoStudio,
    foto_oscura: createFotoOscura,
    foto_archivio: createFotoArchivio,
    foto_casa: createFotoCasa,
    foto_ritocco: createFotoRitocco,
    radio_negozio: createRadioNegozio,
    radio_cantina: createRadioCantina,
    radio_laboratorio: createRadioLaboratorio,
    radio_camera: createRadioCamera,
    radio_terrazzo: createRadioTerrazzo,
    chiesa_navata: createChiesaNavata,
    chiesa_campanile: createChiesaCampanile,
    chiesa_sagrestia: createChiesaSagrestia,
    chiesa_cimitero: createChiesaCimitero,
    chiesa_cripta: createChiesaCripta,
    ora_bottega: createOraBottega,
    ora_laboratorio: createOraLaboratorio,
    ora_camera: createOraCamera,
    ora_torre: createOraTorre,
  }, preloadModels());
}
