// Point d'entrée : relie les morceaux entre eux.
import { Fingers } from './fingers';
import { Pen } from './ink/pen';
import { Panel } from './panel';
import { PdfView } from './pdf/pdfView';
import { defaultSettings } from './settings';
import { Zoom } from './zoom';

function find<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Élément #${id} introuvable`);
  return element as T;
}

const viewer = find('viewer');
const message = find('message');
const fileInput = find<HTMLInputElement>('file');

const settings = { ...defaultSettings };
const view = new PdfView(viewer, find('content'));
const zoom = new Zoom(view);
const pen = new Pen(view, find<HTMLCanvasElement>('live'), settings);
const fingers = new Fingers(viewer, pen, zoom, settings);
const panel = new Panel(find('panel'), find<HTMLButtonElement>('toggle-panel'), settings);

pen.onStart = () => zoom.end();
pen.onReport = (report) => panel.showReport(report);
fingers.onContactSize = (radius) => panel.showContactSize(radius);

function showError(text: string): void {
  message.textContent = text;
  message.classList.add('error');
}

function confirmLoss(): boolean {
  return view.strokeCount === 0 || window.confirm('Effacer tous les traits ? Ils seront perdus.');
}

find('clear').addEventListener('click', () => {
  if (confirmLoss()) view.clearStrokes();
});

fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file || !confirmLoss()) {
    fileInput.value = '';
    return;
  }
  try {
    // Le fichier est lu sur l'appareil : il n'est envoyé nulle part.
    await view.open(new Uint8Array(await file.arrayBuffer()));
    message.textContent = `${file.name} : les traits ne sont pas enregistrés.`;
    message.classList.remove('error');
  } catch (error) {
    console.error(error);
    showError(`Impossible d'ouvrir « ${file.name} ». Le fichier est abîmé ou protégé.`);
  }
  // Permet de rouvrir le même fichier juste après.
  fileInput.value = '';
});

new ResizeObserver(() => {
  pen.resize();
  view.viewerResized();
}).observe(viewer);

async function start(): Promise<void> {
  if (!window.isSecureContext) {
    showError('Ouvre cette page en HTTPS : sinon, le stylet ne peut pas marcher correctement.');
    return;
  }
  try {
    const response = await fetch('demo.pdf');
    if (!response.ok) throw new Error(`demo.pdf : erreur ${response.status}`);
    await view.open(new Uint8Array(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    showError("Le PDF de démonstration ne s'affiche pas. Ouvre un autre PDF pour essayer.");
  }
}

void start();
