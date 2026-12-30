// Calculs de position. Aucune dépendance à la page web : tout est testable.

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Taille d'une page en points PDF (1 point = 1/72 de pouce). */
export interface PageSize {
  width: number;
  height: number;
}

/**
 * Convertit une position à l'écran en position sur la page, en points PDF,
 * origine en haut à gauche. Un trait garde ainsi sa place à tous les zooms.
 */
export function clientToPage(
  clientX: number,
  clientY: number,
  pageRect: Rect,
  size: PageSize,
): [number, number] {
  return [
    ((clientX - pageRect.left) * size.width) / pageRect.width,
    ((clientY - pageRect.top) * size.height) / pageRect.height,
  ];
}

/**
 * Nombre de pixels d'un canvas pour qu'il soit net à l'écran, avec un plafond :
 * Safari refuse les canvas trop grands et limite leur mémoire totale.
 */
export function canvasSize(
  cssWidth: number,
  cssHeight: number,
  pixelRatio: number,
  maxPixels: number,
): { width: number; height: number } {
  const wanted = cssWidth * cssHeight * pixelRatio * pixelRatio;
  const ratio = wanted > maxPixels ? pixelRatio * Math.sqrt(maxPixels / wanted) : pixelRatio;
  // 0,001 : sans cela, 799,9999 (erreur d'arrondi) donnerait 799 au lieu de 800.
  return {
    width: Math.max(1, Math.floor(cssWidth * ratio + 0.001)),
    height: Math.max(1, Math.floor(cssHeight * ratio + 0.001)),
  };
}

/**
 * Partie de la page visible à l'écran, en points PDF, ou null si la page est
 * hors de l'écran. La marge, en pixels CSS, permet de défiler un peu sans
 * devoir tout redessiner.
 */
export function visibleArea(
  pageRect: Rect,
  viewer: Rect,
  margin: number,
  size: PageSize,
): Rect | null {
  // Bords en pixels entiers : un calque posé entre deux pixels serait flou.
  const left = Math.max(0, Math.floor(viewer.left - margin - pageRect.left));
  const top = Math.max(0, Math.floor(viewer.top - margin - pageRect.top));
  const right = Math.min(
    pageRect.width,
    Math.ceil(viewer.left + viewer.width + margin - pageRect.left),
  );
  const bottom = Math.min(
    pageRect.height,
    Math.ceil(viewer.top + viewer.height + margin - pageRect.top),
  );
  if (right <= left || bottom <= top) return null;

  const pointsX = size.width / pageRect.width;
  const pointsY = size.height / pageRect.height;
  return {
    left: left * pointsX,
    top: top * pointsY,
    width: (right - left) * pointsX,
    height: (bottom - top) * pointsY,
  };
}

/** Vrai si `inner` tient dans `outer`, aux erreurs d'arrondi près. */
export function contains(outer: Rect, inner: Rect): boolean {
  const tolerance = 0.01;
  return (
    inner.left >= outer.left - tolerance &&
    inner.top >= outer.top - tolerance &&
    inner.left + inner.width <= outer.left + outer.width + tolerance &&
    inner.top + inner.height <= outer.top + outer.height + tolerance
  );
}

export const MIN_SCALE = 0.4;
export const MAX_SCALE = 12;

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

/** Écart entre deux doigts à partir duquel on croit à un zoom, en pixels CSS. */
const PINCH_THRESHOLD = 24;
/** Plus les doigts voyagent, plus leur écart varie tout seul : le seuil suit. */
const PINCH_SHARE = 0.3;

/**
 * Deux doigts qui glissent ne gardent jamais exactement le même écart. On ne
 * zoome donc que si cet écart change nettement.
 * @param spread changement de l'écart entre les doigts
 * @param travel déplacement du point situé entre les doigts
 */
export function isPinch(spread: number, travel: number): boolean {
  return Math.abs(spread) > Math.max(PINCH_THRESHOLD, travel * PINCH_SHARE);
}

// Déplacement et zoom à deux doigts. Les deux fonctions traitent un seul axe
// (x ou y) et calculent la position du bord du document, comptée depuis le bord
// de la zone de lecture : elle est négative quand on a défilé.

/** Le point du document situé entre les doigts reste entre les doigts. */
export function followFingers(edge: number, from: number, to: number, growth: number): number {
  return to - growth * (from - edge);
}

/**
 * Empêche d'aller au-delà des bords du document. S'il est plus petit que la zone
 * de lecture, il reste au centre ou collé au bord.
 */
export function keepInView(
  edge: number,
  length: number,
  viewerLength: number,
  centered: boolean,
): number {
  const room = viewerLength - length;
  if (room >= 0) return centered ? room / 2 : 0;
  return Math.min(0, Math.max(room, edge));
}
