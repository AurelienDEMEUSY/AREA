<script lang="ts">
  import { SvelteFlow, type Edge, type Node } from '@xyflow/svelte';
  import '@xyflow/svelte/dist/style.css';
  import Trigger from './Trigger.svelte';
  import Reaction from './Reaction.svelte';
  import Condition from './Condition.svelte';

  // Default (library) a11y only: no custom aria-labels on handles.
  const nodeTypes = { trigger: Trigger, reaction: Reaction, condition: Condition };
  let nodes = $state.raw<Node[]>([
    { id: 't', type: 'trigger', position: { x: 0, y: 150 }, data: { label: 'Trigger: new email' } },
    { id: 'r1', type: 'reaction', position: { x: 200, y: 150 }, data: { label: 'Reaction 1' } },
    { id: 'c', type: 'condition', position: { x: 400, y: 150 }, data: { label: 'Condition: subject contains invoice' } },
    { id: 'r2', type: 'reaction', position: { x: 650, y: 50 }, data: { label: 'Reaction 2 (if true)' } },
    { id: 'r3', type: 'reaction', position: { x: 650, y: 250 }, data: { label: 'Reaction 3 (if false)' } },
  ]);
  let edges = $state.raw<Edge[]>([
    { id: 't-r1', source: 't', target: 'r1' },
    { id: 'r1-c', source: 'r1', target: 'c' },
    { id: 'c-r2', source: 'c', sourceHandle: 'true', target: 'r2', label: 'true' },
    { id: 'c-r3', source: 'c', sourceHandle: 'false', target: 'r3', label: 'false' },
  ]);
  function add() {
    const n = nodes.filter((x) => x.type === 'reaction').length + 1;
    nodes = [...nodes, { id: `r${n}`, type: 'reaction', position: { x: 900, y: 50 + 60 * (n - 4) }, data: { label: `Reaction ${n}` } }];
  }
</script>

<main>
  <h1>Workflow builder (Svelte Flow)</h1>
  <button type="button" onclick={add}>Add reaction</button>
  <div style="width: 1150px; height: 420px; border: 1px solid #555">
    <SvelteFlow bind:nodes bind:edges {nodeTypes} />
  </div>
</main>
