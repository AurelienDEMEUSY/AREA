import { useEffect, useState } from 'react';
import { Button, FlatList, SafeAreaView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import { WorkflowSchema } from '@area/shared';
import './src/i18n';

const WORKFLOWS = [
  { id: '1', name: 'GitHub → Discord' },
  { id: '2', name: 'Gmail → Slack' },
  { id: '3', name: 'Timer → Webhook' },
];
const KEY = 'serverUrl';
// Validates a sample payload with the shared Zod schema (proves Metro resolves the workspace package).
const SAMPLE_OK = WorkflowSchema.safeParse({ id: '1', name: 'x', enabled: true, createdAt: '2026-01-01T00:00:00.000Z' }).success;

export default function App() {
  const { t } = useTranslation();
  const [screen, setScreen] = useState<'list' | 'settings'>('list');
  const [enabled, setEnabled] = useState<Record<string, boolean>>({});
  const [url, setUrl] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => { void AsyncStorage.getItem(KEY).then((v) => setUrl(v ?? 'http://10.0.2.2:8080')); }, []);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.nav}>
        <Button title={t('workflows')} onPress={() => setScreen('list')} />
        <Button title={t('settings')} onPress={() => setScreen('settings')} />
      </View>
      {screen === 'list' ? (
        <FlatList
          data={WORKFLOWS}
          keyExtractor={(w) => w.id}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.text}>{item.name}{SAMPLE_OK ? '' : ' (!)'}</Text>
              <Switch
                accessibilityLabel={t('toggleA11y', { name: item.name })}
                value={!!enabled[item.id]}
                onValueChange={(v) => setEnabled({ ...enabled, [item.id]: v })}
              />
            </View>
          )}
        />
      ) : (
        <View style={styles.settings}>
          <Text nativeID="urlLabel" style={styles.text}>{t('serverUrl')}</Text>
          <TextInput
            accessibilityLabelledBy="urlLabel"
            style={styles.input}
            value={url}
            onChangeText={(v) => { setUrl(v); setSaved(false); }}
            autoCapitalize="none"
            keyboardType="url"
          />
          <Button
            title={t('save')}
            accessibilityLabel={t('saveA11y')}
            onPress={() => void AsyncStorage.setItem(KEY, url).then(() => setSaved(true))}
          />
          {saved && <Text accessibilityLiveRegion="polite" style={styles.text}>{t('saved')}</Text>}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff', paddingTop: 40 },
  nav: { flexDirection: 'row', justifyContent: 'space-around', padding: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, minHeight: 48 },
  text: { fontSize: 16, color: '#111' },
  settings: { padding: 16, gap: 12 },
  input: { borderWidth: 1, borderColor: '#555', padding: 12, fontSize: 16, color: '#111' },
});
