<script lang="ts">
  import { _ } from 'svelte-i18n';
  import { Label, Select } from 'bits-ui';
  import { keyOf, tpl, type Step } from './model';

  let { step, n, upstream, value, onmap, onremove }: {
    step: Step; n: number; upstream: string[]; value?: string; onmap: (k: string) => void; onremove: () => void;
  } = $props();
  const selId = `sel-${step.id}`;
</script>

<li class="card" data-testid="reaction">
  <h3>{$_('reaction', { values: { n } })} — {$_('reactionDesc')}</h3>
  <div class="row">
    <Label.Root for={selId}>{$_('source')}</Label.Root>
    <Select.Root type="single" {value} onValueChange={onmap} items={upstream.map((k) => ({ value: k, label: tpl(k) }))}>
      <Select.Trigger id={selId}>{value ? tpl(value) : $_('choose')} <span aria-hidden="true">▾</span></Select.Trigger>
      <Select.Portal>
        <Select.Content>
          {#each upstream as k (k)}
            <Select.Item value={k} label={tpl(k)}>{tpl(k)}</Select.Item>
          {/each}
        </Select.Content>
      </Select.Portal>
    </Select.Root>
    <button type="button" onclick={onremove}>{$_('remove', { values: { n } })}</button>
  </div>
  {#if value}<p>→ <code class="preview" data-testid="mapping-preview">{tpl(value)}</code></p>{/if}
  <p>{$_('publishes')} <code>{keyOf(step)}</code></p>
</li>
