<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { Label, SelectContent, SelectItem, SelectItemText, SelectPortal, SelectRoot, SelectTrigger, SelectValue, SelectViewport } from 'reka-ui';
import { keyOf, tpl, type Step } from './model';

const props = defineProps<{ step: Step; n: number; upstream: string[]; value?: string }>();
const emit = defineEmits<{ map: [key: string]; remove: [] }>();
const { t } = useI18n();
const selId = `sel-${props.step.id}`;
</script>

<template>
  <li class="card" data-testid="reaction">
    <h3>{{ t('reaction', { n }) }} — {{ t('reactionDesc') }}</h3>
    <div class="row">
      <Label :for="selId">{{ t('source') }}</Label>
      <SelectRoot :model-value="value" @update:model-value="(k) => emit('map', String(k))">
        <SelectTrigger :id="selId"><SelectValue :placeholder="t('choose')" /> <span aria-hidden="true">▾</span></SelectTrigger>
        <SelectPortal>
          <SelectContent position="popper">
            <SelectViewport>
              <SelectItem v-for="k in upstream" :key="k" :value="k"><SelectItemText>{{ tpl(k) }}</SelectItemText></SelectItem>
            </SelectViewport>
          </SelectContent>
        </SelectPortal>
      </SelectRoot>
      <button type="button" @click="emit('remove')">{{ t('remove', { n }) }}</button>
    </div>
    <p v-if="value">→ <code class="preview" data-testid="mapping-preview">{{ tpl(value) }}</code></p>
    <p>{{ t('publishes') }} <code>{{ keyOf(step) }}</code></p>
  </li>
</template>
