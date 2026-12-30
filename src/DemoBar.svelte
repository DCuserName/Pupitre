<script lang="ts">
  // Boutons de démonstration : ils simulent une heure pour essayer l'accueil.
  // À supprimer avec schedule/demo.ts quand l'import du calendrier existera.
  import type { DemoMoment } from './schedule/demo';

  interface Props {
    moments: DemoMoment[];
    /** Heure simulée, ou null pour l'heure réelle. */
    simulated: Date | null;
  }
  let { moments, simulated = $bindable() }: Props = $props();
</script>

<aside aria-label="Démonstration">
  <p>Emploi du temps inventé. Choisis un moment à essayer :</p>
  <div>
    {#each moments as { label, date } (label)}
      <button type="button" aria-pressed={simulated === date} onclick={() => (simulated = date)}>
        {label}
      </button>
    {/each}
  </div>
</aside>

<style>
  aside {
    max-width: 640px;
    margin: 48px auto 0;
    color: var(--muted);
    font-size: 15px;
  }

  p {
    margin: 0 0 10px;
  }

  div {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  button {
    min-height: 44px;
    padding: 0 14px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  button[aria-pressed='true'] {
    border-color: var(--accent);
    color: var(--accent);
  }

  button:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
