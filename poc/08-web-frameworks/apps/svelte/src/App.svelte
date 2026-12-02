<script lang="ts">
  import { _, locale } from 'svelte-i18n';
  import Reaction from './Reaction.svelte';
  import { TRIGGER_KEYS, keyOf, type Step } from './model';

  let name = $state('');
  let chain = $state<Step[]>([{ id: 1 }]);
  let cond = $state<{ yes: Step[]; no: Step[] } | null>(null);
  let map = $state<Record<number, string>>({});
  let submitted = $state(false);
  let status = $state('');
  let nextId = 2;

  const invalid = $derived(submitted && !name.trim());
  const mainKeys = $derived([...TRIGGER_KEYS, ...chain.map(keyOf)]);
  $effect(() => { document.documentElement.lang = $locale ?? 'en'; });

  function add(steps: Step[]) { steps.push({ id: nextId++ }); status = $_('added', { values: { n: steps.length } }); }
  function remove(steps: Step[], s: Step) { steps.splice(steps.indexOf(s), 1); status = $_('removed'); }
  function save(e: SubmitEvent) { e.preventDefault(); submitted = true; status = name.trim() ? $_('saved') : ''; }
</script>

<main>
  <header>
    <h1>{$_('title')}</h1>
    <button type="button" lang={$locale === 'en' ? 'fr' : 'en'} onclick={() => locale.set($locale === 'en' ? 'fr' : 'en')}>{$_('switchLang')}</button>
  </header>
  <form novalidate onsubmit={save}>
    <div class="row">
      <label for="wf-name">{$_('name')}</label>
      <input id="wf-name" bind:value={name} required aria-invalid={invalid} aria-describedby={invalid ? 'wf-name-error' : undefined} />
      <button type="submit">{$_('save')}</button>
    </div>
    {#if invalid}<p id="wf-name-error" class="error">{$_('nameRequired')}</p>{/if}
  </form>
  <section class="card" aria-labelledby="trigger-title">
    <h2 id="trigger-title">{$_('trigger')} — {$_('triggerDesc')}</h2>
    <p>{$_('publishes')} {#each TRIGGER_KEYS as k (k)}<code>{k} </code>{/each}</p>
  </section>
  <ol data-testid="chain">
    {#each chain as s, i (s.id)}
      <Reaction step={s} n={i + 1} value={map[s.id]} upstream={[...TRIGGER_KEYS, ...chain.slice(0, i).map(keyOf)]}
        onmap={(k) => (map[s.id] = k)} onremove={() => remove(chain, s)} />
    {/each}
  </ol>
  <div class="row">
    <button type="button" onclick={() => add(chain)}>{$_('addReaction')}</button>
    {#if !cond}<button type="button" onclick={() => (cond = { yes: [], no: [] })}>{$_('addCondition')}</button>{/if}
  </div>
  {#if cond}
    <section class="card" aria-labelledby="cond-title">
      <h3 id="cond-title">{$_('condition')}</h3>
      <div class="branches">
        {#each ['yes', 'no'] as const as b (b)}
          <section class="branch" role="group" aria-labelledby="b-{b}">
            <h4 id="b-{b}">{$_(b === 'yes' ? 'ifTrue' : 'ifFalse')}</h4>
            {#if cond[b].length}
              <ol>
                {#each cond[b] as s, i (s.id)}
                  <Reaction step={s} n={i + 1} value={map[s.id]} upstream={mainKeys}
                    onmap={(k) => (map[s.id] = k)} onremove={() => remove(cond![b], s)} />
                {/each}
              </ol>
            {:else}<p>{$_('emptyBranch')}</p>{/if}
            <button type="button" onclick={() => add(cond![b])}>{$_(b === 'yes' ? 'addToTrue' : 'addToFalse')}</button>
          </section>
        {/each}
      </div>
      <button type="button" onclick={() => (cond = null)}>{$_('removeCondition')}</button>
    </section>
  {/if}
  <p role="status" class="sr-only">{status}</p>
</main>
