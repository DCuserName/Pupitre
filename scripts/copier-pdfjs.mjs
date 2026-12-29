// Copie dans public/pdfjs les fichiers que pdf.js télécharge à la demande :
// polices standard (PDF sans police intégrée) et décodeurs d'images (PDF scannés).
// Ils sont servis par notre site, jamais par un site tiers.
import { cpSync, rmSync } from 'node:fs';
import { basename } from 'node:path';

const source = 'node_modules/pdfjs-dist';
const target = 'public/pdfjs';

rmSync(target, { recursive: true, force: true });
for (const folder of ['standard_fonts', 'iccs', 'wasm']) {
  cpSync(`${source}/${folder}`, `${target}/${folder}`, {
    recursive: true,
    // quickjs exécute le JavaScript caché dans certains PDF : on n'en veut pas.
    filter: (file) => !basename(file).toLowerCase().includes('quickjs'),
  });
}
