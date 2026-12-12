<script lang="ts">
  import { UI_ICONS, iconFor, type IconDef } from './icons';

  interface Props {
    name?: string;
    role?: string;
    def?: IconDef;
    size?: number;
    title?: string;
  }
  let { name, role, def, size = 18, title }: Props = $props();
  const icon = $derived(def ?? (role ? iconFor(role) : (UI_ICONS[name ?? ''] ?? UI_ICONS.help!)));
</script>

<svg
  class="icon"
  width={size}
  height={size}
  viewBox="0 0 24 24"
  aria-hidden={title ? undefined : 'true'}
  role={title ? 'img' : undefined}
  fill={icon.fill ? 'currentColor' : 'none'}
  stroke={icon.fill ? 'none' : 'currentColor'}
  stroke-width="1.7"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  {#if title}<title>{title}</title>{/if}
  <path d={icon.d} />
</svg>

<style>
  .icon {
    display: inline-block;
    vertical-align: middle;
    flex: none;
  }
</style>
