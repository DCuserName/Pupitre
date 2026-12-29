import type { StrokePoint } from './stroke';

const DEFAULT_PRESSURE = 0.5;

/** Accumule les points d'un trait en cours et répare les pressions manquantes. */
export class StrokeBuilder {
  readonly points: StrokePoint[] = [];
  private pressureKnown = false;

  add(x: number, y: number, rawPressure: number): void {
    // Le premier contact peut annoncer une pression de 0. On utilise une valeur
    // moyenne, puis on la corrige dès que la vraie pression arrive : sans cela,
    // chaque trait commencerait par un petit pâté.
    if (rawPressure > 0 && !this.pressureKnown) {
      this.pressureKnown = true;
      for (const point of this.points) point[2] = Math.min(1, rawPressure);
    }

    const last = this.points[this.points.length - 1];
    if (last && last[0] === x && last[1] === y) return;

    this.points.push([x, y, this.pressureFor(rawPressure)]);
  }

  /** Points à dessiner tout de suite, prolongés par ceux que l'on devine. */
  withPredicted(predicted: [number, number][]): StrokePoint[] {
    const pressure = this.pressureFor(0);
    return [...this.points, ...predicted.map(([x, y]): StrokePoint => [x, y, pressure])];
  }

  private pressureFor(rawPressure: number): number {
    if (rawPressure > 0) return Math.min(1, rawPressure);
    return this.points[this.points.length - 1]?.[2] ?? DEFAULT_PRESSURE;
  }
}
