import { touchRole, type ContactRole } from './contacts';
import { isPinch } from './geometry';
import type { Pen } from './ink/pen';
import type { Settings } from './settings';
import type { Zoom } from './zoom';

/** `touchType` n'existe que dans Safari, d'où son absence des types standard. */
type SafariTouch = Touch & { touchType?: string };

/** Temps sans molette après lequel le zoom à la souris est terminé, en ms. */
const WHEEL_IDLE = 150;

/** Point situé entre deux doigts, et écart entre eux. */
interface FingerPair {
  x: number;
  y: number;
  distance: number;
}

/**
 * Gestes de navigation. Un doigt : on laisse le navigateur faire défiler, avec
 * son inertie habituelle. Deux doigts : déplacement, et zoom s'ils s'écartent
 * nettement. Stylet et paume : on interdit au navigateur de réagir, sinon la
 * page bougerait pendant l'écriture.
 */
export class Fingers {
  private readonly roles = new Map<number, ContactRole>();
  private pairStart: FingerPair = { x: 0, y: 0, distance: 1 };
  /** Vrai dès que le geste à deux doigts est reconnu comme un zoom. */
  private pinching = false;
  private lastDistance = 1;
  private wheelTimer = 0;

  onContactSize: (radius: number) => void = () => {};

  constructor(
    viewer: HTMLElement,
    private readonly pen: Pen,
    private readonly zoom: Zoom,
    private readonly settings: Settings,
  ) {
    // « passive: false » est nécessaire pour avoir le droit de bloquer le défilement.
    const options = { passive: false };
    viewer.addEventListener('touchstart', (event) => this.start(event), options);
    viewer.addEventListener('touchmove', (event) => this.move(event), options);
    viewer.addEventListener('touchend', (event) => this.end(event), options);
    viewer.addEventListener('touchcancel', (event) => this.end(event), options);
    viewer.addEventListener('wheel', (event) => this.wheel(event), options);
    // Zoom de la page entière par Safari : il agrandirait aussi les boutons.
    document.addEventListener('gesturestart', (event) => event.preventDefault(), options);
  }

  private start(event: TouchEvent): void {
    for (const touch of Array.from(event.changedTouches) as SafariTouch[]) {
      const radius = Math.max(touch.radiusX ?? 0, touch.radiusY ?? 0);
      const role = touchRole(
        { touchType: touch.touchType, radius },
        this.pen.state,
        this.settings.palmDelay,
      );
      this.roles.set(touch.identifier, role);
      if (role !== 'finger') block(event);
      if (role !== 'pen') this.onContactSize(radius);
    }

    const fingers = this.fingers(event);
    if (fingers.length === 2) {
      block(event);
      this.pairStart = measure(fingers);
      this.pinching = false;
      this.zoom.begin(this.pairStart.x, this.pairStart.y, true);
    }
  }

  private move(event: TouchEvent): void {
    const changed = Array.from(event.changedTouches);
    const onlyFingers = changed.every((touch) => this.roles.get(touch.identifier) === 'finger');
    if (this.pen.state.isDown || !onlyFingers) {
      block(event);
      return;
    }

    const fingers = this.fingers(event);
    if (this.zoom.isActive && fingers.length >= 2) {
      block(event);
      const pair = measure(fingers);
      const growth = this.growth(pair);
      // Un simple déplacement suit toujours les doigts, même avec le zoom au centre.
      this.zoom.move(pair.x, pair.y, growth, this.pinching && this.settings.zoomToCenter);
    }
  }

  /** Agrandissement demandé depuis le dernier mouvement. */
  private growth(pair: FingerPair): number {
    const { pairStart } = this;
    if (!this.pinching) {
      const travel = Math.hypot(pair.x - pairStart.x, pair.y - pairStart.y);
      if (!isPinch(pair.distance - pairStart.distance, travel)) return 1;
      // Le zoom part de l'écart actuel : la page ne saute pas au déclenchement.
      this.pinching = true;
      this.lastDistance = pair.distance;
    }
    const growth = pair.distance / this.lastDistance;
    this.lastDistance = pair.distance;
    return growth;
  }

  private end(event: TouchEvent): void {
    for (const touch of Array.from(event.changedTouches)) this.roles.delete(touch.identifier);
    if (this.zoom.isActive && this.fingers(event).length < 2) this.zoom.end();
  }

  /** Sur ordinateur : Ctrl + molette, ou pincement sur le pavé tactile. */
  private wheel(event: WheelEvent): void {
    if (!event.ctrlKey) return;
    event.preventDefault();
    if (!this.zoom.isActive) this.zoom.begin(event.clientX, event.clientY, false);
    const growth = Math.exp(-event.deltaY / 300);
    this.zoom.move(event.clientX, event.clientY, growth, this.settings.zoomToCenter);
    window.clearTimeout(this.wheelTimer);
    this.wheelTimer = window.setTimeout(() => this.zoom.end(), WHEEL_IDLE);
  }

  private fingers(event: TouchEvent): Touch[] {
    return Array.from(event.touches).filter(
      (touch) => this.roles.get(touch.identifier) === 'finger',
    );
  }
}

/** Un défilement déjà commencé ne peut plus être bloqué : inutile d'essayer. */
function block(event: TouchEvent): void {
  if (event.cancelable) event.preventDefault();
}

function measure(touches: Touch[]): FingerPair {
  const [first, second] = touches as [Touch, Touch];
  return {
    x: (first.clientX + second.clientX) / 2,
    y: (first.clientY + second.clientY) / 2,
    distance: Math.max(
      1,
      Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY),
    ),
  };
}
