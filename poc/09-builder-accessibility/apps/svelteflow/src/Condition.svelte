<script lang="ts">
  import { Handle, Position, type NodeProps } from '@xyflow/svelte';
  let { data }: NodeProps = $props();
</script>
<div class="n"><Handle type="target" position={Position.Left} />{data.label}
  <Handle type="source" id="true" position={Position.Right} style="top: 30%" />
  <Handle type="source" id="false" position={Position.Right} style="top: 70%" />
</div>
