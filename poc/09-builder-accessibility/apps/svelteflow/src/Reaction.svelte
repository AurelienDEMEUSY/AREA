<script lang="ts">
  import { Handle, Position, type NodeProps } from '@xyflow/svelte';
  let { data }: NodeProps = $props();
</script>
<div class="n"><Handle type="target" position={Position.Left} />{data.label}<Handle type="source" position={Position.Right} /></div>
