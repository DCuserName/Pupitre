<script lang="ts">
  // Écran d'un cours : affiche un PDF et relie les outils d'écriture entre eux.
  // L'écriture reste du TypeScript simple : elle doit agir sans intermédiaire.
  import { onMount } from 'svelte';
  import { Fingers } from './fingers';
  import { Pen } from './ink/pen';
  import { Panel } from './panel';
  import { PdfView } from './pdf/pdfView';
  import { HOME_LINK } from './router';
  import type { Subject } from './schedule/model';
  import { defaultSettings } from './settings';
  import { Zoom } from './zoom';

  interface Props {
    subject: Subject;
    /** Caché, le cours garde ses traits et sa position dans la page. */
    hidden: boolean;
  }
  const { subject, hidden }: Props = $props();

  let viewer: HTMLElement;
  let content: HTMLElement;
  let live: HTMLCanvasElement;
  let panelElement: HTMLElement;
  let panelToggle: HTMLButtonElement;
  let view: PdfView;

  let message = $state('');
  let failed = $state(false);

  onMount(() => {
    const settings = { ...defaultSettings };
    view = new PdfView(viewer, content);
    const zoom = new Zoom(view);
    const pen = new Pen(view, live, settings);
    const fingers = new Fingers(viewer, pen, zoom, settings);
    const panel = new Panel(panelElement, panelToggle, settings);

    pen.onStart = () => zoom.end();
    pen.onReport = (report) => panel.showReport(report);
    zoom.onReport = (report) => panel.showGesture(report);
    fingers.onContactSize = (radius) => panel.showContactSize(radius);

    const resizeObserver = new ResizeObserver(() => {
      pen.resize();
      view.viewerResized();
    });
    resizeObserver.observe(viewer);
    return () => resizeObserver.disconnect();
  });

  // Doit rester après onMount, qui crée `view`.
  $effect(() => {
    void openDemo(subject.name);
  });

  export function hasStrokes(): boolean {
    return view.strokeCount > 0;
  }

  function show(text: string, isError = false): void {
    message = text;
    failed = isError;
  }

  function confirmLoss(): boolean {
    return !hasStrokes() || window.confirm('Effacer tous les traits ? Ils seront perdus.');
  }

  function clear(): void {
    if (confirmLoss()) view.clearStrokes();
  }

  /** En attendant les vrais fichiers (étape 4), chaque cours ouvre le même PDF. */
  async function openDemo(name: string): Promise<void> {
    if (!window.isSecureContext) {
      show('Ouvre cette page en HTTPS : sinon, le stylet ne peut pas marcher correctement.', true);
      return;
    }
    try {
      const response = await fetch('demo.pdf');
      if (!response.ok) throw new Error(`demo.pdf : erreur ${response.status}`);
      await view.open(new Uint8Array(await response.arrayBuffer()));
      show(`${name} : les traits ne sont pas enregistrés.`);
    } catch (error) {
      console.error(error);
      show("Le PDF de démonstration ne s'affiche pas. Ouvre un autre PDF pour essayer.", true);
    }
  }

  async function openFile(event: Event & { currentTarget: HTMLInputElement }): Promise<void> {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (file && confirmLoss()) {
      try {
        // Le fichier est lu sur l'appareil : il n'est envoyé nulle part.
        await view.open(new Uint8Array(await file.arrayBuffer()));
        show(`${file.name} : les traits ne sont pas enregistrés.`);
      } catch (error) {
        console.error(error);
        show(`Impossible d'ouvrir « ${file.name} ». Le fichier est abîmé ou protégé.`, true);
      }
    }
    // Permet de rouvrir le même fichier juste après.
    input.value = '';
  }
</script>

<div class={['reader', { hidden }]}>
  <header class="toolbar">
    <a class="button" href={HOME_LINK}>Accueil</a>
    <label class="button">
      Ouvrir un PDF
      <input type="file" accept="application/pdf,.pdf" onchange={openFile} />
    </label>
    <button type="button" onclick={clear}>Effacer tout</button>
    <p class={['message', { error: failed }]} role="status">{message}</p>
    <button bind:this={panelToggle} type="button" aria-expanded="false" aria-controls="panel">
      Réglages
    </button>
  </header>

  <main class="workspace">
    <div bind:this={viewer} id="viewer">
      <div id="sizer"><div bind:this={content} id="content"></div></div>
    </div>
    <canvas bind:this={live} id="live" aria-hidden="true"></canvas>

    <aside bind:this={panelElement} id="panel" aria-label="Réglages et mesures" hidden>
      <h2>Réglages</h2>
      <label>
        <span>Épaisseur <output data-for="size"></output></span>
        <input data-setting="size" type="range" min="0.6" max="5" step="0.1" />
      </label>
      <label>
        <span>Lissage <output data-for="streamline"></output></span>
        <input data-setting="streamline" type="range" min="0" max="0.9" step="0.05" />
      </label>
      <label>
        <span>Main ignorée après un trait <output data-for="palmDelay"></output></span>
        <input data-setting="palmDelay" type="range" min="0" max="1500" step="50" />
      </label>
      <label>
        <span>Avance <output data-for="lead"></output></span>
        <input data-setting="lead" type="range" min="0" max="30" step="1" />
      </label>
      <label class="inline">
        <input data-setting="prediction" type="checkbox" />
        <span>Anticiper le geste</span>
      </label>
      <label class="inline">
        <input data-setting="lockScroll" type="checkbox" />
        <span>Bloquer Safari avec deux doigts</span>
      </label>

      <h2>Mesures</h2>
      <dl id="report"></dl>
    </aside>
  </main>
</div>
