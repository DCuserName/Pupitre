/** Ce dont on a besoin dans un événement de pointeur. */
export interface PointerSample {
  clientX: number;
  clientY: number;
  pressure: number;
}

export interface PointerSource extends PointerSample {
  getCoalescedEvents?: () => PointerSample[];
  getPredictedEvents?: () => PointerSample[];
}

/**
 * Le stylet envoie plus de points que l'écran n'affiche d'images. Le navigateur
 * les regroupe dans un seul événement : on récupère ici tous les points.
 * Sans HTTPS ou sur un vieux Safari, il ne reste que le point principal.
 */
export function readSamples(event: PointerSource): PointerSample[] {
  const grouped = event.getCoalescedEvents?.() ?? [];
  return grouped.length > 0 ? grouped : [event];
}

/** Points que le navigateur devine juste après la position actuelle. */
export function readPredicted(event: PointerSource): PointerSample[] {
  return event.getPredictedEvents?.() ?? [];
}
