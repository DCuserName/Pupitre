import type { PDFPageProxy } from 'pdfjs-dist';
import { contains, type PageSize, type Rect, visibleArea } from '../geometry';
import { prepareStroke, type StrokeDrawing } from '../ink/shape';
import type { Stroke } from '../ink/stroke';
import { Layers } from './layers';
import type { DrawingPause } from './pause';

/** Marge dessinée autour de la partie visible, en pixels CSS. */
const DETAIL_MARGIN = 100;

/**
 * Une page affichée, avec un ou deux jeux de calques :
 * - `base` couvre toute la page, avec une finesse limitée par la mémoire ;
 * - `detail` couvre la partie visible en pleine finesse, seulement quand on zoome.
 * Le trait en cours est dessiné ailleurs (voir pen.ts).
 */
export class PageView {
  readonly element = document.createElement('div');
  readonly size: PageSize;
  readonly strokes: Stroke[] = [];

  private base: Layers | null = null;
  /** Ancien `base`, gardé dessous pendant que le nouveau se dessine. */
  private background: Layers | null = null;
  private detail: Layers | null = null;
  /** Prochain `detail`, en cours de dessin. */
  private nextDetail: Layers | null = null;
  private visible = false;
  private scale = 1;
  /** Un tracé ne change plus une fois le trait fini : on le calcule une seule fois. */
  private readonly drawings = new WeakMap<Stroke, StrokeDrawing>();

  constructor(
    readonly number: number,
    private readonly pdfPage: PDFPageProxy,
    private readonly pause: DrawingPause,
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
    if (this.visible) void this.drawBase();
  }

  /** Seules les pages proches de l'écran gardent leurs canvas en mémoire. */
  setVisible(visible: boolean): void {
    if (visible === this.visible) return;
    this.visible = visible;
    if (visible) void this.drawBase();
    else this.release();
  }

  addStroke(stroke: Stroke): void {
    this.strokes.push(stroke);
    const drawing = this.drawingOf(stroke);
    this.base?.addStroke(drawing);
    this.detail?.addStroke(drawing);
  }

  clearStrokes(): void {
    this.strokes.length = 0;
    this.base?.drawInk([]);
    this.detail?.drawInk([]);
  }

  /**
   * Redessine la partie visible en pleine finesse, si `base` ne suffit pas.
   * @param viewer position de la zone de lecture à l'écran
   */
  async sharpen(viewer: Rect): Promise<void> {
    const pageRect = this.element.getBoundingClientRect();
    const onScreen = visibleArea(pageRect, viewer, 0, this.size);
    if (!this.base || this.base.isSharp || !onScreen) {
      this.dropDetail();
      return;
    }

    const current = this.nextDetail ?? this.detail;
    if (current?.scale === this.scale && contains(current.area, onScreen)) return;

    const area = visibleArea(pageRect, viewer, DETAIL_MARGIN, this.size) ?? onScreen;
    const next = new Layers(area, this.scale, this.size);
    this.nextDetail?.destroy();
    this.nextDetail = next;

    const drawn = await next.drawPdf(this.pdfPage, this.pause);
    if (this.nextDetail !== next) return;
    this.nextDetail = null;
    if (!drawn) {
      next.destroy();
      return;
    }
    // Les traits sont dessinés en dernier, pour inclure ceux écrits entre-temps.
    next.drawInk(this.strokes.map((stroke) => this.drawingOf(stroke)));
    this.element.append(next.element);
    this.detail?.destroy();
    this.detail = next;
  }

  destroy(): void {
    this.visible = false;
    this.release();
    this.element.remove();
  }

  private async drawBase(): Promise<void> {
    // L'ancien PDF reste dessous, un peu flou, jusqu'à ce que le nouveau soit prêt.
    if (this.base?.hasPdf) {
      this.background?.destroy();
      this.background = this.base;
      this.background.hideInk();
    } else {
      this.base?.destroy();
    }

    const base = new Layers({ left: 0, top: 0, ...this.size }, this.scale, this.size);
    this.base = base;
    base.drawInk(this.strokes.map((stroke) => this.drawingOf(stroke)));
    if (this.background) this.background.element.after(base.element);
    else this.element.prepend(base.element);

    const drawn = await base.drawPdf(this.pdfPage, this.pause);
    if (!drawn || this.base !== base) return;
    this.background?.destroy();
    this.background = null;
  }

  private drawingOf(stroke: Stroke): StrokeDrawing {
    let drawing = this.drawings.get(stroke);
    if (!drawing) {
      drawing = prepareStroke(stroke.points, stroke.style);
      this.drawings.set(stroke, drawing);
    }
    return drawing;
  }

  private dropDetail(): void {
    this.nextDetail?.destroy();
    this.detail?.destroy();
    this.nextDetail = null;
    this.detail = null;
  }

  private release(): void {
    this.dropDetail();
    this.background?.destroy();
    this.base?.destroy();
    this.background = null;
    this.base = null;
  }
}
