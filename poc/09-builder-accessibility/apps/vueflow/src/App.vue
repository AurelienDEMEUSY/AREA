<script setup lang="ts">
import { ref } from 'vue';
import { VueFlow, Handle, Position, useVueFlow, type Edge, type Node } from '@vue-flow/core';

// Default (library) a11y only: no custom aria-labels on handles.
const nodes = ref<Node[]>([
  { id: 't', type: 'trigger', position: { x: 0, y: 150 }, data: { label: 'Trigger: new email' } },
  { id: 'r1', type: 'reaction', position: { x: 200, y: 150 }, data: { label: 'Reaction 1' } },
  { id: 'c', type: 'condition', position: { x: 400, y: 150 }, data: { label: 'Condition: subject contains invoice' } },
  { id: 'r2', type: 'reaction', position: { x: 650, y: 50 }, data: { label: 'Reaction 2 (if true)' } },
  { id: 'r3', type: 'reaction', position: { x: 650, y: 250 }, data: { label: 'Reaction 3 (if false)' } },
]);
const edges = ref<Edge[]>([
  { id: 't-r1', source: 't', target: 'r1' },
  { id: 'r1-c', source: 'r1', target: 'c' },
  { id: 'c-r2', source: 'c', sourceHandle: 'true', target: 'r2', label: 'true' },
  { id: 'c-r3', source: 'c', sourceHandle: 'false', target: 'r3', label: 'false' },
]);
const { onConnect, addEdges } = useVueFlow();
onConnect((c) => addEdges([c]));
function add() {
  const n = nodes.value.filter((x) => x.type === 'reaction').length + 1;
  nodes.value = [...nodes.value, { id: `r${n}`, type: 'reaction', position: { x: 900, y: 50 + 60 * (n - 4) }, data: { label: `Reaction ${n}` } }];
}
</script>

<template>
  <main>
    <h1>Workflow builder (Vue Flow)</h1>
    <button type="button" @click="add">Add reaction</button>
    <div style="width: 1150px; height: 420px; border: 1px solid #555">
      <VueFlow v-model:nodes="nodes" v-model:edges="edges">
        <template #node-trigger="{ data }"><div class="n">{{ data.label }}<Handle type="source" :position="Position.Right" /></div></template>
        <template #node-reaction="{ data }">
          <div class="n"><Handle type="target" :position="Position.Left" />{{ data.label }}<Handle type="source" :position="Position.Right" /></div>
        </template>
        <template #node-condition="{ data }">
          <div class="n"><Handle type="target" :position="Position.Left" />{{ data.label }}
            <Handle id="true" type="source" :position="Position.Right" :style="{ top: '30%' }" />
            <Handle id="false" type="source" :position="Position.Right" :style="{ top: '70%' }" />
          </div>
        </template>
      </VueFlow>
    </div>
  </main>
</template>
