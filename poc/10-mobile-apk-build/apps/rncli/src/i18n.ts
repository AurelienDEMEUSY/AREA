import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'react-native-localize';

const resources = {
  en: { translation: {
    workflows: 'Workflows', settings: 'Settings', serverUrl: 'Server URL',
    save: 'Save', saved: 'Saved', saveA11y: 'Save the server address',
    toggleA11y: 'Enable workflow {{name}}',
  } },
  fr: { translation: {
    workflows: 'Workflows', settings: 'Réglages', serverUrl: 'Adresse du serveur',
    save: 'Enregistrer', saved: 'Enregistré', saveA11y: "Enregistrer l'adresse du serveur",
    toggleA11y: 'Activer le workflow {{name}}',
  } },
};

i18n.use(initReactI18next).init({
  resources,
  lng: getLocales()[0]?.languageCode === 'fr' ? 'fr' : 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
