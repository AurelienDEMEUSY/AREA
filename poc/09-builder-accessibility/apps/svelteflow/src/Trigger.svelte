<script lang="ts">
  import { Handle, Position, type NodeProps } from '@xyflow/svelte';
  let { data }: NodeProps = $props();
</script>
<div class="n">{data.label}<Handle type="source" position={Position.Right} /></div>
