import { getStrokeOutlinePoints, getStrokePoints } from 'perfect-freehand';
import type { StrokePoint, StrokeStyle } from './stroke';

type Position = [number, number];

// perfect-freehand ignore les 3 dernières unités d'un trait pour réduire le bruit.
// C'est invisible sur un gros dessin, mais une petite lettre mesure 5 points :
// sa fin serait coupée. On calcule donc 10 fois plus grand, puis on réduit.
const PRECISION = 10;

/** Effet de la pression sur l'épaisseur : 0 = aucun, 1 = maximum. */
const PRESSURE_EFFECT = 0.55;

/** Forme d'un trait, en points PDF. */
export interface StrokeShape {
  /** Contour du trait, plus ou moins large selon la pression. */
  outline: Position[];
  /** Ligne suivie par la pointe, après lissage. */
  center: Position[];
  /** Largeur du trait à pression nulle : il n'est jamais plus fin. */
  coreWidth: number;
}

export function strokeShape(points: StrokePoint[], style: StrokeStyle): StrokeShape {
  const enlarged = points.map(([x, y, pressure]) => [x * PRECISION, y * PRECISION, pressure]);
  const options = {
    size: style.size * PRECISION,
    streamline: style.streamline,
    simulatePressure: style.simulatePressure,
    thinning: PRESSURE_EFFECT,
    smoothing: 0.5,
    // Le trait s'arrête exactement sous la pointe, même en cours d'écriture.
    // Sinon le lissage le laisserait un peu en arrière, comme un retard.
    last: true,
  };
  const smoothed = getStrokePoints(enlarged, options);
  const reduce = ([x, y]: Position): Position => [x / PRECISION, y / PRECISION];
  return {
    outline: getStrokeOutlinePoints(smoothed, options).map(reduce),
    center: smoothed.map(({ point }) => reduce(point)),
    coreWidth: style.size * (1 - PRESSURE_EFFECT),
  };
}

/** Trait prêt à dessiner. */
export interface StrokeDrawing {
  outline: Path2D;
  center: Path2D;
  coreWidth: number;
  color: string;
}

export function prepareStroke(points: StrokePoint[], style: StrokeStyle): StrokeDrawing {
  const shape = strokeShape(points, style);
  return {
    outline: closedCurve(shape.outline),
    center: openCurve(shape.center),
    coreWidth: shape.coreWidth,
    color: style.color,
  };
}

export function drawStroke(context: CanvasRenderingContext2D, stroke: StrokeDrawing): void {
  context.fillStyle = stroke.color;
  context.fill(stroke.outline);

  // Quand la pointe recule un peu, le contour se retourne sur lui-même et laisse
  // un trou. Cette ligne, jamais plus large que le trait, le rend continu.
  context.strokeStyle = stroke.color;
  context.lineWidth = stroke.coreWidth;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.stroke(stroke.center);
}

const middle = (a: Position, b: Position): Position => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** Relie les sommets d'un contour par une courbe qui arrondit chaque angle. */
function closedCurve(points: Position[]): Path2D {
  const path = new Path2D();
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return path;

  path.moveTo(...middle(last, first));
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length]!;
    path.quadraticCurveTo(...point, ...middle(point, next));
  });
  path.closePath();
  return path;
}

/** Même arrondi, pour une ligne qui a un début et une fin. */
function openCurve(points: Position[]): Path2D {
  const path = new Path2D();
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return path;

  path.moveTo(...first);
  for (let index = 1; index < points.length - 1; index++) {
    const point = points[index]!;
    path.quadraticCurveTo(...point, ...middle(point, points[index + 1]!));
  }
  path.lineTo(...last);
  return path;
}
