/** Mesures d'un trait. Elles servent à régler le prototype, pas à l'utilisateur. */
export interface StrokeReport {
  pointerType: string;
  pointsPerSecond: number;
  framesPerSecond: number;
  /** Plus grand nombre de points reçus dans un seul événement. */
  maxGrouped: number;
  /** Points non gardés, car collés au précédent. */
  tooClose: number;
  /** Points reçus dans le mauvais ordre. */
  disordered: number;
  minPressure: number;
  maxPressure: number;
  /** Temps moyen de calcul et de dessin du trait, en ms. */
  drawTime: number;
  /** Temps moyen entre la réception d'un point et son dessin, en ms. */
  waitTime: number;
  /** Plus grande avance donnée par les points que le navigateur devine, en ms. */
  browserLead: number;
  /** Le navigateur a coupé le trait avant que le stylet se lève. */
  interrupted: boolean;
}

/** Mesures d'un geste à deux doigts, pour comprendre d'où vient une saccade. */
export interface GestureReport {
  framesPerSecond: number;
  /** Plus longue attente entre deux images, en ms. */
  longestPause: number;
  /** Plus grand défilement fait par le navigateur de son côté, en pixels CSS. */
  browserScroll: number;
}

export class GestureMeter {
  private frames = 0;
  private firstFrame = 0;
  private lastFrame = 0;
  private longestPause = 0;
  private browserScroll = 0;

  addFrame(time: number): void {
    if (this.frames === 0) this.firstFrame = time;
    else this.longestPause = Math.max(this.longestPause, time - this.lastFrame);
    this.lastFrame = time;
    this.frames += 1;
  }

  addBrowserScroll(distance: number): void {
    this.browserScroll = Math.max(this.browserScroll, distance);
  }

  report(): GestureReport {
    const seconds = (this.lastFrame - this.firstFrame) / 1000;
    return {
      framesPerSecond: seconds > 0 ? (this.frames - 1) / seconds : 0,
      longestPause: this.longestPause,
      browserScroll: this.browserScroll,
    };
  }
}

export class StrokeMeter {
  private points = 0;
  private tooClose = 0;
  private disordered = 0;
  private frames = 0;
  private draws = 0;
  private totalDraw = 0;
  private totalWait = 0;
  private maxGrouped = 0;
  private browserLead = 0;
  private minPressure = Infinity;
  private maxPressure = 0;

  constructor(
    private readonly pointerType: string,
    private readonly startedAt: number,
  ) {}

  addPoint(pressure: number, kept: boolean): void {
    this.points += 1;
    if (!kept) this.tooClose += 1;
    this.minPressure = Math.min(this.minPressure, pressure);
    this.maxPressure = Math.max(this.maxPressure, pressure);
  }

  addEvent(grouped: number): void {
    this.maxGrouped = Math.max(this.maxGrouped, grouped);
  }

  addDisordered(count: number): void {
    this.disordered += count;
  }

  addBrowserLead(duration: number): void {
    this.browserLead = Math.max(this.browserLead, duration);
  }

  addFrame(): void {
    this.frames += 1;
  }

  addDraw(drawTime: number, waitTime: number): void {
    this.draws += 1;
    this.totalDraw += drawTime;
    this.totalWait += waitTime;
  }

  report(endedAt: number, interrupted: boolean): StrokeReport {
    const seconds = Math.max(0.001, (endedAt - this.startedAt) / 1000);
    const draws = Math.max(1, this.draws);
    return {
      pointerType: this.pointerType,
      pointsPerSecond: this.points / seconds,
      framesPerSecond: this.frames / seconds,
      maxGrouped: this.maxGrouped,
      tooClose: this.tooClose,
      disordered: this.disordered,
      minPressure: this.points > 0 ? this.minPressure : 0,
      maxPressure: this.maxPressure,
      drawTime: this.totalDraw / draws,
      waitTime: this.totalWait / draws,
      browserLead: this.browserLead,
      interrupted,
    };
  }
}
