<script lang="ts">
  import { untrack } from 'svelte'
  import { store, spanKey } from '../lib/lesson.svelte'
  import { composing } from '../lib/platform'
  import { python } from '../lib/python'
  import Icon from './Icon.svelte'

  let pop: HTMLDivElement | undefined = $state()
  let inputs: HTMLInputElement[] = $state([])
  let left = $state(0)
  let top = $state(0)

  const e = $derived(store.editor)
  const row = $derived(e ? store.rows[e.r] : null)
  const word = $derived(!!e && e.span.length > 1)
  const key = $derived(e && row ? spanKey(row, e.span) : '')
  const cand = $derived(e ? python.candidates(store.readingInput(), e.r, e.active) : null)

  // placed under the character, or above it when there is no room below, and
  // within the window when the character is scrolled out of it
  function place() {
    if (!pop || !e) return
    const a = e.anchor.getBoundingClientRect()
    const w = pop.offsetWidth, h = pop.offsetHeight
    left = Math.max(8, Math.min(a.left, innerWidth - w - 8))
    top = Math.max(8, Math.min(a.bottom + 6 + h > innerHeight ? a.top - h - 6 : a.bottom + 6, innerHeight - h - 8))
  }
  $effect(() => {
    void [e?.span.length, e?.active, e?.note, cand]
    place()
  })

  // it grows out of the character that was clicked
  let grownFrom: Element | null = null
  $effect(() => {
    const anchor = e?.anchor ?? null
    if (anchor === grownFrom || (anchor && !pop)) return
    grownFrom = anchor
    if (!anchor || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const a = anchor.getBoundingClientRect(), p = pop!
    // placed first, by the effect above
    untrack(() => (p.style.transformOrigin = `${a.left + a.width / 2 - left}px ${top < a.top ? '100%' : '0'}`))
    p.animate([{ opacity: 0, transform: 'scale(0.85)' }, {}], { duration: 140, easing: 'ease-out' })
  })

  // the field of the clicked character takes the focus when the editor opens
  let focused: number[] | null = null
  $effect(() => {
    if (!e || !pop || focused === e.span) return
    focused = e.span
    const box = pop.querySelector<HTMLInputElement>('.field.active input')
    box?.focus()
    box?.select()
  })

  function choose(s: string) {
    if (!e) return
    e.vals[e.active] = s
    if (!word) store.saveEditor([s])
  }

  const save = () => store.saveEditor(inputs.slice(0, e?.span.length ?? 0).map(i => i.value))

  // Tab stays among the fields and buttons, also where the system's Tab skips buttons
  function onkeydown(ev: KeyboardEvent) {
    if (ev.key !== 'Tab' || !pop) return
    ev.preventDefault()
    const all = [...pop.querySelectorAll<HTMLElement>('input, button:not(:disabled)')]
    const k = all.indexOf(document.activeElement as HTMLElement)
    all.at(ev.shiftKey ? Math.max(k, 0) - 1 : (k + 1) % all.length)?.focus()
  }

  function onmousedown(ev: MouseEvent) {
    const t = ev.target as Element
    if (e && pop && !pop.contains(t) && !t.closest('.char')) store.closeEditor(false)
  }
</script>

<svelte:window {onmousedown} onresize={place} onscrollcapture={place} />

{#if e && row}
  <div class="pop" bind:this={pop} style:left="{left}px" style:top="{top}px" role="dialog"
    aria-label="Correct the reading" tabindex="-1" {onkeydown}>
    <p class="scope">
      {#if word}
        Changes <strong>{key}</strong> here only
      {:else}
        Only this character, here
      {/if}
    </p>

    <div class="fields">
      {#each e.span as p, k (p)}
        <label class="field" class:active={p === e.active}>
          <span class="han">{row.items[p].c}</span>
          <input bind:this={inputs[k]} value={e.vals[p] ?? row.items[p].r ?? ''} spellcheck="false"
            aria-label="Jyutping of {row.items[p].c}" oninput={ev => (e.vals[p] = ev.currentTarget.value)}
            onfocus={() => (e.active = p)} onkeydown={ev => { if (ev.key === 'Enter' && !composing(ev)) save() }} />
        </label>
      {/each}
    </div>

    {#if cand && cand.all.length}
      <div class="chips" role="group" aria-label="Readings of {row.items[e.active].c}">
        {#each cand.all as s}
          <button class="chip" class:given={cand.given.includes(s)} onclick={() => choose(s)}
            title={s === cand.auto ? "xjyutping's reading" : cand.given.includes(s) ? 'Already used in this lesson' : ''}>
            {s}{#if s === cand.auto}<span class="auto">auto</span>{/if}
          </button>
        {/each}
      </div>
    {/if}

    {#if e.note}<p class="note" role="alert">{e.note}</p>{/if}

    <div class="actions">
      <div class="grow">
        <button class="btn ghost" disabled={!store.canWiden(-1)} onclick={() => store.widen(-1)}
          title="Add the character before, to correct them together"><Icon name="chevron-left" size={15} />Add</button>
        <button class="btn ghost" disabled={!store.canWiden(1)} onclick={() => store.widen(1)}
          title="Add the character after, to correct them together">Add<Icon name="chevron-right" size={15} /></button>
      </div>
      <button class="btn ghost" disabled={!store.hasCorrection(e.r, e.span)} onclick={() => store.apply(e.r, e.span, null)}>Reset</button>
      <button class="btn" onclick={() => store.closeEditor()}>Cancel</button>
      <button class="btn primary" onclick={save}>Save</button>
    </div>
  </div>
{/if}

<style>
  .pop {
    position: fixed;
    z-index: 20;
    width: max-content;
    min-width: 300px;
    max-width: min(460px, calc(100vw - 16px));
    max-height: calc(100vh - 16px);
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    padding: 14px;
    border: 1px solid var(--border);
    border-radius: 16px;
    background: var(--surface);
    box-shadow: var(--shadow);
    outline: none;
  }
  .scope {
    margin: 0 0 12px;
    font-size: 13px;
    color: var(--text-2);
  }
  .scope strong {
    color: var(--text);
    font-family: var(--font-han);
    font-weight: 600;
  }
  .fields {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    /* a long word scrolls here, with the buttons in reach; the padding holds the focus rings */
    flex: 0 1 auto;
    min-height: 72px;
    overflow-y: auto;
    padding: 2px;
    margin: -2px -2px 10px;
  }
  .field {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }
  .han {
    font-family: var(--font-han);
    font-size: 24px;
    line-height: 1.2;
  }
  .field input {
    width: 6em;
    height: 30px;
    padding: 0 6px;
    border: 1px solid var(--track-off);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    font-family: var(--font-mono);
    font-size: 13px;
    text-align: center;
    outline: none;
  }
  .field.active input {
    border-color: var(--accent);
    background: var(--surface);
  }
  .field input:focus-visible {
    box-shadow: 0 0 0 2px var(--focus);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 12px;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 26px;
    padding: 0 9px;
    border: 1px solid var(--track-off);
    border-radius: 13px;
    background: transparent;
    font-family: var(--font-mono);
    font-size: 12.5px;
    cursor: pointer;
  }
  .chip:hover {
    border-color: var(--text-3);
    background: var(--hover);
  }
  .chip.given {
    border-color: var(--correct);
    color: var(--correct);
  }
  .auto {
    font-family: var(--font-ui);
    font-size: 10.5px;
    color: var(--text-3);
  }
  .note {
    margin: 0 0 12px;
    font-size: 12.5px;
    color: var(--warn-text);
  }
  .actions {
    display: flex;
    gap: 6px;
  }
  .actions .btn {
    height: 30px;
    padding: 0 12px;
  }
  .grow {
    flex: 1;
    display: flex;
    gap: 2px;
  }
</style>
