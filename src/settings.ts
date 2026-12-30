/** Réglages modifiables pendant l'essai, sans republier le site. */
export interface Settings {
  /** Épaisseur du trait, en points PDF. */
  size: number;
  /** Lissage, de 0 à 1. */
  streamline: number;
  /** Prolonger le trait avec les points devinés par le navigateur. */
  prediction: boolean;
  /** Avance ajoutée par l'appli devant la pointe, en ms. */
  lead: number;
  /** Durée pendant laquelle la main reste ignorée après un trait, en ms. */
  palmDelay: number;
}

export const defaultSettings: Settings = {
  size: 1.6,
  streamline: 0.35,
  prediction: true,
  lead: 0,
  palmDelay: 500,
};

export const INK_COLOR = '#1b2a6b';
