import { clampScale, followFingers, keepInView } from './geometry';
import type { PdfView } from './pdf/pdfView';
import { GestureMeter, type GestureReport } from './stats';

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
  /** Défilement au début du geste : il ne devrait plus changer. */
  scrollLeft: number;
  scrollTop: number;
  meter: GestureMeter;
}

/**
 * Déplacement et zoom à deux doigts. Pendant le geste, on déplace et on étire
 * simplement l'image déjà affichée. À la fin, les pages sont redessinées à la
 * bonne finesse, seulement si le zoom a changé.
 */
export class Zoom {
  private gesture: ZoomGesture | null = null;

  onReport: (report: GestureReport) => void = () => {};

  constructor(private readonly view: PdfView) {}

  get isActive(): boolean {
    return this.gesture !== null;
  }

  /**
   * @param lockScroll Safari commence à défiler dès le premier doigt, et l'appli
   * ne peut plus l'annuler : les deux déplaceraient la page en même temps. Rendre
   * la zone non défilable le temps du geste l'arrête.
   */
  begin(clientX: number, clientY: number, lockScroll: boolean): void {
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
      scrollLeft: this.view.viewer.scrollLeft,
      scrollTop: this.view.viewer.scrollTop,
      meter: new GestureMeter(),
    };
    this.view.viewer.classList.toggle('locked', lockScroll);
    this.view.beginGesture();
    this.countFrames(this.gesture);
  }

  /**
   * @param growth agrandissement depuis l'appel précédent, 1 pour un simple déplacement
   * @param centered vrai pour garder fixe le centre de l'écran, sans suivre les doigts
   */
  move(clientX: number, clientY: number, growth: number, centered: boolean): void {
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
    const middleX = viewer.clientWidth / 2;
    const middleY = viewer.clientHeight / 2;
    const left = centered
      ? followFingers(gesture.left, middleX, middleX, change)
      : followFingers(gesture.left, gesture.x, x, change);
    const top = centered
      ? followFingers(gesture.top, middleY, middleY, change)
      : followFingers(gesture.top, gesture.y, y, change);
    Object.assign(gesture, {
      x,
      y,
      ratio,
      left: keepInView(left, gesture.width * ratio, viewer.clientWidth, true),
      top: keepInView(top, gesture.height * ratio, viewer.clientHeight, false),
    });

    gesture.meter.addBrowserScroll(
      Math.hypot(viewer.scrollLeft - gesture.scrollLeft, viewer.scrollTop - gesture.scrollTop),
    );
    const shiftX = gesture.left - (content.offsetLeft - viewer.scrollLeft);
    const shiftY = gesture.top + viewer.scrollTop;
    content.style.transform = `translate(${shiftX}px, ${shiftY}px) scale(${ratio})`;
  }

  end(): void {
    const { gesture, view } = this;
    if (!gesture) return;
    this.gesture = null;
    view.content.style.transform = '';
    view.endGesture(view.scale * gesture.ratio);
    view.viewer.scrollTo(-gesture.left, -gesture.top);
    view.viewer.classList.remove('locked');
    this.onReport(gesture.meter.report());
  }

  private countFrames(gesture: ZoomGesture): void {
    requestAnimationFrame((time) => {
      if (this.gesture !== gesture) return;
      gesture.meter.addFrame(time);
      this.countFrames(gesture);
    });
  }
}
