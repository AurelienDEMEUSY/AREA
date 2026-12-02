export type Step = { id: number };
export const TRIGGER_KEYS = ['trigger.subject', 'trigger.from'];
export const keyOf = (s: Step) => `node_${s.id}.message_id`;
// Built in code: "{{" would clash with Svelte/i18n template interpolation.
export const tpl = (k: string) => '{{ ' + k + ' }}';
