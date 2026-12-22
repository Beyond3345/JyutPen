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

  const mac = navigator.platform.startsWith('Mac')

  function onkeydown(e: KeyboardEvent) {
    if (composing(e)) return
    if (e.key === 'Escape') {
      if (store.editor) store.closeEditor()
      else if (store.present) store.setPresent(false)
    }
    const key = e.key.toLowerCase()
    // behind an open dialog and in Present a change would not be seen, or not expected
    const away = store.present || !!document.querySelector('dialog[open]')
    if ((e.metaKey || e.ctrlKey) && key === 's') {
      e.preventDefault()
      store.save(e.shiftKey)
    }
    // a one-line field keeps its own undo; the lesson text and its corrections have this one
    if ((e.metaKey || e.ctrlKey) && (key === 'z' || key === 'y') && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault()
      if (away) return
      if (key === 'y' || e.shiftKey) store.redo()
      else store.undo()
    }
    // on a Mac, Ctrl+N, O and P move about in the text, so only Cmd counts there
    if ((mac ? e.metaKey : e.ctrlKey) && !e.altKey && !e.shiftKey && ['n', 'o', 'p', ','].includes(key)) {
      e.preventDefault()
      if (away || e.repeat) return
      if (key === ',') store.settingsOpen = true
      else if (!store.ready) return
      else if (key === 'n') store.newLesson()
      else if (key === 'o') store.open()
      else if (!store.exporting) store.generate()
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
