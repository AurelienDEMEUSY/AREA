import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Label, ListBox, ListBoxItem, Popover, Select, SelectValue } from 'react-aria-components';

type Step = { id: number };
const TRIGGER_KEYS = ['trigger.subject', 'trigger.from'];
const keyOf = (s: Step) => `node_${s.id}.message_id`;
// Built in code: "{{" would clash with i18next/Vue/Angular interpolation syntax.
const tpl = (k: string) => '{{ ' + k + ' }}';
let nextId = 4;

function Reaction({ step, n, upstream, value, onMap, onRemove }: {
  step: Step; n: number; upstream: string[]; value?: string; onMap: (k: string) => void; onRemove: () => void;
}) {
  const { t } = useTranslation();
  return (
    <li className="card" data-testid="reaction">
      <h3>{t('reaction', { n })} — {t('reactionDesc')}</h3>
      <div className="row">
        <Select placeholder={t('choose')} selectedKey={value ?? null} onSelectionChange={(k) => onMap(String(k))}>
          <Label>{t('source')}</Label>
          <Button><SelectValue /> <span aria-hidden="true">▾</span></Button>
          <Popover>
            <ListBox>
              {upstream.map((k) => <ListBoxItem key={k} id={k}>{tpl(k)}</ListBoxItem>)}
            </ListBox>
          </Popover>
        </Select>
        <button type="button" onClick={onRemove}>{t('remove', { n })}</button>
      </div>
      {value && <p>→ <code className="preview" data-testid="mapping-preview">{tpl(value)}</code></p>}
      <p>{t('publishes')} <code>{keyOf(step)}</code></p>
    </li>
  );
}

export default function App() {
  const { t, i18n } = useTranslation();
  const [name, setName] = useState('');
  const [chain, setChain] = useState<Step[]>([{ id: 1 }]);
  const [cond, setCond] = useState<{ yes: Step[]; no: Step[] } | null>({ yes: [{ id: 2 }], no: [{ id: 3 }] });
  const [map, setMap] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [status, setStatus] = useState('');
  const invalid = submitted && !name.trim();

  useEffect(() => { document.documentElement.lang = i18n.language; }, [i18n.language]);

  const mainKeys = [...TRIGGER_KEYS, ...chain.map(keyOf)];
  const list = (steps: Step[], upstreamOf: (i: number) => string[], set: (s: Step[]) => void) =>
    steps.map((s, i) => (
      <Reaction key={s.id} step={s} n={i + 1} upstream={upstreamOf(i)} value={map[s.id]}
        onMap={(k) => setMap({ ...map, [s.id]: k })}
        onRemove={() => { set(steps.filter((x) => x !== s)); setStatus(t('removed')); }} />
    ));
  const add = (steps: Step[], set: (s: Step[]) => void) => {
    set([...steps, { id: nextId++ }]);
    setStatus(t('added', { n: steps.length + 1 }));
  };
  const branch = (which: 'yes' | 'no', label: string, addLabel: string) => (
    <section className="branch" role="group" aria-labelledby={`b-${which}`}>
      <h4 id={`b-${which}`}>{label}</h4>
      {cond![which].length ? (
        <ol>{list(cond![which], () => mainKeys, (s) => setCond({ ...cond!, [which]: s }))}</ol>
      ) : <p>{t('emptyBranch')}</p>}
      <button type="button" onClick={() => add(cond![which], (s) => setCond({ ...cond!, [which]: s }))}>{addLabel}</button>
    </section>
  );

  return (
    <main>
      <header>
        <h1>{t('title')}</h1>
        <button type="button" lang={i18n.language === 'en' ? 'fr' : 'en'}
          onClick={() => i18n.changeLanguage(i18n.language === 'en' ? 'fr' : 'en')}>{t('switchLang')}</button>
      </header>
      <form noValidate onSubmit={(e) => { e.preventDefault(); setSubmitted(true); setStatus(name.trim() ? t('saved') : ''); }}>
        <div className="row">
          <label htmlFor="wf-name">{t('name')}</label>
          <input id="wf-name" value={name} onChange={(e) => setName(e.target.value)} required
            aria-invalid={invalid} aria-describedby={invalid ? 'wf-name-error' : undefined} />
          <button type="submit">{t('save')}</button>
        </div>
        {invalid && <p id="wf-name-error" className="error">{t('nameRequired')}</p>}
      </form>
      <section className="card" aria-labelledby="trigger-title">
        <h2 id="trigger-title">{t('trigger')} — {t('triggerDesc')}</h2>
        <p>{t('publishes')} {TRIGGER_KEYS.map((k) => <code key={k}>{k} </code>)}</p>
      </section>
      <ol data-testid="chain">{list(chain, (i) => [...TRIGGER_KEYS, ...chain.slice(0, i).map(keyOf)], setChain)}</ol>
      <div className="row">
        <button type="button" onClick={() => add(chain, setChain)}>{t('addReaction')}</button>
        {!cond && <button type="button" onClick={() => setCond({ yes: [], no: [] })}>{t('addCondition')}</button>}
      </div>
      {cond && (
        <section className="card" aria-labelledby="cond-title">
          <h3 id="cond-title">{t('condition')}</h3>
          <div className="branches">
            {branch('yes', t('ifTrue'), t('addToTrue'))}
            {branch('no', t('ifFalse'), t('addToFalse'))}
          </div>
          <button type="button" onClick={() => setCond(null)}>{t('removeCondition')}</button>
        </section>
      )}
      <p role="status" className="sr-only">{status}</p>
    </main>
  );
}
