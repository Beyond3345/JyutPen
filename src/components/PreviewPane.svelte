<script lang="ts">
  import { store } from '../lib/lesson.svelte'
  import Icon from './Icon.svelte'
  import IconButton from './IconButton.svelte'
  import PreviewRow from './PreviewRow.svelte'

  const empty = $derived(!store.lesson.text.trim())

  // the preview is one stop for Tab: it goes to the character used last, and the
  // arrow keys, Home and End move among the characters and the kinds of the rows
  const STOPS = '.char, .tag'
  let rows: HTMLElement
  let last: HTMLElement | null = null
  let inside = $state(false)
  // offsetParent: Present hides the kinds
  const stops = (row: Element | null) => [...(row?.querySelectorAll<HTMLElement>(STOPS) ?? [])].filter(x => x.offsetParent)

  function onfocusin(e: FocusEvent) {
    const stop = (e.target as Element).closest<HTMLElement>(STOPS)
    inside = !!stop
    if (stop) last = stop
    else if (rows.matches(':focus-visible')) (last?.isConnected ? last : rows.querySelector<HTMLElement>(STOPS))?.focus()
    // a click beside the text: the pane keeps no focus, or the next key would draw its frame
    else rows.blur()
  }

  function onkeydown(e: KeyboardEvent) {
    const stop = (e.target as Element).closest<HTMLElement>(STOPS)
    if (!stop || e.metaKey || e.ctrlKey || e.altKey) return
    const row = stop.closest('.row')!, line = stops(row), k = line.indexOf(stop)
    const beside = (up: boolean) => {
      let r: Element | null = row
      do r = up ? r.previousElementSibling : r.nextElementSibling
      while (r && !r.querySelector(STOPS))
      return stops(r)
    }
    let to: HTMLElement | undefined
    if (e.key === 'ArrowLeft') to = line[k - 1] ?? beside(true).at(-1)
    else if (e.key === 'ArrowRight') to = line[k + 1] ?? beside(false)[0]
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const other = beside(e.key === 'ArrowUp')
      to = other[Math.min(k, other.length - 1)]
    } else if (e.key === 'Home') to = line[0]
    else if (e.key === 'End') to = line.at(-1)
    else return
    e.preventDefault()
    to?.focus()
  }
</script>

<section aria-label="Preview" lang="zh-HK" style:--size="{store.size}px">
  {#if !store.present}
    <div class="toolbar">
      <span class="barred">Preview</span>
      <span class="grow"></span>
      <IconButton icon="minus" label="Smaller text" onclick={() => store.setSize(store.size - 4)} />
      <IconButton icon="plus" label="Larger text" onclick={() => store.setSize(store.size + 4)} />
      <IconButton icon="presentation" label="Present (Esc to leave)" onclick={() => store.setPresent(true)} />
    </div>
  {:else}
    <div class="leave">
      <IconButton icon={store.quiz ? 'eye' : 'eye-off'} label={store.quiz ? 'Show all readings (H)' : 'Hide the readings (H)'}
        onclick={() => store.setQuiz(!store.quiz)} />
      <IconButton icon="x" label="Leave Present (Esc)" onclick={() => store.setPresent(false)} />
    </div>
  {/if}

  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div class="rows" bind:this={rows} role="group" aria-label="Characters; the arrow keys move among them"
    tabindex={inside ? -1 : 0} {onfocusin} onfocusout={() => (inside = false)} {onkeydown}>
    {#if store.loadError}
      <div class="state error" role="alert">
        <Icon name="triangle-alert" size={22} />
        <p><strong>The dictionary could not be loaded.</strong></p>
        <p>{store.loadError}</p>
        <button class="btn" onclick={() => store.retry()}>Try again</button>
        <p>The app needs macOS 13.3 or later, or an up-to-date Microsoft Edge WebView2 on Windows.</p>
      </div>
    {:else if !store.ready}
      <div class="state"><Icon name="loader-circle" size={22} /><p>Loading dictionary…</p></div>
    {:else if empty}
      <div class="state">
        <p class="big">粵</p>
        <p>Type Cantonese on the left, one word or sentence per line.</p>
        <p>Each line appears here with its Jyutping; click a character to correct it.</p>
      </div>
    {:else}
      {#each store.rows as row, r (r)}<PreviewRow {row} {r} />{/each}
    {/if}
  </div>
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  .toolbar {
    display: flex;
    align-items: center;
    gap: 14px;
    height: 44px;
    padding: 8px 12px 0 28px;
    flex-wrap: nowrap;
  }
  .leave {
    position: fixed;
    top: 8px;
    right: 20px;
    z-index: 5;
    display: flex;
    gap: 8px;
  }
  .leave :global(.btn) {
    width: 44px;
    height: 44px;
  }
  .grow {
    flex: 1;
  }
  .rows {
    flex: 1;
    overflow-y: auto;
    padding: 10px 28px 40px;
  }
  .state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    height: 100%;
    color: var(--text-2);
    text-align: center;
  }
  .state p {
    margin: 2px 0;
    max-width: 420px;
  }
  .state .btn {
    margin: 10px 0;
  }
  .state.error {
    color: var(--missing);
  }
  .state.error p {
    color: var(--text);
  }
  /* the character under its reading bar, as in the icon */
  .big {
    position: relative;
    padding-top: 18px;
    font-family: var(--font-han);
    font-size: 64px;
    line-height: 1.2;
    color: var(--text);
  }
  .big::before {
    content: '';
    position: absolute;
    top: 0;
    left: 50%;
    width: 30px;
    height: 7px;
    margin-left: -15px;
    border-radius: 4px;
    background: var(--brand);
  }
  :global(.present) .rows {
    padding: 40px 6vw;
  }
</style>
