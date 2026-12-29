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
  return {
    width: Math.max(1, Math.floor(cssWidth * ratio)),
    height: Math.max(1, Math.floor(cssHeight * ratio)),
  };
}

export const MIN_SCALE = 0.4;
export const MAX_SCALE = 5;

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

// Zoom à deux doigts : le point du document situé entre les doigts doit rester
// entre les doigts. Les trois fonctions traitent un seul axe (x ou y).
//   point  : position des doigts, depuis le bord de la zone de lecture
//   scroll : défilement actuel
//   offset : marge entre le bord de la zone et le document (centrage)

/** Point du document situé sous les doigts au début du geste. */
export function zoomAnchor(point: number, scroll: number, offset: number): number {
  return scroll + point - offset;
}

/** Décalage visuel à appliquer pendant le geste. */
export function zoomTranslation(
  anchor: number,
  ratio: number,
  point: number,
  scroll: number,
  offset: number,
): number {
  return point + scroll - offset - ratio * anchor;
}

/** Défilement à régler à la fin du geste, une fois le document agrandi. */
export function scrollAfterZoom(
  anchor: number,
  ratio: number,
  point: number,
  newOffset: number,
): number {
  return ratio * anchor + newOffset - point;
}
