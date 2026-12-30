import type { PDFPageProxy, RenderTask } from 'pdfjs-dist';
import { canvasSize, type PageSize, type Rect } from '../geometry';
import { drawStroke, type StrokeDrawing } from '../ink/shape';
import type { DrawingPause } from './pause';

/** Plafond par canvas : environ 32 Mo de mémoire. */
const MAX_PIXELS = 8_000_000;

/**
 * Deux calques superposés qui couvrent une zone de la page : le PDF en dessous,
 * les traits terminés au-dessus.
 */
export class Layers {
  readonly element = document.createElement('div');
  /** Vrai si le dessin est aussi fin que l'écran, faux si le plafond l'a réduit. */
  readonly isSharp: boolean;

  private readonly pdfCanvas = document.createElement('canvas');
  private readonly inkCanvas = document.createElement('canvas');
  /** Pixels du canvas par point PDF. */
  private readonly ratio: number;
  private task: RenderTask | null = null;

  /**
   * @param area zone couverte, en points PDF
   * @param scale zoom de la page
   */
  constructor(
    readonly area: Rect,
    readonly scale: number,
    page: PageSize,
  ) {
    const pixelRatio = window.devicePixelRatio;
    const { width, height } = canvasSize(
      area.width * scale,
      area.height * scale,
      pixelRatio,
      MAX_PIXELS,
    );
    this.ratio = width / area.width;
    this.isSharp = this.ratio > scale * pixelRatio * 0.99;

    for (const canvas of [this.pdfCanvas, this.inkCanvas]) {
      canvas.width = width;
      canvas.height = height;
    }
    this.pdfCanvas.className = 'pdf-layer';
    this.inkCanvas.className = 'ink-layer';
    this.element.className = 'layers';
    this.element.append(this.inkCanvas);

    // En pourcentage : pendant un zoom, les calques s'étirent avec la page.
    this.element.style.left = `${(100 * area.left) / page.width}%`;
    this.element.style.top = `${(100 * area.top) / page.height}%`;
    this.element.style.width = `${(100 * area.width) / page.width}%`;
    this.element.style.height = `${(100 * area.height) / page.height}%`;
  }

  /**
   * Dessine le PDF, puis l'affiche une fois terminé, pour ne pas clignoter.
   * Renvoie faux si le dessin a été annulé ou a échoué.
   */
  async drawPdf(pdfPage: PDFPageProxy, pause: DrawingPause): Promise<boolean> {
    const viewport = pdfPage.getViewport({
      scale: this.ratio,
      offsetX: -this.area.left * this.ratio,
      offsetY: -this.area.top * this.ratio,
    });
    this.task = pdfPage.render({ canvas: this.pdfCanvas, viewport });
    this.task.onContinue = (next: () => void) => pause.whenAllowed(next);
    try {
      await this.task.promise;
    } catch (error) {
      const cancelled = error instanceof Error && error.name === 'RenderingCancelledException';
      if (!cancelled) console.error(`Page ${pdfPage.pageNumber} : affichage impossible`, error);
      return false;
    } finally {
      this.task = null;
    }
    this.element.prepend(this.pdfCanvas);
    return true;
  }

  get hasPdf(): boolean {
    return this.pdfCanvas.parentElement !== null;
  }

  /** Efface les traits, puis dessine ceux qu'on lui donne. */
  drawInk(strokes: StrokeDrawing[]): void {
    const context = this.inkCanvas.getContext('2d');
    if (!context) return;
    const { area, ratio } = this;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, this.inkCanvas.width, this.inkCanvas.height);
    context.setTransform(ratio, 0, 0, ratio, -area.left * ratio, -area.top * ratio);
    for (const stroke of strokes) drawStroke(context, stroke);
  }

  /** Ajoute un trait. Il faut avoir appelé drawInk au moins une fois avant. */
  addStroke(stroke: StrokeDrawing): void {
    const context = this.inkCanvas.getContext('2d');
    if (context) drawStroke(context, stroke);
  }

  hideInk(): void {
    this.inkCanvas.remove();
  }

  destroy(): void {
    this.task?.cancel();
    // Safari tarde à libérer un canvas retiré : le réduire à zéro l'y oblige.
    for (const canvas of [this.pdfCanvas, this.inkCanvas]) {
      canvas.width = 0;
      canvas.height = 0;
    }
    this.element.remove();
  }
}
