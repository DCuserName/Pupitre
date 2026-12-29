// Règle centrale : le stylet écrit, le doigt navigue, la paume ne fait rien.

export type ContactRole = 'pen' | 'finger' | 'palm';

/** Au-delà de ce rayon (en pixels CSS), un contact est trop large pour un doigt. */
export const PALM_RADIUS = 45;

export interface TouchInfo {
  /** Fourni par Safari seulement : « stylus » ou « direct » (doigt). */
  touchType?: string;
  radius: number;
}

export interface PenState {
  /** Le stylet touche l'écran en ce moment. */
  isDown: boolean;
  /** Temps écoulé depuis son dernier contact, en millisecondes. */
  elapsed: number;
}

/**
 * Entre deux mots, le stylet se lève mais la main reste posée. Pendant `palmDelay`
 * millisecondes après un trait, tout contact est donc considéré comme la paume.
 */
export function touchRole(touch: TouchInfo, pen: PenState, palmDelay: number): ContactRole {
  if (touch.touchType === 'stylus') return 'pen';
  if (pen.isDown || pen.elapsed < palmDelay) return 'palm';
  if (touch.radius > PALM_RADIUS) return 'palm';
  return 'finger';
}

/** La souris écrit aussi, pour pouvoir essayer sur ordinateur. */
export function canDraw(event: { pointerType: string; button: number }): boolean {
  return (event.pointerType === 'pen' || event.pointerType === 'mouse') && event.button === 0;
}
