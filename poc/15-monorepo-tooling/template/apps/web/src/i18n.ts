import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { common } from '@area/shared';

const en = {
  title: 'Workflow builder', switchLang: 'Français', name: 'Workflow name', nameRequired: 'Name is required.',
  save: 'Save', saved: 'Workflow saved.', trigger: 'Trigger', triggerDesc: 'New email received (Gmail)',
  publishes: 'Publishes', reaction: 'Reaction {{n}}', reactionDesc: 'Send a Discord message',
  source: 'Message content', choose: 'Choose a value', remove: 'Remove reaction {{n}}', addReaction: 'Add reaction',
  addCondition: 'Add condition', condition: 'Condition: subject contains “invoice”', removeCondition: 'Remove condition',
  ifTrue: 'If true', ifFalse: 'If false', addToTrue: 'Add reaction (if true)', addToFalse: 'Add reaction (if false)',
  emptyBranch: 'No reaction: the workflow ends here.', added: 'Reaction {{n}} added.', removed: 'Reaction removed.',
};
const fr: typeof en = {
  title: 'Éditeur de workflow', switchLang: 'English', name: 'Nom du workflow', nameRequired: 'Le nom est obligatoire.',
  save: 'Enregistrer', saved: 'Workflow enregistré.', trigger: 'Déclencheur', triggerDesc: 'Nouvel e-mail reçu (Gmail)',
  publishes: 'Publie', reaction: 'Réaction {{n}}', reactionDesc: 'Envoyer un message Discord',
  source: 'Contenu du message', choose: 'Choisir une valeur', remove: 'Supprimer la réaction {{n}}', addReaction: 'Ajouter une réaction',
  addCondition: 'Ajouter une condition', condition: 'Condition : le sujet contient « facture »', removeCondition: 'Supprimer la condition',
  ifTrue: 'Si vrai', ifFalse: 'Si faux', addToTrue: 'Ajouter une réaction (si vrai)', addToFalse: 'Ajouter une réaction (si faux)',
  emptyBranch: 'Aucune réaction : le workflow s’arrête ici.', added: 'Réaction {{n}} ajoutée.', removed: 'Réaction supprimée.',
};

void i18n.use(initReactI18next).init({
  lng: 'en', fallbackLng: 'en', resources: { en: { translation: { ...common.en, ...en } }, fr: { translation: { ...common.fr, ...fr } } },
  interpolation: { escapeValue: false },
});
export default i18n;
