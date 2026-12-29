import { getStroke } from 'perfect-freehand';
import type { StrokePoint, StrokeStyle } from './stroke';

// perfect-freehand ignore les 3 dernières unités d'un trait pour réduire le bruit.
// C'est invisible sur un gros dessin, mais une petite lettre mesure 5 points :
// sa fin serait coupée. On calcule donc 10 fois plus grand, puis on réduit.
const PRECISION = 10;

/** Effet de la pression sur l'épaisseur : 0 = aucun, 1 = maximum. */
const PRESSURE_EFFECT = 0.55;

/** Contour du trait, sous forme de polygone en points PDF. */
export function strokeOutline(points: StrokePoint[], style: StrokeStyle): [number, number][] {
  const enlarged = points.map(([x, y, pressure]) => [x * PRECISION, y * PRECISION, pressure]);
  const outline = getStroke(enlarged, {
    size: style.size * PRECISION,
    streamline: style.streamline,
    simulatePressure: style.simulatePressure,
    thinning: PRESSURE_EFFECT,
    smoothing: 0.5,
    // Le trait s'arrête exactement sous la pointe, même en cours d'écriture.
    // Sinon le lissage le laisserait un peu en arrière, comme un retard.
    last: true,
  });
  return outline.map(([x, y]) => [x / PRECISION, y / PRECISION]);
}

/** Transforme le polygone en courbe : chaque sommet arrondit l'angle. */
export function outlineToPath(outline: [number, number][]): Path2D {
  const path = new Path2D();
  const last = outline[outline.length - 1];
  const first = outline[0];
  if (!first || !last) return path;

  path.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
  outline.forEach(([x, y], index) => {
    const [nextX, nextY] = outline[(index + 1) % outline.length]!;
    path.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
  });
  path.closePath();
  return path;
}

export function strokePath(points: StrokePoint[], style: StrokeStyle): Path2D {
  return outlineToPath(strokeOutline(points, style));
}
