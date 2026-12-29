import { touchRole, type ContactRole } from './contacts';
import type { Pen } from './ink/pen';
import type { Settings } from './settings';
import type { Zoom } from './zoom';

/** `touchType` n'existe que dans Safari, d'où son absence des types standard. */
type SafariTouch = Touch & { touchType?: string };

/** Temps sans molette après lequel le zoom à la souris est terminé, en ms. */
const WHEEL_IDLE = 150;

/**
 * Gestes de navigation. Un doigt : on laisse le navigateur faire défiler, avec
 * son inertie habituelle. Deux doigts : zoom. Stylet et paume : on interdit au
 * navigateur de réagir, sinon la page bougerait pendant l'écriture.
 */
export class Fingers {
  private readonly roles = new Map<number, ContactRole>();
  private startDistance = 0;
  private wheelRatio = 1;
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
      const { x, y, distance } = measure(fingers);
      this.startDistance = distance;
      this.zoom.begin(x, y);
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
      const { x, y, distance } = measure(fingers);
      this.zoom.move(x, y, distance / this.startDistance);
    }
  }

  private end(event: TouchEvent): void {
    for (const touch of Array.from(event.changedTouches)) this.roles.delete(touch.identifier);
    if (this.zoom.isActive && this.fingers(event).length < 2) this.zoom.end();
  }

  /** Sur ordinateur : Ctrl + molette, ou pincement sur le pavé tactile. */
  private wheel(event: WheelEvent): void {
    if (!event.ctrlKey) return;
    event.preventDefault();
    if (!this.zoom.isActive) {
      this.wheelRatio = 1;
      this.zoom.begin(event.clientX, event.clientY);
    }
    this.wheelRatio *= Math.exp(-event.deltaY / 300);
    this.zoom.move(event.clientX, event.clientY, this.wheelRatio);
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

function measure(touches: Touch[]): { x: number; y: number; distance: number } {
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
