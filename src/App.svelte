<script lang="ts">
  import { onMount } from 'svelte'
  import { store, fontById } from './lib/lesson.svelte'
  import { composing, onMenuUndo, setWindowTitle, useFont } from './lib/platform'
  import { FieldHistory } from './lib/history'
  import Header from './components/Header.svelte'
  import TextPane from './components/TextPane.svelte'
  import PreviewPane from './components/PreviewPane.svelte'
  import CorrectionPopover from './components/CorrectionPopover.svelte'
  import CorrectionsDialog from './components/CorrectionsDialog.svelte'
  import SettingsDialog from './components/SettingsDialog.svelte'
  import Toast from './components/Toast.svelte'
  import UpdateDialog from './components/UpdateDialog.svelte'

  onMount(() => {
    store.init()
    onMenuUndo(undo)
  })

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

  // behind an open dialog and in Present a change would not be seen, or not expected
  const away = () => store.present || !!document.querySelector('dialog[open]')

  const fields = new FieldHistory()
  const field = (t: EventTarget | null) => (t instanceof HTMLInputElement && t.type === 'text' ? t : null)

  /** Undo or Redo, of the keys, the Edit menu of macOS and the context menu of Windows: a
      one-line field has its own; anywhere else it is that of the lesson text and its corrections */
  function undo(back: boolean) {
    const f = field(document.activeElement)
    if (f) {
      if (fields.step(f, back)) f.dispatchEvent(new Event('input', { bubbles: true }))
    } else if (!away()) {
      if (back) store.undo()
      else store.redo()
    }
  }

  function onbeforeinput(e: InputEvent) {
    if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') {
      e.preventDefault()
      undo(e.inputType === 'historyUndo')
    } else if (!e.isComposing && !e.inputType.includes('Composition')) oncompositionstart(e)
  }

  // what an input method composes is one step
  const oncompositionstart = (e: Event) => { const f = field(e.target); if (f) fields.before(f) }
  const oninput = (e: Event) => { const f = field(e.target); if (f) fields.changed(f, performance.now()) }

  function onkeydown(e: KeyboardEvent) {
    if (composing(e)) return
    // An Escape used here must not go on to macOS, which leaves full screen by it: after
    // Present the window went back in, as both switched it. WebKit passes on the one that
    // closes a dialog too, so that is done here (the last one open is in front).
    if (e.key === 'Escape') {
      const dialog = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1)
      if (e.repeat || dialog || store.editor || store.present) e.preventDefault()
      if (e.repeat) return
      if (dialog) dialog.close()
      else if (store.editor) store.closeEditor()
      else if (store.present) store.setPresent(false)
    }
    const key = e.key.toLowerCase()
    if ((e.metaKey || e.ctrlKey) && key === 's') {
      e.preventDefault()
      store.save(e.shiftKey)
    }
    // on a Mac, Ctrl+N, O, P and Y edit or move about in the text, so only Cmd counts there
    if ((mac ? e.metaKey : e.ctrlKey) && !e.altKey && (key === 'z' || key === 'y')) {
      e.preventDefault()
      undo(key === 'z' && !e.shiftKey)
    }
    if ((mac ? e.metaKey : e.ctrlKey) && !e.altKey && !e.shiftKey && ['n', 'o', 'p', ','].includes(key)) {
      e.preventDefault()
      if (away() || e.repeat) return
      if (key === ',') store.settingsOpen = true
      else if (!store.ready) return
      else if (key === 'n') store.newLesson()
      else if (key === 'o') store.open()
      else if (!store.exporting) store.generate()
    }
    if (store.present && key === 'h' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) store.setQuiz(!store.quiz)
  }
</script>

<svelte:window {onkeydown} {onbeforeinput} {oncompositionstart} {oninput} />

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
