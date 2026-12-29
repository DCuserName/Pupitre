import { clampScale, scrollAfterZoom, zoomAnchor, zoomTranslation } from './geometry';
import type { PdfView } from './pdf/pdfView';

interface ZoomGesture {
  anchorX: number;
  anchorY: number;
  x: number;
  y: number;
  ratio: number;
}

/**
 * Zoom fluide : pendant le geste, on étire simplement l'image déjà affichée.
 * À la fin, les pages sont redessinées à la bonne finesse.
 */
export class Zoom {
  private gesture: ZoomGesture | null = null;

  constructor(private readonly view: PdfView) {}

  get isActive(): boolean {
    return this.gesture !== null;
  }

  begin(clientX: number, clientY: number): void {
    this.end();
    const { x, y } = this.toViewer(clientX, clientY);
    const { viewer } = this.view;
    this.gesture = {
      anchorX: zoomAnchor(x, viewer.scrollLeft, this.offsetX()),
      anchorY: zoomAnchor(y, viewer.scrollTop, 0),
      x,
      y,
      ratio: 1,
    };
  }

  /** @param ratio agrandissement depuis le début du geste */
  move(clientX: number, clientY: number, ratio: number): void {
    const { gesture, view } = this;
    if (!gesture) return;
    Object.assign(gesture, this.toViewer(clientX, clientY));
    gesture.ratio = clampScale(view.scale * ratio) / view.scale;

    const { anchorX, anchorY, x, y } = gesture;
    const left = zoomTranslation(anchorX, gesture.ratio, x, view.viewer.scrollLeft, this.offsetX());
    const top = zoomTranslation(anchorY, gesture.ratio, y, view.viewer.scrollTop, 0);
    view.content.style.transform = `translate(${left}px, ${top}px) scale(${gesture.ratio})`;
  }

  end(): void {
    const { gesture, view } = this;
    if (!gesture) return;
    this.gesture = null;
    view.content.style.transform = '';
    if (gesture.ratio !== 1) view.zoomTo(view.scale * gesture.ratio);
    view.viewer.scrollTo(
      scrollAfterZoom(gesture.anchorX, gesture.ratio, gesture.x, this.offsetX()),
      scrollAfterZoom(gesture.anchorY, gesture.ratio, gesture.y, 0),
    );
  }

  /** Marge à gauche quand le document est plus étroit que l'écran. */
  private offsetX(): number {
    return this.view.content.offsetLeft;
  }

  private toViewer(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.view.viewer.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }
}
