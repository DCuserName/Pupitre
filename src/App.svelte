<script lang="ts">
  // Choisit l'écran à montrer d'après l'adresse, et garde l'heure à jour.
  import DemoBar from './DemoBar.svelte';
  import Home from './Home.svelte';
  import Reader from './Reader.svelte';
  import { readRoute } from './router';
  import { demoMoments, demoSchedule } from './schedule/demo';
  import type { Subject } from './schedule/model';

  /** Fréquence de mise à jour de l'heure, en ms. */
  const CLOCK_DELAY = 15_000;

  const schedule = demoSchedule(new Date());
  const moments = demoMoments(new Date());

  let clock = $state.raw(new Date());
  let simulated = $state.raw<Date | null>(null);
  const now = $derived(simulated ?? clock);

  let route = $state.raw(readRoute(location.hash));
  /** Dernier cours ouvert. Il reste prêt, caché, quand on revient à l'accueil. */
  let opened = $state.raw<Subject | null>(null);
  let reader = $state.raw<ReturnType<typeof Reader>>();

  function followAddress(): void {
    route = readRoute(location.hash);
    if (route.screen !== 'course') return;
    const { subjectId } = route;
    const subject = schedule.subjects.find(({ id }) => id === subjectId);
    if (subject) opened = subject;
    else route = { screen: 'home' };
  }
  followAddress();

  /** Les traits ne sont pas encore enregistrés : changer de cours les efface. */
  function confirmOpen(event: MouseEvent, subject: Subject): void {
    if (!opened || opened.id === subject.id || !reader?.hasStrokes()) return;
    const question = `Tes traits du cours « ${opened.name} » seront perdus. Continuer ?`;
    if (!window.confirm(question)) event.preventDefault();
  }

  const updateClock = () => (clock = new Date());

  $effect(() => {
    const timer = window.setInterval(updateClock, CLOCK_DELAY);
    return () => window.clearInterval(timer);
  });
</script>

<svelte:window onhashchange={followAddress} />
<!-- L'iPad arrête l'horloge quand l'appli est en arrière-plan. -->
<svelte:document onvisibilitychange={updateClock} />
<svelte:head>
  <title>{route.screen === 'course' && opened ? `${opened.name} – Pupitre` : 'Pupitre'}</title>
</svelte:head>

{#if route.screen === 'home'}
  <div class="home">
    <Home {schedule} {now} onOpen={confirmOpen} />
    <DemoBar {moments} bind:simulated />
  </div>
{/if}

{#if opened}
  <Reader bind:this={reader} subject={opened} hidden={route.screen !== 'course'} />
{/if}

<style>
  .home {
    position: absolute;
    inset: 0;
    overflow-y: auto;
    padding: max(32px, env(safe-area-inset-top)) 20px max(32px, env(safe-area-inset-bottom));
  }
</style>
