import type { PDFPageProxy, RenderTask } from 'pdfjs-dist';
import { canvasSize, type PageSize } from '../geometry';
import { strokePath } from '../ink/shape';
import type { Stroke } from '../ink/stroke';

/** Plafond par canvas : environ 32 Mo de mémoire. */
const MAX_PIXELS = 8_000_000;

/**
 * Une page affichée. Deux calques superposés : le PDF en dessous, les traits
 * terminés au-dessus. Le trait en cours est dessiné ailleurs (voir pen.ts).
 */
export class PageView {
  readonly element = document.createElement('div');
  readonly size: PageSize;
  readonly strokes: Stroke[] = [];

  private pdfCanvas: HTMLCanvasElement | null = null;
  private inkCanvas: HTMLCanvasElement | null = null;
  private renderTask: RenderTask | null = null;
  private visible = false;
  private scale = 1;
  /** Un tracé ne change plus une fois le trait fini : on le calcule une seule fois. */
  private readonly paths = new WeakMap<Stroke, Path2D>();

  constructor(
    readonly number: number,
    private readonly pdfPage: PDFPageProxy,
  ) {
    const { width, height } = pdfPage.getViewport({ scale: 1 });
    this.size = { width, height };
    this.element.className = 'page';
    this.element.dataset.page = String(number);
  }

  /** Change la taille affichée, puis redessine à la bonne finesse. */
  setScale(scale: number): void {
    this.scale = scale;
    this.element.style.width = `${this.size.width * scale}px`;
    this.element.style.height = `${this.size.height * scale}px`;
    if (this.visible) this.draw();
  }

  /** Seules les pages proches de l'écran gardent leurs canvas en mémoire. */
  setVisible(visible: boolean): void {
    if (visible === this.visible) return;
    this.visible = visible;
    if (visible) this.draw();
    else this.release();
  }

  addStroke(stroke: Stroke): void {
    this.strokes.push(stroke);
    const context = this.inkCanvas?.getContext('2d');
    if (context) this.fillStroke(context, stroke);
  }

  clearStrokes(): void {
    this.strokes.length = 0;
    this.drawInk();
  }

  destroy(): void {
    this.visible = false;
    this.release();
    this.element.remove();
  }

  private draw(): void {
    this.drawInk();
    void this.drawPdf();
  }

  private async drawPdf(): Promise<void> {
    this.renderTask?.cancel();

    // On dessine dans un nouveau canvas et on remplace l'ancien à la fin :
    // pendant un zoom, la page reste visible (un peu floue) au lieu de clignoter.
    const canvas = this.createCanvas('pdf-layer');
    const viewport = this.pdfPage.getViewport({ scale: canvas.width / this.size.width });
    const task = this.pdfPage.render({ canvas, viewport });
    this.renderTask = task;

    try {
      await task.promise;
    } catch (error) {
      if (error instanceof Error && error.name === 'RenderingCancelledException') return;
      console.error(`Page ${this.number} : affichage impossible`, error);
      return;
    }
    if (this.renderTask !== task) return;

    this.renderTask = null;
    freeCanvas(this.pdfCanvas);
    this.pdfCanvas = canvas;
    this.element.prepend(canvas);
  }

  private drawInk(): void {
    if (!this.visible) return;
    const canvas = this.createCanvas('ink-layer');
    const context = canvas.getContext('2d');
    if (!context) return;

    const ratio = canvas.width / this.size.width;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (const stroke of this.strokes) this.fillStroke(context, stroke);

    freeCanvas(this.inkCanvas);
    this.inkCanvas = canvas;
    this.element.append(canvas);
  }

  private fillStroke(context: CanvasRenderingContext2D, stroke: Stroke): void {
    let path = this.paths.get(stroke);
    if (!path) {
      path = strokePath(stroke.points, stroke.style);
      this.paths.set(stroke, path);
    }
    context.fillStyle = stroke.style.color;
    context.fill(path);
  }

  private createCanvas(className: string): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.className = className;
    const { width, height } = canvasSize(
      this.size.width * this.scale,
      this.size.height * this.scale,
      window.devicePixelRatio,
      MAX_PIXELS,
    );
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  private release(): void {
    this.renderTask?.cancel();
    this.renderTask = null;
    freeCanvas(this.pdfCanvas);
    freeCanvas(this.inkCanvas);
    this.pdfCanvas = null;
    this.inkCanvas = null;
  }
}

/** Safari tarde à libérer un canvas retiré : le réduire à zéro l'y oblige. */
function freeCanvas(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
  canvas.remove();
}
