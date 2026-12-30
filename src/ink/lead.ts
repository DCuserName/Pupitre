import type { PointerSample } from './samples';

/** Durée du geste observée pour deviner la suite, en ms. */
const WINDOW = 24;

/**
 * Devine où sera la pointe dans `lead` millisecondes, pour compenser le temps
 * que met l'écran à montrer l'encre. Renvoie null si on ne peut rien deviner.
 *
 * On compare la vitesse au début et à la fin des derniers instants. Si le geste
 * est régulier, on le prolonge en entier. S'il tourne ou ralentit, on le prolonge
 * moins : sinon, le trait dépasserait dans les virages.
 */
export function pointAhead(samples: PointerSample[], lead: number): PointerSample | null {
  const recent = recentSamples(samples);
  if (lead <= 0 || recent.length < 3) return null;
  const last = recent[recent.length - 1]!;
  const middle = recent[Math.floor((recent.length - 1) / 2)]!;

  const before = speedBetween(recent[0]!, middle);
  const now = speedBetween(middle, last);
  if (!before || !now) return null;

  const fastest = Math.max(before.x ** 2 + before.y ** 2, now.x ** 2 + now.y ** 2);
  if (fastest === 0) return null;
  // 1 pour un geste régulier, 0 pour un angle droit ou un demi-tour.
  const steadiness = Math.max(0, (before.x * now.x + before.y * now.y) / fastest);
  const duration = lead * steadiness;
  return {
    clientX: last.clientX + now.x * duration,
    clientY: last.clientY + now.y * duration,
    pressure: last.pressure,
    timeStamp: last.timeStamp + duration,
  };
}

/** Garde seulement les points des derniers instants. */
export function recentSamples(samples: PointerSample[]): PointerSample[] {
  const last = samples[samples.length - 1];
  return last ? samples.filter((sample) => last.timeStamp - sample.timeStamp <= WINDOW) : [];
}

/** Vitesse en pixels par ms, ou null si les deux points ont la même heure. */
function speedBetween(from: PointerSample, to: PointerSample): { x: number; y: number } | null {
  const duration = to.timeStamp - from.timeStamp;
  if (duration <= 0) return null;
  return {
    x: (to.clientX - from.clientX) / duration,
    y: (to.clientY - from.clientY) / duration,
  };
}
