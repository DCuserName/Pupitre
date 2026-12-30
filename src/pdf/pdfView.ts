// Version « legacy » de pdf.js : la même, avec de quoi marcher sur les Safari
// qui n'ont pas encore les toutes dernières fonctions du langage.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { clampScale } from '../geometry';
import { PageView } from './pageView';
import { DrawingPause } from './pause';

// pdf.js lit le fichier dans un « worker », à part, pour ne pas bloquer l'écriture.
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

/** Largeur maximale d'une page à l'ouverture, en pixels CSS. */
const MAX_FIT_WIDTH = 1000;
const SIDE_MARGIN = 8;
/** Espace entre deux pages, en points PDF pour qu'il suive le zoom. */
const PAGE_GAP = 12;
/** Pause après un défilement ou un zoom, avant d'affiner l'image, en ms. */
const SHARPEN_DELAY = 120;

const assetUrl = (folder: string) => new URL(`pdfjs/${folder}/`, document.baseURI).href;

/** Le document affiché : la liste des pages et le niveau de zoom. */
export class PdfView {
  pages: PageView[] = [];
  scale = 1;

  /** Vrai tant que la page suit la largeur de l'écran. */
  private fitted = true;
  private loadingTask: pdfjs.PDFDocumentLoadingTask | null = null;
  private observer: IntersectionObserver | null = null;
  private sharpenTimer = 0;
  /** Pages à l'écran ou juste à côté. */
  private readonly nearby = new Set<PageView>();
  private readonly pause = new DrawingPause();

  /**
   * @param viewer zone qui défile
   * @param content élément qui contient les pages
   */
  constructor(
    readonly viewer: HTMLElement,
    readonly content: HTMLElement,
  ) {
    viewer.addEventListener('scroll', () => this.sharpenSoon(), { passive: true });
  }

  /** Ouvre un PDF. L'ancien reste affiché si le nouveau est illisible. */
  async open(data: Uint8Array): Promise<void> {
    const task = pdfjs.getDocument({
      data,
      standardFontDataUrl: assetUrl('standard_fonts'),
      wasmUrl: assetUrl('wasm'),
      iccUrl: assetUrl('iccs'),
    });

    let pages: PageView[];
    try {
      const pdf = await task.promise;
      const numbers = Array.from({ length: pdf.numPages }, (_, index) => index + 1);
      pages = await Promise.all(
        numbers.map(async (number) => new PageView(number, await pdf.getPage(number), this.pause)),
      );
    } catch (error) {
      void task.destroy();
      throw error;
    }

    this.close();
    this.loadingTask = task;
    this.pages = pages;
    this.content.append(...pages.map((page) => page.element));
    this.fitToWidth();
    this.viewer.scrollTo(0, 0);
    this.watchVisiblePages();
  }

  /** Pendant un geste, on ne dessine rien : la page suivrait mal les doigts. */
  beginGesture(): void {
    this.pause.start();
    window.clearTimeout(this.sharpenTimer);
  }

  /** Fin du geste : applique le nouveau zoom, puis redessine ce qui est à l'écran. */
  endGesture(scale: number): void {
    // D'abord libérer les pages sorties de l'écran : elles n'ont plus à être dessinées.
    for (const page of this.pages) if (!this.nearby.has(page)) page.setVisible(false);
    if (scale !== this.scale) {
      // Zoom choisi par l'utilisateur : on ne le change plus à sa place.
      this.fitted = false;
      this.setScale(scale);
    }
    this.pause.stop();
    this.updateVisiblePages();
  }

  /** Rotation de l'iPad ou fenêtre redimensionnée. */
  viewerResized(): void {
    if (this.fitted && this.pages.length > 0) this.fitToWidth();
    this.sharpenSoon();
  }

  /**
   * Affine la partie visible une fois le mouvement fini : le faire pendant
   * qu'on défile ralentirait le défilement.
   */
  private sharpenSoon(): void {
    if (this.pause.isActive) return;
    window.clearTimeout(this.sharpenTimer);
    this.sharpenTimer = window.setTimeout(() => {
      const viewer = this.viewer.getBoundingClientRect();
      for (const page of this.pages) void page.sharpen(viewer);
    }, SHARPEN_DELAY);
  }

  /** Fait tenir la page la plus large dans l'écran. */
  private fitToWidth(): void {
    this.fitted = true;
    const available = Math.min(MAX_FIT_WIDTH, this.viewer.clientWidth - 2 * SIDE_MARGIN);
    this.setScale(clampScale(available / this.widestPage()));
  }

  private setScale(scale: number): void {
    this.scale = scale;
    // Tout est proportionnel au zoom, y compris les marges : le point situé
    // entre les doigts reste ainsi exactement à sa place.
    this.content.style.width = `${this.widestPage() * scale}px`;
    this.content.style.gap = `${PAGE_GAP * scale}px`;
    this.content.style.paddingBlock = `${PAGE_GAP * scale}px`;
    for (const page of this.pages) page.setScale(scale);
    this.sharpenSoon();
  }

  pageFromTarget(target: EventTarget | null): PageView | undefined {
    if (!(target instanceof Element)) return undefined;
    const element = target.closest('.page');
    return this.pages.find((page) => page.element === element);
  }

  get strokeCount(): number {
    return this.pages.reduce((total, page) => total + page.strokes.length, 0);
  }

  clearStrokes(): void {
    for (const page of this.pages) page.clearStrokes();
  }

  private widestPage(): number {
    return Math.max(1, ...this.pages.map((page) => page.size.width));
  }

  private watchVisiblePages(): void {
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const page = this.pageFromTarget(entry.target);
          if (!page) continue;
          if (entry.isIntersecting) this.nearby.add(page);
          else this.nearby.delete(page);
        }
        this.updateVisiblePages();
      },
      // Une demi-hauteur d'écran d'avance, pour que la page suivante soit prête.
      { root: this.viewer, rootMargin: '50% 0px' },
    );
    for (const page of this.pages) this.observer.observe(page.element);
  }

  private updateVisiblePages(): void {
    if (this.pause.isActive) return;
    for (const page of this.pages) page.setVisible(this.nearby.has(page));
    this.sharpenSoon();
  }

  private close(): void {
    this.observer?.disconnect();
    this.nearby.clear();
    for (const page of this.pages) page.destroy();
    this.pages = [];
    void this.loadingTask?.destroy();
    this.loadingTask = null;
  }
}
