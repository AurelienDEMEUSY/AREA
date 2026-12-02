import { createEffect, createSignal, For, Show } from 'solid-js';
import { Select } from '@kobalte/core/select';
import { locale, setLocale, t } from './i18n';
import { TRIGGER_KEYS, keyOf, tpl, type Step } from './model';

let nextId = 2;

function Reaction(props: { step: Step; n: number; upstream: string[]; value?: string; onMap: (k: string) => void; onRemove: () => void }) {
  return (
    <li class="card" data-testid="reaction">
      <h3>{t('reaction', { n: props.n })} — {t('reactionDesc')}</h3>
      <div class="row">
        <Select<string> options={props.upstream} value={props.value ?? null} placeholder={t('choose')}
          onChange={(k) => k && props.onMap(k)}
          itemComponent={(p) => <Select.Item item={p.item}><Select.ItemLabel>{tpl(p.item.rawValue)}</Select.ItemLabel></Select.Item>}>
          <Select.Label>{t('source')}</Select.Label>
          <Select.Trigger>
            <Select.Value<string>>{(s) => tpl(s.selectedOption())}</Select.Value> <span aria-hidden="true">▾</span>
          </Select.Trigger>
          <Select.Portal><Select.Content><Select.Listbox /></Select.Content></Select.Portal>
        </Select>
        <button type="button" onClick={() => props.onRemove()}>{t('remove', { n: props.n })}</button>
      </div>
      <Show when={props.value}>{(v) => <p>→ <code class="preview" data-testid="mapping-preview">{tpl(v())}</code></p>}</Show>
      <p>{t('publishes')} <code>{keyOf(props.step)}</code></p>
    </li>
  );
}

export default function App() {
  const [name, setName] = createSignal('');
  const [chain, setChain] = createSignal<Step[]>([{ id: 1 }]);
  const [cond, setCond] = createSignal<{ yes: Step[]; no: Step[] } | null>(null);
  const [map, setMap] = createSignal<Record<number, string>>({});
  const [submitted, setSubmitted] = createSignal(false);
  const [status, setStatus] = createSignal('');
  const invalid = () => submitted() && !name().trim();
  const mainKeys = () => [...TRIGGER_KEYS, ...chain().map(keyOf)];
  createEffect(() => locale(), (l) => { document.documentElement.lang = l; });

  const add = (steps: Step[], set: (s: Step[]) => void) => {
    set([...steps, { id: nextId++ }]);
    setStatus(t('added', { n: steps.length + 1 }) ?? '');
  };
  const list = (steps: () => Step[], upstreamOf: (i: number) => string[], set: (s: Step[]) => void) => (
    <For each={steps()}>
      {(s, i) => (
        <Reaction step={s} n={i() + 1} upstream={upstreamOf(i())} value={map()[s.id]}
          onMap={(k) => setMap({ ...map(), [s.id]: k })}
          onRemove={() => { set(steps().filter((x) => x !== s)); setStatus(t('removed') ?? ''); }} />
      )}
    </For>
  );
  const branch = (which: 'yes' | 'no') => {
    const steps = () => cond()![which];
    const set = (s: Step[]) => setCond({ ...cond()!, [which]: s });
    return (
      <section class="branch" role="group" aria-labelledby={`b-${which}`}>
        <h4 id={`b-${which}`}>{t(which === 'yes' ? 'ifTrue' : 'ifFalse')}</h4>
        <Show when={steps().length} fallback={<p>{t('emptyBranch')}</p>}>
          <ol>{list(steps, () => mainKeys(), set)}</ol>
        </Show>
        <button type="button" onClick={() => add(steps(), set)}>{t(which === 'yes' ? 'addToTrue' : 'addToFalse')}</button>
      </section>
    );
  };

  return (
    <main>
      <header>
        <h1>{t('title')}</h1>
        <button type="button" lang={locale() === 'en' ? 'fr' : 'en'} onClick={() => setLocale(locale() === 'en' ? 'fr' : 'en')}>{t('switchLang')}</button>
      </header>
      <form novalidate onSubmit={(e) => { e.preventDefault(); setSubmitted(true); setStatus(name().trim() ? t('saved') ?? '' : ''); }}>
        <div class="row">
          <label for="wf-name">{t('name')}</label>
          {/* Solid 2 renders aria-invalid={true} as aria-invalid="" (= false for AT): pass the string */}
          <input id="wf-name" value={name()} onInput={(e) => setName(e.currentTarget.value)} required
            aria-invalid={invalid() ? 'true' : undefined} aria-describedby={invalid() ? 'wf-name-error' : undefined} />
          <button type="submit">{t('save')}</button>
        </div>
        <Show when={invalid()}><p id="wf-name-error" class="error">{t('nameRequired')}</p></Show>
      </form>
      <section class="card" aria-labelledby="trigger-title">
        <h2 id="trigger-title">{t('trigger')} — {t('triggerDesc')}</h2>
        <p>{t('publishes')} <For each={TRIGGER_KEYS}>{(k) => <code>{k} </code>}</For></p>
      </section>
      <ol data-testid="chain">{list(chain, (i) => [...TRIGGER_KEYS, ...chain().slice(0, i).map(keyOf)], setChain)}</ol>
      <div class="row">
        <button type="button" onClick={() => add(chain(), setChain)}>{t('addReaction')}</button>
        <Show when={!cond()}><button type="button" onClick={() => setCond({ yes: [], no: [] })}>{t('addCondition')}</button></Show>
      </div>
      <Show when={cond()}>
        <section class="card" aria-labelledby="cond-title">
          <h3 id="cond-title">{t('condition')}</h3>
          <div class="branches">{branch('yes')}{branch('no')}</div>
          <button type="button" onClick={() => setCond(null)}>{t('removeCondition')}</button>
        </section>
      </Show>
      <p role="status" class="sr-only">{status()}</p>
    </main>
  );
}
