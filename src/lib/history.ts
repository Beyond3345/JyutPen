// Undo and redo of the text and its corrections, apart from the store so that
// node --test can import it.

/** the lesson as it was before a step, and the history records the step changed, as they were */
export type Step<D> = { doc: D; records: Map<string, unknown> }

/** the writes (undefined deletes) that move correction records with their characters; all
    are read first, as one may move to where another was */
export async function movedRecords(get: (key: string) => Promise<object | undefined>, moves: [string, number, string, number][]) {
  const found: [string, string, object][] = []
  for (const [a, i, b, j] of moves) {
    const rec = await get(`c|${a}|${i}`)
    if (rec) found.push([`c|${a}|${i}`, `c|${b}|${j}`, { ...rec, line: b, index: j }])
  }
  return [...found.map(([from]): [string, object?] => [from, undefined]), ...found.map(([, to, rec]): [string, object?] => [to, rec])]
}

const LIMIT = 200
const PAUSE = 1000 // ms: typing with no longer pause than this is undone in one step

export class History<D> {
  #past: Step<D>[] = []
  #future: Step<D>[] = []
  #typed = -Infinity

  /** call before a change, with the lesson as it still is; typing is the time of a keystroke */
  push(doc: D, typing?: number): Step<D> {
    const joins = typing !== undefined && typing - this.#typed < PAUSE
    this.#typed = typing ?? -Infinity
    this.#future = []
    if (joins) return this.#past[this.#past.length - 1]
    if (this.#past.push({ doc, records: new Map() }) > LIMIT) this.#past.shift()
    return this.#past[this.#past.length - 1]
  }

  /** the step to go back (or forward again) to; `opposite` saves where we are now */
  step(back: boolean, opposite: (to: Step<D>) => Step<D>): Step<D> | undefined {
    const to = (back ? this.#past : this.#future).pop()
    if (!to) return
    ;(back ? this.#future : this.#past).push(opposite(to))
    this.#typed = -Infinity
    return to
  }

  /** the records of earlier steps are not to come back (Clear history) */
  forgetRecords() {
    for (const s of [...this.#past, ...this.#future]) s.records.clear()
  }

  clear() {
    this.#past = []
    this.#future = []
    this.#typed = -Infinity
  }
}

type Field = { value: string }

/** Undo of the one-line fields, each for itself. The browser has one stack for the whole
    page, so its Undo in the title could take back what was typed in the lesson. */
export class FieldHistory {
  #fields = new WeakMap<Field, { steps: History<string>; value: string }>()
  #before: string | undefined

  /** call before a change by the user, with the field as it still is */
  before(f: Field) {
    // not over a value the app put there since, such as the title of another lesson
    if (this.#fields.get(f)?.value !== f.value) this.#fields.set(f, { steps: new History(), value: f.value })
    this.#before = f.value
  }

  /** call after it, with the time */
  changed(f: Field, at: number) {
    const field = this.#fields.get(f)
    if (!field) return
    if (this.#before !== undefined && this.#before !== f.value) field.steps.push(this.#before, at)
    this.#before = undefined
    field.value = f.value
  }

  /** puts back the value of the step before (or after); false when there is none */
  step(f: Field, back: boolean) {
    const field = this.#fields.get(f)
    if (field?.value !== f.value) return false
    let to: Step<string> | undefined
    // an input method that was cancelled leaves a step without a change
    do to = field.steps.step(back, () => ({ doc: f.value, records: new Map() }))
    while (to && to.doc === f.value)
    if (to) f.value = field.value = to.doc
    this.#before = undefined
    return !!to
  }
}
