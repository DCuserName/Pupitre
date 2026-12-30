import { canDraw, type PenState } from '../contacts';
import { clientToPage } from '../geometry';
import type { PageView } from '../pdf/pageView';
import type { PdfView } from '../pdf/pdfView';
import { INK_COLOR, type Settings } from '../settings';
import { StrokeMeter, type StrokeReport } from '../stats';
import { pointAhead, recentSamples } from './lead';
import { readPredicted, readSamples, type PointerSample } from './samples';
import { drawStroke, prepareStroke } from './shape';
import type { StrokeStyle } from './stroke';
import { StrokeBuilder } from './strokeBuilder';

/** Écart minimal entre deux points gardés, en pixels CSS. */
const MIN_DISTANCE = 0.5;

interface ActiveStroke {
  pointerId: number;
  page: PageView;
  style: StrokeStyle;
  builder: StrokeBuilder;
  /** Derniers points reçus, pour deviner la suite. */
  recent: PointerSample[];
  /** Points devinés devant la pointe, jamais enregistrés. */
  predicted: [number, number][];
  meter: StrokeMeter;
  /** Heure du dernier point pris en compte. */
  lastSampleTime: number;
  /** Heure du dernier événement pas encore dessiné, ou null si tout est à jour. */
  pendingSince: number | null;
}

/**
 * Transforme les mouvements du stylet en traits. Le trait en cours est dessiné
 * sur un calque à part, seul à être effacé et redessiné à chaque image.
 */
export class Pen {
  private active: ActiveStroke | null = null;
  private lastPenContact = -Infinity;
  private frame = 0;
  private readonly context: CanvasRenderingContext2D;

  onStart: () => void = () => {};
  onReport: (report: StrokeReport) => void = () => {};

  constructor(
    private readonly view: PdfView,
    private readonly liveCanvas: HTMLCanvasElement,
    private readonly settings: Settings,
  ) {
    // « desynchronized » demande un affichage plus direct. C'est une simple
    // demande : le navigateur peut l'ignorer sans rien casser.
    const context = liveCanvas.getContext('2d', { desynchronized: true });
    if (!context) throw new Error('Canvas indisponible');
    this.context = context;

    const { viewer } = view;
    viewer.addEventListener('pointerdown', (event) => this.start(event));
    viewer.addEventListener('pointermove', (event) => this.move(event));
    viewer.addEventListener('pointerup', (event) => this.end(event, false));
    viewer.addEventListener('pointercancel', (event) => this.end(event, true));
  }

  /** État du vrai stylet (pas de la souris), pour reconnaître la paume. */
  get state(): PenState {
    const isDown = this.active !== null && !this.active.style.simulatePressure;
    return { isDown, elapsed: performance.now() - this.lastPenContact };
  }

  /** À appeler quand la zone de lecture change de taille. */
  resize(): void {
    const { clientWidth, clientHeight } = this.view.viewer;
    this.liveCanvas.style.width = `${clientWidth}px`;
    this.liveCanvas.style.height = `${clientHeight}px`;
    this.liveCanvas.width = Math.round(clientWidth * window.devicePixelRatio);
    this.liveCanvas.height = Math.round(clientHeight * window.devicePixelRatio);
  }

  private start(event: PointerEvent): void {
    if (!canDraw(event)) return;
    const page = this.view.pageFromTarget(event.target);
    if (!page) return;

    // Si le navigateur a oublié de signaler la fin du trait précédent, on le
    // termine ici. Sinon, plus aucun trait ne serait accepté.
    if (this.active) this.finish(this.active, event.timeStamp, true);

    this.onStart();
    // Le trait continue même si la pointe sort de la page.
    page.element.setPointerCapture(event.pointerId);
    const pointsPerPixel = page.size.width / page.element.getBoundingClientRect().width;
    this.active = {
      pointerId: event.pointerId,
      page,
      style: {
        color: INK_COLOR,
        size: this.settings.size,
        streamline: this.settings.streamline,
        simulatePressure: event.pointerType === 'mouse',
      },
      builder: new StrokeBuilder(MIN_DISTANCE * pointsPerPixel),
      recent: [event],
      predicted: [],
      meter: new StrokeMeter(event.pointerType, event.timeStamp),
      lastSampleTime: -Infinity,
      pendingSince: null,
    };
    this.addSamples(this.active, event, [event]);
    this.frame = requestAnimationFrame(this.drawFrame);
  }

  private move(event: PointerEvent): void {
    const active = this.active;
    if (!active || event.pointerId !== active.pointerId) return;
    const { samples, disordered } = readSamples(event, active.lastSampleTime);
    active.lastSampleTime = samples[samples.length - 1]!.timeStamp;
    active.meter.addDisordered(disordered);
    this.addSamples(active, event, samples);
    active.recent = recentSamples([...active.recent, ...samples]);
    active.predicted = this.toPage(active.page, this.predict(active, event));
  }

  /** Points devinés par le navigateur, puis avance ajoutée par l'appli. */
  private predict(active: ActiveStroke, event: PointerEvent): PointerSample[] {
    const guessed = this.settings.prediction ? readPredicted(event) : [];
    const furthest = guessed[guessed.length - 1];
    if (furthest) active.meter.addBrowserLead(furthest.timeStamp - event.timeStamp);

    const ahead = pointAhead([...active.recent, ...guessed], this.settings.lead);
    return ahead ? [...guessed, ahead] : guessed;
  }

  private end(event: PointerEvent, interrupted: boolean): void {
    const active = this.active;
    if (!active || event.pointerId !== active.pointerId) return;
    this.finish(active, event.timeStamp, interrupted);
  }

  private finish(active: ActiveStroke, endedAt: number, interrupted: boolean): void {
    this.active = null;
    // Sans cela, un trait commencé aussitôt après lancerait une deuxième boucle.
    cancelAnimationFrame(this.frame);
    if (!active.style.simulatePressure) this.lastPenContact = performance.now();

    // Un trait interrompu par le navigateur est gardé : mieux vaut un trait
    // écourté qu'un trait perdu.
    active.page.addStroke({
      id: crypto.randomUUID(),
      author: 'moi',
      page: active.page.number,
      createdAt: new Date().toISOString(),
      style: active.style,
      points: active.builder.points,
    });
    this.clearLive();
    this.onReport(active.meter.report(endedAt, interrupted));
  }

  private addSamples(active: ActiveStroke, event: PointerEvent, samples: PointerSample[]): void {
    const positions = this.toPage(active.page, samples);
    samples.forEach((sample, index) => {
      const [x, y] = positions[index]!;
      const kept = active.builder.add(x, y, sample.pressure);
      active.meter.addPoint(sample.pressure, kept);
    });
    active.meter.addEvent(samples.length);
    active.pendingSince ??= event.timeStamp;
  }

  private toPage(page: PageView, samples: PointerSample[]): [number, number][] {
    if (samples.length === 0) return [];
    const rect = page.element.getBoundingClientRect();
    return samples.map(({ clientX, clientY }) => clientToPage(clientX, clientY, rect, page.size));
  }

  private readonly drawFrame = (): void => {
    const active = this.active;
    if (!active) return;
    active.meter.addFrame();

    if (active.pendingSince !== null) {
      const startedAt = performance.now();
      this.drawLive(active);
      active.meter.addDraw(performance.now() - startedAt, startedAt - active.pendingSince);
      active.pendingSince = null;
    }
    this.frame = requestAnimationFrame(this.drawFrame);
  };

  private drawLive(active: ActiveStroke): void {
    this.clearLive();
    const { context } = this;
    const { page, builder, predicted, style } = active;
    const pageRect = page.element.getBoundingClientRect();
    const viewerRect = this.view.viewer.getBoundingClientRect();
    const pixelRatio = window.devicePixelRatio;
    const scale = (pageRect.width / page.size.width) * pixelRatio;

    context.save();
    context.setTransform(
      scale,
      0,
      0,
      scale,
      (pageRect.left - viewerRect.left) * pixelRatio,
      (pageRect.top - viewerRect.top) * pixelRatio,
    );
    context.beginPath();
    context.rect(0, 0, page.size.width, page.size.height);
    context.clip();
    drawStroke(context, prepareStroke(builder.withPredicted(predicted), style));
    context.restore();
  }

  private clearLive(): void {
    this.context.clearRect(0, 0, this.liveCanvas.width, this.liveCanvas.height);
  }
}
