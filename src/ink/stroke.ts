/** Un point du trait : x et y en points PDF, pression entre 0 et 1. */
export type StrokePoint = [x: number, y: number, pressure: number];

export interface StrokeStyle {
  color: string;
  /** Épaisseur en points PDF. */
  size: number;
  /** Lissage, de 0 (aucun) à 1 (très lissé). */
  streamline: number;
  /** Vrai à la souris : la pression est imitée d'après la vitesse. */
  simulatePressure: boolean;
}

/**
 * Un trait terminé. Il est séparé du PDF et porte déjà un identifiant, un auteur,
 * une page et une date : c'est ce qu'il faudra pour le travail à plusieurs.
 */
export interface Stroke {
  id: string;
  author: string;
  /** Numéro de page, à partir de 1. */
  page: number;
  /** Date de création au format ISO. */
  createdAt: string;
  style: StrokeStyle;
  points: StrokePoint[];
}
