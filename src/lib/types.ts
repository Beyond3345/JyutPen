// The shapes of the JSON exchanged with py/app.py.

export type Kind = 'char' | 'word' | 'sentence'
export type Audience = 'en' | 'zh' | 'yue'
/** the script of the text, 'auto' deciding per paragraph, and the lazy sounds (xjyutping's script= and lazy=) */
export type Script = 'auto' | 'traditional' | 'simplified'
export type Lazy = 'off' | 'on' | 'all'
/** the switches of the PDF settings */
export type PdfOption = 'toneChart' | 'evenSpacing' | 'fancy' | 'separatePages'

/** one code point of a line, as py/app.py render() gives it */
export type Item = {
  c: string
  a: string | null // xjyutping's reading
  r: string | null // the reading shown, after corrections
  type: string | null // w, u, m or s
  seg: number | null
  src: 'auto' | 'word' | 'spot' | null
  cjk: boolean
  key: string | null // the word correction that applies here
  at: number | null // where that correction's occurrence starts
  nofont: string | null // the chosen font that has no glyph for it
  printedIn: string | null // the font that prints it instead; null: it prints as a blank
}

export type Row = {
  line: string
  items: Item[]
  segs: number[][]
  cjk: boolean
  auto: Kind | null
  kind: Kind | null
  duplicate: boolean
}

export type Lesson = {
  format: 2 // FORMAT of py/app.py
  title: string
  author: string
  date: string
  audience: Audience
  toneChart: boolean
  evenSpacing: boolean // false: each character only as wide as its own Jyutping
  fancy: boolean
  separatePages: boolean
  chineseFont: string // ids of py/fonts.json
  jyutpingFont: string
  script: Script
  lazy: Lazy
  text: string
  words: Record<string, string>
  spots: Record<string, Record<string, string>>
  kinds: Record<string, Kind>
}

/** a font of py/fonts.json; a system font is a commercial one the teacher installs */
export type Font = {
  id: string; kind: 'chinese' | 'jyutping'; name: string; style: string; file: string; default?: boolean
  system?: boolean; postscript?: string; hint?: string; vendor?: string
}

export type Candidates = { given: string[]; auto: string | null; all: string[] }
export type Check = { value: string; valid: boolean; known: boolean }
