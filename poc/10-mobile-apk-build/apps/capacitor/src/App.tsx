import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Preferences } from '@capacitor/preferences';

const WORKFLOWS = ['GitHub → Discord', 'Gmail → Slack', 'Timer → Webhook'];

export default function App() {
  const { t } = useTranslation();
  const [screen, setScreen] = useState<'list' | 'settings'>('list');
  const [enabled, setEnabled] = useState<Record<string, boolean>>({});
  const [url, setUrl] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    Preferences.get({ key: 'serverUrl' }).then(({ value }) => setUrl(value ?? 'http://10.0.2.2:8080'));
  }, []);

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 16, color: '#111' }}>
      <nav style={{ display: 'flex', justifyContent: 'space-around' }}>
        <button onClick={() => setScreen('list')}>{t('workflows')}</button>
        <button onClick={() => setScreen('settings')}>{t('settings')}</button>
      </nav>
      {screen === 'list' ? (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {WORKFLOWS.map((w) => (
            <li key={w} style={{ display: 'flex', justifyContent: 'space-between', minHeight: 48, alignItems: 'center' }}>
              <span>{w}</span>
              <input
                type="checkbox"
                role="switch"
                aria-label={t('toggleA11y', { name: w })}
                checked={!!enabled[w]}
                onChange={(e) => setEnabled({ ...enabled, [w]: e.target.checked })}
                style={{ width: 32, height: 32 }}
              />
            </li>
          ))}
        </ul>
      ) : (
        <section style={{ display: 'grid', gap: 12 }}>
          <label htmlFor="url">{t('serverUrl')}</label>
          <input id="url" type="url" value={url} onChange={(e) => { setUrl(e.target.value); setSaved(false); }} style={{ padding: 12 }} />
          <button
            aria-label={t('saveA11y')}
            onClick={() => Preferences.set({ key: 'serverUrl', value: url }).then(() => setSaved(true))}
          >
            {t('save')}
          </button>
          <p aria-live="polite">{saved ? t('saved') : ''}</p>
        </section>
      )}
    </main>
  );
}
