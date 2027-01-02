import type { Settings } from './settings';
import type { GestureReport, StrokeReport } from './stats';

const number = (value: number, digits = 0) =>
  value.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Réglages à cocher ; les autres sont des curseurs. */
type Switch = 'prediction' | 'zoomToCenter';
const isSwitch = (key: keyof Settings): key is Switch =>
  key === 'prediction' || key === 'zoomToCenter';

const settingLabels: Record<Exclude<keyof Settings, Switch>, (value: number) => string> = {
  size: (value) => `${number(value, 1)} pt`,
  streamline: (value) => `${number(value * 100)} %`,
  palmDelay: (value) => `${number(value)} ms`,
  lead: (value) => `${number(value)} ms`,
};

const pointerNames: Record<string, string> = { pen: 'stylet', mouse: 'souris' };

/** Panneau de réglages et de mesures du prototype. */
export class Panel {
  private readonly reportList: HTMLElement;
  private readonly rows = new Map<string, HTMLElement>();
  private interruptedCount = 0;

  constructor(
    panel: HTMLElement,
    toggle: HTMLButtonElement,
    private readonly settings: Settings,
  ) {
    this.reportList = panel.querySelector<HTMLElement>('#report')!;
    toggle.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
    });

    for (const input of panel.querySelectorAll<HTMLInputElement>('[data-setting]')) {
      this.connect(panel, input);
    }
    this.setRow('Outil', 'aucun trait');
  }

  showReport(report: StrokeReport): void {
    if (report.interrupted) this.interruptedCount += 1;
    const { minPressure, maxPressure } = report;
    this.setRow('Outil', pointerNames[report.pointerType] ?? report.pointerType);
    this.setRow('Points par seconde', number(report.pointsPerSecond));
    this.setRow('Points groupés (max)', number(report.maxGrouped));
    this.setRow('Points trop proches', number(report.tooClose));
    this.setRow('Points en désordre', number(report.disordered));
    this.setRow('Images par seconde', number(report.framesPerSecond));
    this.setRow('Pression', `${number(minPressure, 2)} à ${number(maxPressure, 2)}`);
    this.setRow('Calcul du trait', `${number(report.drawTime, 1)} ms`);
    this.setRow('Attente avant dessin', `${number(report.waitTime, 1)} ms`);
    this.setRow('Avance du navigateur', `${number(report.browserLead, 1)} ms`);
    this.setRow('Traits coupés', number(this.interruptedCount));
  }

  showGesture(report: GestureReport): void {
    this.setRow('Geste : images par seconde', number(report.framesPerSecond));
    this.setRow('Geste : plus longue pause', `${number(report.longestPause)} ms`);
    this.setRow('Geste : défilement de Safari', `${number(report.browserScroll)} px`);
  }

  showContactSize(radius: number): void {
    this.setRow('Rayon du dernier doigt', `${number(radius)} px`);
  }

  private connect(panel: HTMLElement, input: HTMLInputElement): void {
    const { settings } = this;
    const key = input.dataset.setting as keyof Settings;

    if (isSwitch(key)) {
      input.checked = settings[key];
      input.addEventListener('change', () => (settings[key] = input.checked));
      return;
    }

    const output = panel.querySelector<HTMLOutputElement>(`output[data-for="${key}"]`)!;
    const showValue = () => (output.value = settingLabels[key](settings[key]));
    input.value = String(settings[key]);
    showValue();
    input.addEventListener('input', () => {
      settings[key] = input.valueAsNumber;
      showValue();
    });
  }

  private setRow(name: string, value: string): void {
    let cell = this.rows.get(name);
    if (!cell) {
      const term = document.createElement('dt');
      term.textContent = name;
      cell = document.createElement('dd');
      this.reportList.append(term, cell);
      this.rows.set(name, cell);
    }
    cell.textContent = value;
  }
}
