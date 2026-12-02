<script setup lang="ts">
import { computed, reactive, ref, watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import Reaction from './Reaction.vue';
import { TRIGGER_KEYS, keyOf, type Step } from './model';

const { t, locale } = useI18n();
const name = ref('');
const chain = ref<Step[]>([{ id: 1 }]);
const cond = ref<{ yes: Step[]; no: Step[] } | null>(null);
const map = reactive<Record<number, string>>({});
const submitted = ref(false);
const status = ref('');
let nextId = 2;

const invalid = computed(() => submitted.value && !name.value.trim());
const mainKeys = computed(() => [...TRIGGER_KEYS, ...chain.value.map(keyOf)]);
watchEffect(() => { document.documentElement.lang = locale.value; });

function add(steps: Step[]) { steps.push({ id: nextId++ }); status.value = t('added', { n: steps.length }); }
function remove(steps: Step[], s: Step) { steps.splice(steps.indexOf(s), 1); status.value = t('removed'); }
function save() { submitted.value = true; status.value = name.value.trim() ? t('saved') : ''; }
const toggle = () => { locale.value = locale.value === 'en' ? 'fr' : 'en'; };
</script>

<template>
  <main>
    <header>
      <h1>{{ t('title') }}</h1>
      <button type="button" :lang="locale === 'en' ? 'fr' : 'en'" @click="toggle">{{ t('switchLang') }}</button>
    </header>
    <form novalidate @submit.prevent="save">
      <div class="row">
        <label for="wf-name">{{ t('name') }}</label>
        <input id="wf-name" v-model="name" required :aria-invalid="invalid" :aria-describedby="invalid ? 'wf-name-error' : undefined" />
        <button type="submit">{{ t('save') }}</button>
      </div>
      <p v-if="invalid" id="wf-name-error" class="error">{{ t('nameRequired') }}</p>
    </form>
    <section class="card" aria-labelledby="trigger-title">
      <h2 id="trigger-title">{{ t('trigger') }} — {{ t('triggerDesc') }}</h2>
      <p>{{ t('publishes') }} <code v-for="k in TRIGGER_KEYS" :key="k">{{ k }} </code></p>
    </section>
    <ol data-testid="chain">
      <Reaction v-for="(s, i) in chain" :key="s.id" :step="s" :n="i + 1" :value="map[s.id]"
        :upstream="[...TRIGGER_KEYS, ...chain.slice(0, i).map(keyOf)]"
        @map="(k) => (map[s.id] = k)" @remove="remove(chain, s)" />
    </ol>
    <div class="row">
      <button type="button" @click="add(chain)">{{ t('addReaction') }}</button>
      <button v-if="!cond" type="button" @click="cond = { yes: [], no: [] }">{{ t('addCondition') }}</button>
    </div>
    <section v-if="cond" class="card" aria-labelledby="cond-title">
      <h3 id="cond-title">{{ t('condition') }}</h3>
      <div class="branches">
        <section v-for="b in (['yes', 'no'] as const)" :key="b" class="branch" role="group" :aria-labelledby="`b-${b}`">
          <h4 :id="`b-${b}`">{{ t(b === 'yes' ? 'ifTrue' : 'ifFalse') }}</h4>
          <ol v-if="cond[b].length">
            <Reaction v-for="(s, i) in cond[b]" :key="s.id" :step="s" :n="i + 1" :value="map[s.id]" :upstream="mainKeys"
              @map="(k) => (map[s.id] = k)" @remove="remove(cond[b], s)" />
          </ol>
          <p v-else>{{ t('emptyBranch') }}</p>
          <button type="button" @click="add(cond[b])">{{ t(b === 'yes' ? 'addToTrue' : 'addToFalse') }}</button>
        </section>
      </div>
      <button type="button" @click="cond = null">{{ t('removeCondition') }}</button>
    </section>
    <p role="status" class="sr-only">{{ status }}</p>
  </main>
</template>
