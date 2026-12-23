// The state of the window: the lesson, its file, the readings derived from it
// by py/app.py, the correction editor, and the actions the components call.
// The rules of the corrections live in py/app.py; this module only applies
// what the teacher chose and keeps the corrections database in step.
import { tick } from 'svelte'
import { python, startPython } from './python'
import { TAURI, kv, appVersion, commands, askSaveDiscard, askClearHistory, setFullscreen, onLeaveFullscreen, loadFont, systemFont, type KV } from './platform'
import type { Font, Item, Kind, Lesson, PdfOption, Row } from './types'
import { initialSpan, localDay, spanKey, widened } from './positions'
import { History, movedRecords, type Step } from './history'
import fontList from '../../py/fonts.json'
import { updater } from './update.svelte'

export const KIND_LABEL: Record<Kind, string> = { char: 'Character', word: 'Word', sentence: 'Sentence' }
export const FONTS = fontList as Font[]

// the app icons, src-tauri/icons/marks/<key>-light.svg and -dark.svg
export type AppIcon = 'A' | 'B' | 'E' | 'G'
export const APP_ICONS: [AppIcon, string][] = [['A', '粵'], ['B', 'J'], ['E', 'Practice cell'], ['G', 'Seal']]
export const markUrl = (mark: AppIcon, dark: boolean) =>
  new URL(`../../src-tauri/icons/marks/${mark}-${dark ? 'dark' : 'light'}.svg`, import.meta.url).href
export const fontById = (id: string) => FONTS.find(f => f.id === id)!
const defaultFont = (kind: Font['kind']) => FONTS.find(f => f.kind === kind && f.default)!.id

/** the message for a commercial font that is not installed on this computer */
export const notInstalled = (f: Font) => `${f.name} is not installed on this computer. It is a commercial font `
  + `(${f.vendor}) that the app may not include, so you must buy and install it yourself, then choose it again in Settings.`
const KIND_ORDER: (Kind | undefined)[] = [undefined, 'char', 'word', 'sentence']

// --- state ------------------------------------------------------------------

export type Editor = {
  r: number
  span: number[]
  active: number
  asked: string[] // syllables xjyutping does not know that the next Save accepts
  vals: Record<number, string> // what was typed, kept when the editor redraws
  note: string
  anchor: Element // the clicked character
}

/** a new lesson keeps the author, the students' language, the fonts, the reading settings and the PDF settings */
function blank(prev: Lesson | null): Lesson {
  return { format: 2, title: '', author: prev?.author ?? '', date: '', audience: prev?.audience ?? 'en',
    toneChart: prev?.toneChart ?? false, evenSpacing: prev?.evenSpacing ?? true, fancy: prev?.fancy ?? true,
    separatePages: prev?.separatePages ?? false, chineseFont: prev?.chineseFont ?? defaultFont('chinese'),
    jyutpingFont: prev?.jyutpingFont ?? defaultFont('jyutping'), script: prev?.script ?? 'auto', lazy: prev?.lazy ?? 'off', text: '', words: {}, spots: {}, kinds: {} }
}

export { groupAt, spanKey } from './positions'

/** what Undo brings back: the text and its corrections, not the title or the settings */
type Doc = Pick<Lesson, 'text' | 'words' | 'spots' | 'kinds'>

const clampSize = (px: number) => Math.max(16, Math.min(72, px))

class Store {
  lesson = $state<Lesson>(blank(null))
  path = $state<string | null>(null)
  dirty = $state(false)
  size = $state(28)
  fancyPreview = $state(true)
  /** the app's icon: A, or one of the other marks of src-tauri/icons/marks */
  appIcon = $state<AppIcon>('A')
  ready = $state(false)
  loadError = $state<string | null>(null)
  /** what was typed while the dictionary was not loaded, not yet taken into the lesson */
  pending = $state<string | null>(null)
  exporting = $state(false)
  present = $state(false)
  /** a lesson is being saved, its dialog included */
  saving = $state(false)
  editor = $state<Editor | null>(null)
  dialog = $state(false)
  settingsOpen = $state(false)
  /** for each font the teacher installs (system fonts): whether it is on this computer */
  installed = $state<Record<string, boolean>>({})
  toast = $state<{ text: string; error: boolean } | null>(null)
  flash = $state<number[]>([])
  /** the characters of the correction just made, as "row:index", which pulse */
  landed = $state<string[]>([])
  /** the lesson files last opened or saved, newest first */
  recent = $state<string[]>([])
  /** Present with the readings hidden, and the characters whose reading was asked for */
  quiz = $state(false)
  shown = $state<Record<string, boolean>>({})

  /** the rows depend only on the text, the corrections, the fonts and the reading settings, not on the title or the audience */
  rows: Row[] = $derived.by(() => (this.ready ? python.render(this.readingInput()) : []))

  /** characters without a reading, which keep the PDF from being made */
  missing: [number, number][] = $derived.by(() =>
    this.rows.flatMap((row, r) => (row.cjk && !row.duplicate
      ? row.items.flatMap((it, i) => (it.cjk && !it.r ? [[r, i] as [number, number]] : []))
      : [])))

  /** printed characters the chosen fonts have no glyph for, which another font prints or nothing does */
  lacking: Item[] = $derived(this.rows.flatMap(row => (row.cjk && !row.duplicate ? row.items.filter(it => it.nofont) : [])))

  /** the corrections in place; a line removed from the text keeps its own aside until Save, for pasting it back */
  corrections = $derived.by(() => {
    const lines = new Set(this.rows.map(r => r.line))
    return Object.entries(this.lesson.spots).filter(([line]) => lines.has(line)).flatMap(([line, marks]) =>
      Object.entries(marks).map(([i, value]) => ({ line, i, value, char: [...line][Number(i)] ?? '?' })))
  })

  correctionCount = $derived(Object.keys(this.lesson.words).length + this.corrections.length)

  /** the parts of the lesson that py/app.py reads to render (and to offer candidates) */
  readingInput(): Lesson {
    const { text, words, spots, kinds, chineseFont, jyutpingFont, script, lazy } = this.lesson
    // read so that the rows follow an installed font once it is found
    void this.installed[chineseFont]
    return $state.snapshot({ text, words, spots, kinds, chineseFont, jyutpingFont, script, lazy }) as Lesson
  }

  #settings!: KV
  #db!: KV
  #versions: Record<string, string> = {}
  #toastTimer = 0
  #opener: [number, number] | null = null
  #history = new History<Doc>()
  /** the changes to the correction records, one after another */
  #records: Promise<unknown> = Promise.resolve()

  async init() {
    const testing = await commands.selfTest()
    const settings = await kv('settings.json', testing)
    this.#db = await kv('corrections.json', testing)
    this.lesson = { ...blank(null), ...((await settings.get<Lesson>('draft')) ?? {}), format: 2 }
    this.path = (await settings.get<string>('path')) ?? null
    this.recent = (await settings.get<string[]>('recent')) ?? []
    this.dirty = (await settings.get<boolean>('dirty')) ?? false
    this.pending = (await settings.get<string | null>('pending')) ?? null
    this.#settings = settings           // from here on typing is kept: the draft is read
    this.size = clampSize((await this.#settings.get<number>('size')) ?? 28)
    this.fancyPreview = (await this.#settings.get<boolean>('fancyPreview')) ?? true
    const icon = await this.#settings.get<string>('appIcon')
    this.appIcon = APP_ICONS.find(([k]) => k === icon)?.[0] ?? 'A'
    if (this.appIcon !== 'A') commands.setAppIcon(this.appIcon).catch(() => {})
    onLeaveFullscreen(() => { if (this.present) this.setPresent(false) })
    const step = (s: string) => { if (testing) void commands.selfTestStep(s) }
    step('settings read, Python loads')
    updater.init(this.#settings, testing)
    const start = performance.now()
    try {
      await startPython()
      this.#versions = { ...python.versions(), app: await appVersion() }
    } catch (e) {
      if (testing) return void commands.selfTestDone(`python failed: ${e}`, null)
      this.loadError = String(e)
      return
    }
    // a draft from before 2.0.0 may hold lesson-wide word corrections: keep each at its place
    if (Object.keys(this.lesson.words ?? {}).length) {
      this.lesson = python.localize($state.snapshot(this.lesson) as Lesson)
      this.#saveDraft()
    }
    step('Python loaded, looking for installed fonts')
    await this.checkInstalled()
    this.ready = true
    this.#warnNotInstalled()
    // text typed while Python was loading is taken in now
    if (this.pending !== null) {
      const typed = this.pending
      this.pending = null
      if (typed === this.lesson.text) this.#saveDraft()
      else this.textChanged(typed)
    }
    if (testing) this.#selfTest(performance.now() - start)
  }

  // run with --self-test <file>: load every font in the window, read a sample with a
  // word and a spot correction, then let the app compile it and write the report
  // (src-tauri/src/main.rs)
  async #selfTest(loadMs: number) {
    const sample: Lesson = { ...blank(null), title: 'self-test', toneChart: true, text: '銀行\n佢𠮶度好多人。\n我哋去銀行。',
      words: { 銀行: 'ngan4 haang4' }, spots: { '佢𠮶度好多人。': { 1: 'go2' } } }
    const v = this.#versions
    void commands.selfTestStep('fonts load in the window')
    const bundled = FONTS.filter(f => !f.system)
    const loaded = await Promise.all(bundled.map(f => loadFont(f)))
    const report = [`app ${v.app}, xjyutping-py ${v.xjyutping_py}, xjyutping-tex ${v.xjyutping_tex}`,
      `python loaded in ${Math.round(loadMs)} ms`]
    const refused = bundled.map(f => f.file).filter((_, k) => !loaded[k])
    report.push(`fonts loaded in the window: ${bundled.length - refused.length} of ${bundled.length}`)
    if (refused.length) return void commands.selfTestDone([...report, `failed: fonts ${refused.join(', ')}`].join('\n'), null)
    // the commercial fonts installed on this computer (none on the CI runners): shown in the
    // window, and each typesets the sample below
    const mine = FONTS.filter(f => f.system && this.installed[f.id])
    const shown = await Promise.all(mine.map(f => loadFont(f)))
    report.push(`installed fonts: ${mine.map((f, k) => `${f.name} (${shown[k] ? 'shown' : 'NOT shown'} in the window)`).join(', ') || 'none'}`)
    if (shown.some(ok => !ok)) return void commands.selfTestDone([...report, 'failed: an installed font'].join('\n'), null)
    // the preview scrolls a lesson longer than the window (shown, not saved to the draft)
    void commands.selfTestStep('fonts loaded, the panes scroll')
    this.lesson.text = Array.from({ length: 80 }, (_, k) => `銀行${k}`).join('\n')
    await tick()
    await new Promise(r => setTimeout(r, 300))
    const rows = document.querySelector<HTMLElement>('section[aria-label=Preview] .rows')!
    rows.scrollTop = 200
    const box = rows.getBoundingClientRect()
    const scrolls = rows.scrollTop > 0 && box.bottom <= innerHeight + 1
    report.push(`preview: ${Math.round(box.height)} px shown of ${rows.scrollHeight} px in a ${innerHeight} px window, `
      + `${scrolls ? 'scrolls' : 'does not scroll'}`)
    // and so does the text on the left
    const area = document.querySelector<HTMLTextAreaElement>('section[aria-label="Lesson text"] textarea')!
    area.scrollTop = 200
    const typed = area.scrollTop > 0 && area.getBoundingClientRect().bottom <= innerHeight + 1
    report.push(`text: ${area.clientHeight} px shown of ${area.scrollHeight} px, ${typed ? 'scrolls' : 'does not scroll'}`)
    if (!scrolls || !typed) return void commands.selfTestDone([...report, 'failed: a pane does not scroll'].join('\n'), null)
    try {
      for (const row of python.render(sample)) {
        report.push(`${row.line}: ${row.items.filter(i => i.cjk).map(i => i.r).join(' ')} (${row.kind})`)
      }
      for (const f of mine) {
        const other = python.render({ ...sample, chineseFont: f.id }).flatMap(r => r.items.filter(it => it.printedIn))
        report.push(`${f.name}: from other fonts ${other.map(it => `${it.c} (${fontById(it.printedIn!).name})`).join(', ') || 'none'}`)
      }
      commands.selfTestDone(report.join('\n'), [{ tex: python.makeTex(sample), fonts: [] },
        ...mine.map(f => ({ tex: python.makeTex({ ...sample, chineseFont: f.id }), fonts: [f] }))])
    } catch (e) {
      commands.selfTestDone([...report, `failed: ${e}`].join('\n'), null)
    }
  }

  // --- fonts the teacher installs -------------------------------------------------

  /** finds the system fonts on this computer and gives Python the code points of those found */
  async checkInstalled() {
    for (const f of FONTS.filter(f => f.system)) {
      const found = await systemFont(f).catch(() => null)
      if (found) python.setGlyphs(f.id, found.ranges)
      this.installed[f.id] = !!found
    }
  }

  /** the lesson's Chinese font, if it is a system font this computer lacks */
  #missingFont() {
    const f = fontById(this.lesson.chineseFont)
    return f.system && !this.installed[f.id] ? f : null
  }

  /** the not-installed message, after any notice already shown (such as dropped corrections) */
  #warnNotInstalled() {
    const f = this.#missingFont()
    if (!f) return
    const text = `${notInstalled(f)} Until then the preview shows other fonts, and Generate PDF needs it installed `
      + 'or another font chosen in Settings.'
    this.notify(this.toast ? `${this.toast.text} ${text}` : text, true)
  }

  #chosen: Record<string, string> = {}

  /** chooses a font in Settings; a system font that is not installed is refused with the reason.
      A choice made while an earlier one was still being checked wins over it. */
  async chooseFont(key: 'chineseFont' | 'jyutpingFont', id: string) {
    this.#chosen[key] = id
    const f = fontById(id)
    if (f.system) {
      await this.checkInstalled()
      if (this.#chosen[key] !== id) return null
      if (!this.installed[id]) return notInstalled(f)
    }
    this.set(key, id)
    return null
  }

  // --- messages and saving the draft -------------------------------------------

  /** a notice at the bottom; errors and those reporting a loss (sticky) stay until dismissed */
  notify(text: string, error = false, sticky = false) {
    clearTimeout(this.#toastTimer)
    this.toast = text ? { text, error } : null
    if (text && !error && !sticky) this.#toastTimer = window.setTimeout(() => (this.toast = null), 6000)
  }

  changed() {
    this.dirty = true
    // at once: the store writes its file 300 ms after the last change and when the app quits
    this.#saveDraft()
  }

  #saveDraft() {
    return Promise.all([this.#settings.set('draft', $state.snapshot(this.lesson)),
      this.#settings.set('path', this.path), this.#settings.set('dirty', this.dirty),
      this.#settings.set('pending', this.pending)])
  }

  /** starts the window again, after the dictionary failed to load; what was typed is in the draft */
  async retry() {
    try {
      await this.flush()
    } catch (e) {
      return this.notify(`The lesson could not be saved: ${e}`, true)
    }
    location.reload()
  }

  /** writes the draft and the history to disk now (before an update restarts the
   * app); throws if either cannot be written */
  async flush() {
    await Promise.all([this.#saveDraft(), this.#records])
    await Promise.all([this.#settings.save(), this.#db.save()])
  }

  set<K extends 'title' | 'author' | 'date' | 'audience' | 'chineseFont' | 'jyutpingFont' | 'script' | 'lazy' | PdfOption>(field: K, value: Lesson[K]) {
    this.lesson[field] = value
    this.changed()
  }

  setSize(px: number) {
    this.size = clampSize(px)
    this.#settings.set('size', this.size)
  }

  setFancyPreview(on: boolean) {
    this.fancyPreview = on
    this.#settings.set('fancyPreview', on)
  }

  setAppIcon(mark: AppIcon) {
    this.appIcon = mark
    this.#settings.set('appIcon', mark)
    commands.setAppIcon(mark).catch(e => this.notify(String(e), true))
  }

  /** hides every reading in Present, or shows them all again */
  setQuiz(on: boolean) {
    this.quiz = on
    this.shown = {}
    this.editor = null
  }

  async setPresent(on: boolean) {
    this.present = on
    if (!on) this.setQuiz(false)
    await setFullscreen(on)
  }

  // --- typing -------------------------------------------------------------------

  /** beforeCaret: the text up to the caret, which tells equal characters apart */
  textChanged(value: string, beforeCaret?: string) {
    if (!this.#settings) return
    if (!this.ready) {
      this.pending = value
      return this.changed()
    }
    if (value === this.lesson.text) return
    // the editor's positions belong to the text as it was
    this.editor = null
    const old = this.lesson.text
    const res = python.migrate({ ...($state.snapshot(this.lesson) as Lesson), text: value }, old, beforeCaret)
    // a change that drops corrections is a step of its own
    const step = this.#history.push(this.#doc(), res.lost ? undefined : performance.now())
    this.lesson = res.lesson
    this.#moveRecords(step, res.moves)
    if (res.lost) this.notify(`${res.lost} correction(s) no longer apply, as the text they were on was replaced or removed.`, false, true)
    this.changed()
  }

  /** the reads and writes of the correction records, one job after another */
  #queue(job: () => Promise<void>) {
    this.#records = this.#records.then(job)
      .catch(e => this.notify(`The record of corrections could not be written: ${e}`, true))
    return this.#records
  }

  /** sets or (undefined) deletes a record, keeping what it was for the step's Undo; only inside #queue */
  async #put(step: Step<Doc>, key: string, value: unknown) {
    if (!step.records.has(key)) step.records.set(key, await this.#db.get(key))
    if (value === undefined) await this.#db.delete(key)
    else await this.#db.set(key, value)
  }

  #record(step: Step<Doc>, key: string, value: unknown) {
    return this.#queue(() => this.#put(step, key, value))
  }

  /** the records of corrections follow their characters to the lines they are on now */
  #moveRecords(step: Step<Doc>, moves: [string, number, string, number][]) {
    if (!moves.length) return
    this.#queue(async () => {
      for (const [key, value] of await movedRecords(k => this.#db.get<object>(k), moves)) await this.#put(step, key, value)
    })
  }

  #doc(): Doc {
    const { text, words, spots, kinds } = this.lesson
    return $state.snapshot({ text, words, spots, kinds }) as Doc
  }

  async undo() { await this.#travel(true) }

  async redo() { await this.#travel(false) }

  async #travel(back: boolean) {
    if (!this.ready) return
    // the records of the steps are read once their writes are done
    await this.#records
    let now: Step<Doc> | undefined
    const from = this.lesson.text
    const to = this.#history.step(back, () => (now = { doc: this.#doc(), records: new Map() }))
    if (!to) return
    this.editor = null
    // a notice of what was just done, such as dropped corrections, no longer holds
    if (this.toast && !this.toast.error) this.notify('')
    Object.assign(this.lesson, to.doc)
    for (const [key, value] of to.records) this.#record(now!, key, value)
    this.changed()
    if (from !== to.doc.text) this.#showChange(from, to.doc.text)
  }

  /** puts the caret of the text behind what Undo or Redo changed */
  async #showChange(from: string, to: string) {
    const area = document.querySelector<HTMLTextAreaElement>('section[aria-label="Lesson text"] textarea')
    if (!area || document.activeElement !== area) return
    let same = 0
    while (same < from.length && same < to.length && from[from.length - 1 - same] === to[to.length - 1 - same]) same++
    await tick()
    area.setSelectionRange(to.length - same, to.length - same)
    document.querySelector(`.row[data-row="${to.slice(0, to.length - same).split('\n').length - 1}"]`)
      ?.scrollIntoView({ block: 'nearest', container: 'nearest' })
  }

  cycleKind(r: number) {
    const line = this.rows[r].line
    const next = KIND_ORDER[(KIND_ORDER.indexOf(this.lesson.kinds[line]) + 1) % KIND_ORDER.length]
    this.#history.push(this.#doc())
    if (next) this.lesson.kinds[line] = next
    else delete this.lesson.kinds[line]
    this.changed()
  }

  // --- the correction editor ------------------------------------------------------

  openEditor(r: number, i: number, anchor: Element) {
    this.#opener = [r, i]
    this.editor = { r, span: initialSpan(this.rows[r], i), active: i, asked: [], vals: {}, note: '',
      anchor }
  }

  /** closes the editor; from the keyboard or its buttons, the focus goes back to the character */
  closeEditor(restoreFocus = true) {
    this.editor = null
    const opener = this.#opener
    if (!restoreFocus || !opener) return
    tick().then(() => document.querySelector<HTMLElement>(`.char[data-row="${opener[0]}"][data-i="${opener[1]}"]`)?.focus())
  }

  /** whether the editor's span can take the neighbouring character on one side */
  canWiden(side: -1 | 1) {
    const e = this.editor
    return !!e && widened(this.rows[e.r], e.span, side) !== null
  }

  widen(side: -1 | 1) {
    const e = this.editor
    const span = e && widened(this.rows[e.r], e.span, side)
    if (span) e.span = span
  }

  hasCorrection(r: number, span: number[]) {
    const row = this.rows[r]
    const marks = this.lesson.spots[row.line] ?? {}
    return span.some(p => String(p) in marks) || (span.length > 1 && spanKey(row, span) in this.lesson.words)
  }

  /** checks the typed syllables, then saves them; a syllable xjyutping does not know needs a second Save */
  saveEditor(boxes: string[]) {
    const e = this.editor
    if (!e) return
    const vals = boxes.map(b => python.check(b, this.lesson.lazy))
    const bad = vals.find(v => !v.valid)
    if (bad) return void (e.note = `"${bad.value}" is not a Jyutping syllable (letters, then a tone 1–6).`)
    const unknown = vals.filter(v => !v.known).map(v => v.value)
    if (unknown.some(v => !e.asked.includes(v))) {
      e.asked = unknown
      return void (e.note = `${unknown.join(', ')} is not a syllable xjyutping knows. Save again to use it.`)
    }
    this.apply(e.r, e.span, vals.map(v => v.value))
  }

  /** saves (syls) or resets (null) the correction of a span, in the lesson and the database */
  apply(r: number, span: number[], syls: string[] | null) {
    const row = this.rows[r]
    const autos = span.map(p => row.items[p].a)
    const same = syls !== null && syls.join(' ') === autos.join(' ')
    const before = this.rows
    const time = new Date().toISOString()
    // a correction belongs to the place where it was made: each changed syllable is
    // kept for its position in this line, so the same word elsewhere is not touched
    const key = spanKey(row, span)
    const reset = syls === null || same
    const step = this.#history.push(this.#doc())
    const marks = (this.lesson.spots[row.line] ??= {})
    span.forEach((p, k) => {
      const it = row.items[p]
      // under a lesson-wide word correction of an older lesson, keep every syllable
      if (reset || (syls![k] === it.a && it.src !== 'word')) {
        delete marks[String(p)]
        this.#record(step, `c|${row.line}|${p}`, undefined)
      } else {
        marks[String(p)] = syls![k]
        this.#record(step, `c|${row.line}|${p}`, { kind: 'char', char: it.c, line: row.line, index: p,
          auto: it.a, corrected: syls![k], type: it.type, ...(span.length > 1 ? { word: key } : {}),
          time, ...this.#versions })
      }
    })
    if (!Object.keys(marks).length) delete this.lesson.spots[row.line]
    // Reset also drops the lesson-wide word correction of an older lesson
    if (reset && span.length > 1 && key in this.lesson.words) {
      delete this.lesson.words[key]
      this.#record(step, `w|${key}`, undefined)
    }
    this.closeEditor()
    this.changed()
    this.landed = span.map(p => `${r}:${p}`)
    setTimeout(() => (this.landed = []), 300)
    // briefly mark the other rows whose readings this changed
    this.flash = this.rows.flatMap((x, k) => {
      const old = before[k]
      return k !== r && old && old.line === x.line && old.items.some((it, i) => it.r !== x.items[i]?.r) ? [k] : []
    })
    setTimeout(() => (this.flash = []), 1400)
  }

  // --- the corrections dialog -------------------------------------------------------

  async resetWord(key: string) {
    const step = this.#history.push(this.#doc())
    delete this.lesson.words[key]
    this.changed()
    await this.#record(step, `w|${key}`, undefined)
  }

  async resetSpot(line: string, i: string) {
    const marks = this.lesson.spots[line]
    if (!marks) return
    const step = this.#history.push(this.#doc())
    delete marks[i]
    if (!Object.keys(marks).length) delete this.lesson.spots[line]
    this.changed()
    await this.#record(step, `c|${line}|${i}`, undefined)
  }

  recordCount = async () => (await this.#db.entries()).length

  async exportCorrections() {
    const records = await this.#db.entries<Record<string, unknown>>()
    const day = localDay(new Date())
    const contents = JSON.stringify({ exported: new Date().toISOString(), ...this.#versions,
      records: records.map(([, v]) => v) }, null, 1)
    try {
      const saved = await commands.exportCorrections(contents, `xjyutping-corrections-${day}.json`)
      if (saved) this.notify(`Saved ${records.length} corrections to ${saved}; please send this file to the maintainer, `
        + 'then Clear history in Corrections, so that they are not sent again.', false, true)
    } catch (e) {
      this.notify(`The corrections could not be saved: ${e}`, true)
    }
  }

  /** empties the record kept for the maintainer, after asking; the lessons keep their corrections */
  async clearCorrections() {
    const records = await this.#db.entries()
    if (!records.length || !(await askClearHistory(records.length))) return
    await this.#records
    this.#history.forgetRecords()
    for (const [key] of records) await this.#db.delete(key)
    this.notify(`Cleared ${records.length} recorded corrections from this computer.`)
  }

  // --- the PDF ------------------------------------------------------------------------

  async generate() {
    if (this.missing.length) {
      const [r, i] = this.missing[0]
      const ruby = document.querySelector(`.char[data-row="${r}"][data-i="${i}"]`)
      ruby?.scrollIntoView({ block: 'center', container: 'nearest' })
      this.notify(`${this.missing.length} character(s) have no reading yet; click each red ? to give one.`, true)
      if (ruby) this.openEditor(r, i, ruby)
      return
    }
    if (!TAURI) return this.notify('Generate needs the installed app.', true)
    if (this.exporting) return
    this.exporting = true
    try {
      // a font installed or removed since the app started
      await this.checkInstalled()
      const absent = this.#missingFont()
      if (absent) return this.notify(notInstalled(absent), true)
      const chosen = fontById(this.lesson.chineseFont)
      // the characters another font prints, as they are now
      const swapped = this.lacking.filter(it => it.printedIn)
      this.notify('Generating… (the first time also prepares the TeX engine, which takes longer)')
      const res = await commands.exportPdf(python.makeTex($state.snapshot(this.lesson) as Lesson), this.lesson.title || 'lesson',
        chosen.system ? [chosen] : [])
      if (!res.path) return this.notify('The PDF was not saved.')
      const replaced = [...new Set(swapped.map(it => it.c))]
      const fonts = [...new Set(swapped.map(it => fontById(it.nofont!).name))]
      this.notify(`Saved ${res.path}`
        + (replaced.length ? `. Not in ${fonts.join(' or ')}, printed in another font: ${replaced.join(' ')}` : '')
        + (res.missing.length ? `. In no font, printed blank: ${res.missing.join(' ')}` : '')
        + (res.cut ? '. A character or word entry is taller than the page, so its end may be missing: click its kind in the preview to make it a sentence' : '')
        + (chosen.system ? `. As the licence of ${chosen.name} requires, the PDF can be viewed and printed but not edited or copied from` : ''),
        false, replaced.length + res.missing.length > 0 || res.cut || !!chosen.system)
    } catch (e) {
      this.notify(String(e).trim().split('\n').pop()!, true)
    } finally {
      this.exporting = false
    }
  }

  // --- lesson files ---------------------------------------------------------------------

  /** drops the spots and kinds of lines that are gone */
  #prune() {
    const lines = new Set(this.rows.map(r => r.line))
    for (const k of Object.keys(this.lesson.spots)) if (!lines.has(k)) delete this.lesson.spots[k]
    for (const k of Object.keys(this.lesson.kinds)) if (!lines.has(k)) delete this.lesson.kinds[k]
  }

  /** the lesson as its file holds it */
  #contents = () => JSON.stringify($state.snapshot(this.lesson), null, 1)

  async save(saveAs: boolean) {
    // without Python the rows are unknown, and pruning would drop every spot
    if (!TAURI || !this.ready || this.saving) return false
    this.saving = true
    this.#prune()
    const contents = this.#contents()
    let saved: string | null
    try {
      saved = await commands.saveLesson(contents,
        this.lesson.title || 'lesson', saveAs ? null : this.path)
    } catch (e) {
      this.notify(`The lesson could not be saved: ${e}`, true)
      return false
    } finally {
      this.saving = false
    }
    if (!saved) return false
    this.path = saved
    this.#remember(saved)
    // what was typed since is not in the file
    this.dirty = this.#contents() !== contents
    this.#saveDraft()
    this.notify(`Saved ${saved}`)
    return true
  }

  async #mayDiscard() {
    if (!this.dirty || !TAURI) return true
    const answer = await askSaveDiscard()
    if (answer === 'Save') return (await this.save(false)) && !this.dirty
    return answer === 'Discard'
  }

  #replace(next: Lesson, path: string | null) {
    this.lesson = next
    this.#history.clear()
    this.path = path
    this.dirty = false
    this.editor = null
    // text typed while Python was loading belongs to the replaced lesson
    this.pending = null
    this.#saveDraft()
  }

  async newLesson() {
    if (!this.saving && (await this.#mayDiscard())) this.#replace(blank(this.lesson), null)
  }

  #remember(path: string, keep = true) {
    this.recent = [...(keep ? [path] : []), ...this.recent.filter(p => p !== path)].slice(0, 6)
    this.#settings.set('recent', $state.snapshot(this.recent))
  }

  /** a lesson file chosen in a dialog, or the recent one at `path` */
  async open(path?: string) {
    if (!TAURI || !this.ready || this.saving || !(await this.#mayDiscard())) return
    let file: [string, string] | null
    try {
      file = await commands.openLesson(path ?? null)
    } catch (e) {
      // moved or deleted since
      if (path) this.#remember(path, false)
      return this.notify(`The file could not be read: ${e}`, true)
    }
    if (!file) return
    try {
      const res = python.clean(file[1])
      if (res.newer) return this.notify('This lesson was saved by a newer version of JyutPen. Update the app to open it.', true)
      // a font may have been installed since the app started
      await this.checkInstalled()
      this.#replace({ ...blank(this.lesson), ...res.lesson }, file[0])
      this.#remember(file[0])
      if (res.dropped.length) this.notify(`Opened; dropped invalid corrections: ${res.dropped.join(', ')}`, false, true)
      else this.notify(`Opened ${file[0]}`)
      this.#warnNotInstalled()
    } catch {
      this.notify('This file is not a JyutPen lesson.', true)
    }
  }
}

export const store = new Store()
