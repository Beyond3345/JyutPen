// Which characters of a preview row are drawn or corrected together, apart from
// the store so that node --test can import it.
import type { Item, Row } from './types'

export const contiguous = (ps: number[]) => ps.every((p, k) => k === 0 || p === ps[k - 1] + 1)

/** the positions of the word correction that covers this item */
export const occurrence = (it: Item) => Array.from({ length: [...it.key!].length }, (_, k) => it.at! + k)

/** positions drawn as one group: a word correction's occurrence or a dictionary word */
export function groupAt(row: Row, i: number): number[] | null {
  const it = row.items[i]
  if (it.src === 'word' && it.key && it.at === i) return occurrence(it)
  const seg = it.seg !== null ? row.segs[it.seg] : null
  return seg && seg.length > 1 && seg[0] === i && contiguous(seg) ? seg : null
}

/** the word around a position, or the position alone */
function unitAt(row: Row, p: number) {
  const it = row.items[p]
  const seg = it.seg !== null ? row.segs[it.seg] : null
  return seg && seg.length > 1 && contiguous(seg) ? seg : [p]
}

/** what a click on a character corrects: its word, the whole Word row, or itself */
export function initialSpan(row: Row, i: number) {
  const it = row.items[i]
  if (it.src === 'word' && it.key && it.at !== null) return occurrence(it)
  const unit = unitAt(row, i)
  if (unit.length > 1) return unit
  if (row.kind === 'word') {
    const cjk = row.items.flatMap((x, p) => (x.cjk ? [p] : []))
    if (cjk.length > 1 && contiguous(cjk)) return cjk
  }
  return [i]
}

export const spanKey = (row: Row, span: number[]) => span.map(p => row.items[p].c).join('')

/** the span with the neighbouring character (and its word) on one side, or null at the end of the text */
export function widened(row: Row, span: number[], side: -1 | 1) {
  const p = side < 0 ? span[0] - 1 : span[span.length - 1] + 1
  if (!row.items[p]?.cjk) return null
  const unit = unitAt(row, p)
  return side < 0 ? [...unit, ...span] : [...span, ...unit]
}

/** YYYY-MM-DD on the computer's clock, not UTC */
export const localDay = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()]
  .map(n => String(n).padStart(2, '0')).join('-')
