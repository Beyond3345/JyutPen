<script lang="ts">
  import { onMount } from 'svelte'
  import { store, fontById } from './lib/lesson.svelte'
  import { composing, setWindowTitle, useFont } from './lib/platform'
  import Header from './components/Header.svelte'
  import TextPane from './components/TextPane.svelte'
  import PreviewPane from './components/PreviewPane.svelte'
  import CorrectionPopover from './components/CorrectionPopover.svelte'
  import CorrectionsDialog from './components/CorrectionsDialog.svelte'
  import SettingsDialog from './components/SettingsDialog.svelte'
  import Toast from './components/Toast.svelte'
  import UpdateDialog from './components/UpdateDialog.svelte'

  onMount(() => void store.init())

  // the file name or the title, and a dot while there are unsaved changes
  $effect(() => {
    const name = store.path ? store.path.split(/[\\/]/).pop()! : store.lesson.title || 'Untitled lesson'
    setWindowTitle(`${name}${store.dirty ? ' •' : ''} — 粵筆 · JyutPen`)
  })

  // the chosen fonts of the lesson, in the window as in the PDF
  // (again once an installed font is found)
  $effect(() => {
    void store.installed[store.lesson.chineseFont]
    useFont('--chinese-font', fontById(store.lesson.chineseFont))
  })
  $effect(() => void useFont('--jyutping-font', fontById(store.lesson.jyutpingFont)))

  function onkeydown(e: KeyboardEvent) {
    if (composing(e)) return
    if (e.key === 'Escape') {
      if (store.editor) store.closeEditor()
      else if (store.present) store.setPresent(false)
    }
    const key = e.key.toLowerCase()
    if ((e.metaKey || e.ctrlKey) && key === 's') {
      e.preventDefault()
      store.save(e.shiftKey)
    }
    // a one-line field keeps its own undo; the lesson text and its corrections have this one
    if ((e.metaKey || e.ctrlKey) && (key === 'z' || key === 'y') && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault()
      if (key === 'y' || e.shiftKey) store.redo()
      else store.undo()
    }
    if (store.present && key === 'h' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) store.setQuiz(!store.quiz)
  }
</script>

<svelte:window {onkeydown} />

<div class="app" class:present={store.present}>
  <Header />
  <main>
    <TextPane />
    <PreviewPane />
  </main>
</div>
<CorrectionPopover />
<CorrectionsDialog />
<SettingsDialog />
<Toast />
<UpdateDialog />

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  main {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(240px, 32%) 1fr;
  }
  .present main {
    grid-template-columns: 1fr;
    background: var(--surface);
  }
</style>
