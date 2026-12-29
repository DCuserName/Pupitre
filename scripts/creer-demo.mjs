// Crée public/demo.pdf, un faux cours entièrement inventé.
// Le PDF est écrit à la main pour ne pas ajouter de dépendance.
import { writeFileSync } from 'node:fs';

const text = (x, y, size, content, font = 'F1') => {
  const safe = content.replace(/[\\()]/g, (character) => `\\${character}`);
  return `BT /${font} ${size} Tf ${x} ${y} Td (${safe}) Tj ET`;
};

const line = (x1, y1, x2, y2) => `${x1} ${y1} m ${x2} ${y2} l S`;

function textPage() {
  const lines = [
    text(60, 770, 20, 'Chapitre 1 : la chute d\'une pomme', 'F2'),
    text(60, 745, 11, 'Cours de démonstration, entièrement inventé pour tester l\'écriture.'),
    text(60, 700, 14, '1. Observation', 'F2'),
    text(60, 676, 12, 'Une pomme se détache d\'une branche située à 3 mètres du sol.'),
    text(60, 658, 12, 'On néglige les frottements de l\'air. Combien de temps dure la chute ?'),
    text(60, 610, 14, '2. À compléter à la main', 'F2'),
    text(60, 586, 12, 'Hauteur en fonction du temps :'),
    text(60, 486, 12, 'Durée de la chute :'),
    text(60, 386, 12, 'Schéma :'),
    '0.7 0.75 0.85 RG 0.8 w',
    '60 506 475 68 re S',
    '60 406 475 68 re S',
    '60 90 475 280 re S',
  ];
  return { width: 595, height: 842, content: lines.join('\n') };
}

function linedPage() {
  const lines = ['0.75 0.82 0.92 RG 0.6 w'];
  for (let y = 780; y > 50; y -= 24) lines.push(line(40, y, 555, y));
  lines.push('0.9 0.55 0.55 RG', line(90, 0, 90, 842));
  return { width: 595, height: 842, content: lines.join('\n') };
}

// Demi-page quadrillée : vérifie qu'un document peut mélanger plusieurs formats.
function gridPage() {
  const lines = ['0.85 0.88 0.93 RG 0.4 w'];
  for (let x = 14; x < 595; x += 14) lines.push(line(x, 0, x, 421));
  for (let y = 14; y < 421; y += 14) lines.push(line(0, y, 595, y));
  return { width: 595, height: 421, content: lines.join('\n') };
}

const pages = [textPage(), linedPage(), gridPage()];
const pageId = (index) => 5 + index * 2;

const objects = [
  '<< /Type /Catalog /Pages 2 0 R /Lang (fr) >>',
  `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageId(i)} 0 R`).join(' ')}] >>`,
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
];
pages.forEach((page, index) => {
  objects.push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.width} ${page.height}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageId(index) + 1} 0 R >>`,
    `<< /Length ${Buffer.byteLength(page.content, 'latin1')} >>\nstream\n${page.content}\nendstream`,
  );
});

let pdf = '%PDF-1.4\n';
const offsets = objects.map((object, index) => {
  const offset = pdf.length;
  pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  return offset;
});

const tableStart = pdf.length;
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
pdf += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${tableStart}\n%%EOF\n`;

writeFileSync('public/demo.pdf', pdf, 'latin1');
