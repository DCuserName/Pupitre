<script lang="ts">
  // Accueil : le cours du moment en évidence, puis le reste de la journée.
  import { courseLink } from './router';
  import { dayView, isSameDay } from './schedule/day';
  import { formatDay, formatTime } from './schedule/format';
  import type { Schedule, Session, Subject } from './schedule/model';

  interface Props {
    schedule: Schedule;
    now: Date;
    /** Appelé avant d'ouvrir un cours, pour pouvoir l'empêcher. */
    onOpen: (event: MouseEvent, subject: Subject) => void;
  }
  const { schedule, now, onOpen }: Props = $props();

  const view = $derived(dayView(schedule.sessions, now));
  const subjects = $derived(new Map(schedule.subjects.map((subject) => [subject.id, subject])));
  const withSubject = (session: Session) => ({
    session,
    subject: subjects.get(session.subjectId)!,
  });
</script>

<main>
  <h1>{formatDay(now)}</h1>

  {#if view.today === 'over'}
    <p class="notice">Les cours sont finis pour aujourd'hui.</p>
  {:else if view.today === 'free'}
    <p class="notice">Pas de cours aujourd'hui.</p>
  {/if}

  {#if view.highlighted.length > 0}
    <section aria-labelledby="highlighted-title">
      <h2 id="highlighted-title">{view.moment === 'now' ? 'En ce moment' : 'Prochain cours'}</h2>
      {#each view.highlighted.map(withSubject) as { session, subject } (session.id)}
        <article style:--subject={subject.color}>
          <h3>{subject.name}</h3>
          <p>
            {#if !isSameDay(session.start, now)}
              {formatDay(session.start)}<br />
            {/if}
            <span class="time">{formatTime(session.start)} – {formatTime(session.end)}</span>
            {#if session.room}<span class="room">{session.room}</span>{/if}
          </p>
          <a class="open" href={courseLink(subject.id)} onclick={(event) => onOpen(event, subject)}>
            Ouvrir le cours
          </a>
        </article>
      {/each}
    </section>
  {:else}
    <p class="notice">Aucun cours à venir dans l'emploi du temps.</p>
  {/if}

  {#if view.rest.length > 0}
    <section aria-labelledby="rest-title">
      <h2 id="rest-title">Le reste de la journée</h2>
      <ul>
        {#each view.rest.map(withSubject) as { session, subject } (session.id)}
          <li style:--subject={subject.color}>
            {#if session.cancelled}
              <div class="row cancelled">
                <span class="time">{formatTime(session.start)}</span>
                <span class="name">{subject.name}</span>
                <span class="room">Annulé</span>
              </div>
            {:else}
              <a class="row" href={courseLink(subject.id)} onclick={(event) => onOpen(event, subject)}>
                <span class="time">{formatTime(session.start)}</span>
                <span class="name">{subject.name}</span>
                <span class="room">{session.room}</span>
              </a>
            {/if}
          </li>
        {/each}
      </ul>
    </section>
  {/if}
</main>

<style>
  main {
    max-width: 640px;
    margin: 0 auto;
  }

  h1 {
    margin: 0;
    font-size: 32px;
    line-height: 1.2;
    letter-spacing: -0.01em;
  }

  .notice {
    margin: 8px 0 0;
    color: var(--muted);
    font-size: 18px;
  }

  section {
    margin-top: 32px;
  }

  h2 {
    margin: 0 0 12px;
    color: var(--muted);
    font-size: 16px;
    font-weight: 600;
  }

  article,
  ul {
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--surface);
  }

  article {
    padding: 24px;
  }

  article + article {
    margin-top: 12px;
  }

  h3 {
    margin: 0;
    font-size: 28px;
    line-height: 1.2;
  }

  /* Pastille de couleur : le même repère partout pour une matière. */
  h3::before,
  .name::before {
    content: '';
    display: inline-block;
    width: 0.5em;
    height: 0.5em;
    margin-right: 0.4em;
    border-radius: 50%;
    background: var(--subject);
    vertical-align: 0.12em;
  }

  article p {
    margin: 8px 0 20px;
    font-size: 20px;
    line-height: 1.4;
  }

  .time {
    font-variant-numeric: tabular-nums;
  }

  article .room {
    margin-left: 16px;
  }

  .open {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 52px;
    border-radius: 10px;
    background: var(--accent);
    color: #ffffff;
    font-size: 18px;
    font-weight: 600;
    text-decoration: none;
  }

  ul {
    margin: 0;
    padding: 0 20px;
    list-style: none;
  }

  li + li {
    border-top: 1px solid var(--line);
  }

  .row {
    display: flex;
    align-items: baseline;
    gap: 16px;
    padding: 16px 0;
    color: inherit;
    font-size: 18px;
    text-decoration: none;
  }

  .name {
    flex: 1;
  }

  .row .time,
  .row .room {
    color: var(--muted);
  }

  .cancelled .name {
    color: var(--muted);
    text-decoration: line-through;
  }

  a:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
