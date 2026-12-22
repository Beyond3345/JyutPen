<script lang="ts">
  import { tick } from 'svelte'
  import { store } from '../lib/lesson.svelte'

  let area: HTMLTextAreaElement

  // keeps the preview on the line being typed; only the preview scrolls, as a window
  // zoomed by a pinch on Windows would otherwise pan away from the text
  function follow() {
    const n = area.value.slice(0, area.selectionStart).split('\n').length - 1
    document.querySelector(`.row[data-row="${n}"]`)?.scrollIntoView({ block: 'nearest', container: 'nearest' })
  }

  async function changed() {
    store.textChanged(area.value, area.value.slice(0, area.selectionEnd))
    await tick()
    follow()
  }

  // an input method's composing text is not read until it is committed
  const oninput = (e: Event) => { if (!(e as InputEvent).isComposing) changed() }

  // Undo of the Edit menu; the keys are handled in App.svelte, for the whole window
  function onbeforeinput(e: InputEvent) {
    if (e.inputType !== 'historyUndo' && e.inputType !== 'historyRedo') return
    e.preventDefault()
    if (e.inputType === 'historyUndo') store.undo()
    else store.redo()
  }
</script>

<section aria-label="Lesson text" hidden={store.present}>
  <div class="head">
    <span class="barred">Text</span>
    <span class="hint">One word or sentence per line</span>
  </div>
  <textarea bind:this={area} value={store.pending ?? store.lesson.text} {oninput} {onbeforeinput} oncompositionend={changed} onkeyup={follow}
    onclick={follow} lang="zh-HK" spellcheck="false" aria-label="Lesson text, one entry per line"
    placeholder={'銀行\n我哋聽日去銀行。'}></textarea>
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-right: 1px solid var(--border);
    background: var(--surface);
  }
  .head {
    display: flex;
    align-items: baseline;
    gap: 10px;
    height: 44px;
    padding: 12px 16px 0;
  }
  .hint {
    min-width: 0;
    overflow: hidden;
    font-size: 12px;
    color: var(--text-3);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  textarea {
    flex: 1;
    resize: none;
    border: 0;
    padding: 8px 16px 16px;
    background: transparent;
    caret-color: var(--brand);
    font-family: var(--font-han);
    font-size: 19px;
    line-height: 1.75;
  }
  textarea:focus-visible {
    outline: 1px solid var(--text-3);
    outline-offset: -1px;
  }
  textarea::placeholder {
    color: var(--text-3);
  }
</style>
