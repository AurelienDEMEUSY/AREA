export const common = {
  en: { save: 'Save', saved: 'Saved', cancel: 'Cancel', loading: 'Loading…', error: 'Something went wrong.' },
  fr: { save: 'Enregistrer', saved: 'Enregistré', cancel: 'Annuler', loading: 'Chargement…', error: 'Une erreur est survenue.' },
} as const;
export type Locale = keyof typeof common;
