import { clampScale, followFingers, keepInView } from './geometry';
import type { PdfView } from './pdf/pdfView';

/** Positions en pixels CSS, comptées depuis le coin de la zone de lecture. */
interface ZoomGesture {
  /** Point situé entre les doigts. */
  x: number;
  y: number;
  /** Coin du document, et sa taille au début du geste. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Agrandissement depuis le début du geste. */
  ratio: number;
}

/**
 * Déplacement et zoom à deux doigts. Pendant le geste, on déplace et on étire
 * simplement l'image déjà affichée. À la fin, les pages sont redessinées à la
 * bonne finesse, seulement si le zoom a changé.
 */
export class Zoom {
  private gesture: ZoomGesture | null = null;

  constructor(private readonly view: PdfView) {}

  get isActive(): boolean {
    return this.gesture !== null;
  }

  begin(clientX: number, clientY: number): void {
    this.end();
    const viewer = this.view.viewer.getBoundingClientRect();
    const content = this.view.content.getBoundingClientRect();
    this.gesture = {
      x: clientX - viewer.left,
      y: clientY - viewer.top,
      left: content.left - viewer.left,
      top: content.top - viewer.top,
      width: content.width,
      height: content.height,
      ratio: 1,
    };
  }

  /** @param growth agrandissement depuis l'appel précédent, 1 pour un simple déplacement */
  move(clientX: number, clientY: number, growth: number): void {
    const { gesture, view } = this;
    if (!gesture) return;
    const { viewer, content } = view;
    const rect = viewer.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    // On repart toujours de la dernière position permise. Sinon, après avoir
    // buté sur un bord, il faudrait refaire tout ce chemin pour en repartir.
    const ratio = clampScale(view.scale * gesture.ratio * growth) / view.scale;
    const change = ratio / gesture.ratio;
    const left = followFingers(gesture.left, gesture.x, x, change);
    const top = followFingers(gesture.top, gesture.y, y, change);
    Object.assign(gesture, {
      x,
      y,
      ratio,
      left: keepInView(left, gesture.width * ratio, viewer.clientWidth, true),
      top: keepInView(top, gesture.height * ratio, viewer.clientHeight, false),
    });

    const shiftX = gesture.left - (content.offsetLeft - viewer.scrollLeft);
    const shiftY = gesture.top + viewer.scrollTop;
    content.style.transform = `translate(${shiftX}px, ${shiftY}px) scale(${ratio})`;
  }

  end(): void {
    const { gesture, view } = this;
    if (!gesture) return;
    this.gesture = null;
    view.content.style.transform = '';
    if (gesture.ratio !== 1) view.zoomTo(view.scale * gesture.ratio);
    view.viewer.scrollTo(-gesture.left, -gesture.top);
  }
}
