/**
 * Met le dessin des pages en attente pendant un geste, pour laisser l'iPad
 * s'occuper du mouvement. C'est possible en cours de route : pdf.js dessine par
 * petits morceaux et demande, entre deux, s'il peut continuer.
 */
export class DrawingPause {
  private waiting: (() => void)[] = [];
  private active = false;

  get isActive(): boolean {
    return this.active;
  }

  start(): void {
    this.active = true;
  }

  /** Reprend tout ce qui attendait, dans l'ordre. */
  stop(): void {
    this.active = false;
    const waiting = this.waiting;
    this.waiting = [];
    for (const next of waiting) next();
  }

  /** Lance la suite tout de suite, ou à la fin de la pause. */
  whenAllowed(next: () => void): void {
    if (this.active) this.waiting.push(next);
    else next();
  }
}
