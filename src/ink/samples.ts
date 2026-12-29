/** Ce dont on a besoin dans un événement de pointeur. */
export interface PointerSample {
  clientX: number;
  clientY: number;
  pressure: number;
  /** Heure de la mesure, en ms. */
  timeStamp: number;
}

export interface PointerSource extends PointerSample {
  getCoalescedEvents?: () => PointerSample[];
  getPredictedEvents?: () => PointerSample[];
}

/**
 * Le stylet envoie plus de points que l'écran n'affiche d'images. Le navigateur
 * les regroupe dans un seul événement : on récupère ici tous les points.
 * Sans HTTPS ou sur un vieux Safari, il ne reste que le point principal.
 *
 * Les points sont remis dans l'ordre, et ceux d'avant `since` sont écartés : un
 * trait qui revient en arrière est mal dessiné.
 */
export function readSamples(
  event: PointerSource,
  since: number,
): { samples: PointerSample[]; disordered: number } {
  const grouped = event.getCoalescedEvents?.() ?? [];

  let latest = since;
  let disordered = 0;
  for (const { timeStamp } of grouped) {
    if (timeStamp < latest) disordered += 1;
    else latest = timeStamp;
  }

  const samples = grouped
    .filter((sample) => sample.timeStamp >= since)
    .sort((a, b) => a.timeStamp - b.timeStamp);
  // Toujours au moins un point, même si le navigateur donne des heures fausses.
  return { samples: samples.length > 0 ? samples : [event], disordered };
}

/** Points que le navigateur devine juste après la position actuelle. */
export function readPredicted(event: PointerSource): PointerSample[] {
  return event.getPredictedEvents?.() ?? [];
}
