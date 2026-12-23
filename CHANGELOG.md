# Changelog

This file records all notable changes to 粵筆 · JyutPen (xjyutping-Tool up to
1.3.4). The format follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html).

The version is written in three places, `package.json`, `src-tauri/Cargo.toml`
and `src-tauri/tauri.conf.json`, and a release bumps all three and gets an
entry in Part I.

The file is divided into two parts. Part I (Releases) lists what changed in
each version. Part II (Handover notes) covers how the tool was built and how it
works, the problems found during development with their causes and fixes, the
open issues and how to test. This part is written for the next maintainer,
human or agent.

---

# Part I: Releases

## [2.2.0] - 2026-12-23

### Changed

- Readings from xjyutping-tex 2.0.2 and xjyutping-py 2.1.0: 行 "shop" is hong2
  in 金行, 錶行, 米行 and others, 將 "general" zoeng3 in 海軍上將, 零 leng4 in
  十零個, 呢趟 ni1 tong3, and single words such as 房門 fong2 mun4. Characters
  copied from a PDF as radicals or compatibility forms are read too.

### Added

- Recent lessons, under the arrow beside Open.
- Cmd or Ctrl with N, O, P (Generate PDF) and comma (Settings).
- The correction editor grows out of its character, and a corrected character
  pulses; neither when the system asks for reduced motion.
- Undo and redo (Cmd or Ctrl+Z, with Shift to redo) of the text and its
  corrections.
- In Present, the eye button or H hides the readings; a click on a character
  shows its own.

### Fixed

- The name of the exported corrections carries the local date, not the UTC one.
- The licences in Settings cover every Rust crate compiled into the app and the
  libraries inside Tectonic.
- A PDF that was saved is no longer reported as failed when no program on the
  computer can open it.
- A damaged settings or corrections file is replaced by the copy made at the
  last start, and kept as `.damaged`.
- The window has a content security policy.
- On macOS 14 and later, the app no longer stops working while its window is
  hidden (minimised, covered or behind the lock screen). WebKit suspended the
  page, so a start in the background did not finish until the window was seen.
- The self-test notes each step in its report and ends after 4 minutes with
  the last one, instead of waiting forever.
- Corrections stay with their characters when a line is split, joined or
  pasted over together with others, and those on replaced text are reported.
  Before, they were dropped without a word.
- A sentence longer than a page goes on over the next pages of the PDF; its
  end was missing. A character or word entry too tall for a page, which cannot
  break, is reported, wherever it stands in its table.
- With lazy sounds on, the correction editor no longer calls the app's own
  readings (我 *o5*) unknown.
- The editor asks again for every unknown syllable, not only for the first.
- A lesson saved by a later version with a newer format is refused with a
  message; it was opened and lost what this version does not know when saved.
  Lessons are now written as format 2; those of format 1 open as before.
- Characters missing from the fonts are also reported when the TeX log is not
  valid UTF-8.
- Saving a lesson or exporting the corrections replaces the file only once the
  new one is written whole, so a crash or a full disk no longer destroys it.
- What is typed while a lesson is being saved still counts as unsaved. The file
  dialogs now belong to the window, which waits for them.
- The last moments of typing are kept when the app is closed.
- Present has a button to leave it, shows notices and errors, and ends when the
  window leaves full screen by the system's own button.
- A lesson file with a byte-order mark opens; one with a line break in a
  reading loses that correction, and a file over 16 MB is refused.
- A correction stays on its character when the same character is typed or
  deleted beside it (行人 to 行行人).
- The correction editor moves with its character when the preview scrolls or the
  window changes size.
- Later on a downloaded update hides its button for a day, as before the
  download; Check now in Settings brings it back.
- If the dictionary does not load, Try again starts the window again. What is
  typed while it loads, or after it failed, is kept.
- Keyboard and screen reader: the preview is one stop for Tab, and the arrow
  keys, Home and End move among its characters; Tab stays in the correction
  editor until it closes; the text has a focus ring; corrected, guessed and
  missing readings say so in words.
- Long lessons react faster: a keystroke reads only the line it changed.
- The correction editor never grows taller than the window: the characters of a
  long word scroll, and Save, Cancel and Reset stay in reach.
- In a narrow or zoomed window the title and the date keep their place: the
  buttons shorten, and then the title gets a row of its own.
- The app carries the licences of all it contains, and the sources of the
  readings, in one text that Settings opens.
- When the newest release has no update for the computer's system, Check now
  says so instead of blaming the connection. `docs/windows-build.md` tells how
  to offer an installer built by hand as an update.
- A self-test makes its PDFs in a folder of its own, so it no longer disturbs
  an open app or another self-test.
- A self-test keeps its settings and corrections in memory and leaves the files
  of the user alone. Beside an open app it could write old ones over newer.
- `scripts/icon.sh` works with one copy of Icon Composer and says what is
  missing.
- macOS: the keyboard works again as soon as Present or full screen ends; no key
  reached the page until a click in the window. Esc ends Present only once: at
  times the window went back into full screen and stayed there. In full screen,
  Esc in the correction editor or a dialog closes only that.
- Undo and Redo of the Edit menu do the same as the keys, also after a
  correction. The title, the author, the date and the fields of the correction
  editor each have an undo of their own, which no longer reaches into the lesson
  text.
- A click beside the text of the preview followed by a key no longer draws a
  frame around the preview.

## [2.1.0] - 2026-12-09

The first version that updates itself: install it by hand once, and later
versions are offered in the app.

### Changed

- Readings from xjyutping-tex and xjyutping-py of 2026-12-09: AA地 "somewhat
  A" takes its changed tones (熱熱地 jit6 jit2 dei2), 著西裝 zoek3, 上晒堂
  soeng5, 樂而忘返 faan2, and lazy sounds "all mergers" no longer change 星
  or 東.
- A new icon: 粵 on paper under a short vermilion bar, its reading.
- The window matches it: paper and ink with one vermilion accent, round
  buttons, and the bar above the names of the panes and the sections of
  Settings. Generate PDF is the vermilion button. A corrected reading is shown
  in vermilion instead of blue.

### Added

- Updates: JyutPen checks GitHub for a newer version, shows it in the header
  and downloads and installs it when asked, after saving the lesson. Settings
  → Updates turns the check off. Releases carry signed update archives.
- Only one copy of JyutPen runs at a time; opening it again brings the
  window forward.
- Settings → App icon: three other icons (J, a practice cell, a seal) for the
  Dock or the taskbar while JyutPen runs.

## [2.0.1] - 2026-11-17

### Fixed

- Word corrections saved before 2.0.0 still applied to the word in the whole
  lesson, so correcting 地下 in 地下樂團 went on changing 地下 elsewhere in a
  lesson or draft carried over from 1.4.0. They are now turned into
  corrections at each place where they applied when the lesson or the draft
  is opened: the readings stay the same, and a later change at one place
  leaves the others alone.

## [2.0.0] - 2026-11-12

### Added

- Simplified characters. Settings has a new section, Readings, with
  "Characters": Auto (the default), Traditional or Simplified. Text typed in
  simplified characters is read under its traditional forms and printed as
  typed. Auto decides paragraph by paragraph (lines between blank lines), then
  by the whole lesson, and reads text without any sign of either script as
  traditional; a short simplified lesson is safer with Simplified.
- Lazy sounds (懶音). "Lazy sounds" in the same section: Off (the default), On
  (n- as l-, no ng-, gw- and kw- as g- and k- before o, syllabic ng as m) or
  All mergers (also -ng as -n and -k as -t). The readings offered for a
  correction follow it; readings typed as corrections are left alone.
- Both settings are kept in the lesson, like the fonts.

### Changed

- A correction now applies only to the place where it is made. Before, the
  correction of a word applied to that word in the whole lesson, so 地下
  corrected inside 地下樂團 also changed 地下 standing alone. Each corrected
  syllable is kept for its position in its line, also inside a word. Word
  corrections of lessons saved before 2.0.0 still apply as they did, and
  Reset removes them.
- The bundled packages are xjyutping-py 2.0.0 and xjyutping-tex 2.0.0, and
  the TeX bundle carries their new data file `xjyutping-simp.def`.
- The version jumps from 1.4.0 to 2.0.0 to match the two packages.

## [1.4.0] - 2026-11-08

### Changed

- The tool is now called 粵筆 · JyutPen. The app, its installers and its
  window carry the new name (`JyutPen.app`, `JyutPen_<version>_universal.dmg`,
  `JyutPen_<version>_x64-setup.exe`). It keeps the identifier of
  xjyutping-Tool, so the lessons, settings and corrections carry over. The new
  app does not replace the old one: delete xjyutping-Tool from Applications on
  macOS, or uninstall it on Windows, leaving its application data.
- A new icon: 粵 under jyut⁶, joined by a blue brace, over two glass waves. It
  is an Icon Composer document with a light, a dark and a tinted look, which
  macOS 26 and later show with the Liquid Glass effect; older macOS and
  Windows get the light icon. The window's header shows the light or the dark
  icon with the system's appearance.
- xjyutping-py 1.3.3 and xjyutping-tex 1.5.4: 吃飯 is *hek3 faan6*
  (我哋去吃飯), not *jaak3 faan6*.

### Added

- `scripts/icon.sh` compiles the icon into `src-tauri/icons/Assets.car` for the
  app bundle, and exports it for older macOS, Windows and the window's header.

## [1.3.4] - 2026-11-03

### Changed

- xjyutping-py 1.3.2 and xjyutping-tex 1.5.3, which fix the readings that a
  teacher corrected in the tool and exported for the maintainer. 袋 standing
  alone is *doi2* "bag" (冇帶袋), while the verb (袋住) and the measure word
  (一袋米) stay *doi6*. 女 standing alone is *neoi2* "daughter" at the end of
  a line and before a particle, a verb, a pronoun or a number (我個女三歲),
  and stays *neoi5* "female" before a noun (女同事). 購物袋, 越南河 and 涼茶舖
  are read *doi2*, *ho2* and *pou2*.

## [1.3.3] - 2026-10-22

### Fixed

- On Windows the lesson text could slide out of view while typing, leaving
  only the ends of the longest lines, and come back when typing on or when
  the window was resized. A two-finger pinch on a touchpad or touchscreen had
  zoomed the page (Tauri turns WebView2's pinch zoom on with the zoom
  hotkeys), and keeping the preview on the typed line then panned the whole
  zoomed page. Pinch zoom is now off on Windows (Ctrl+= and Ctrl+- still
  zoom), and following the typed line scrolls only the preview.

## [1.3.2] - 2026-10-14

### Added

- Ku Mincho (Kowloon Type) and Prison Gothic (Road Research Society) as
  Chinese fonts. Their licences forbid including them in an app, so the tool
  finds the copy the teacher installed (by PostScript name, in the font folders
  of macOS and Windows), reads which characters it has, shows it in the window
  and copies it next to the lesson only while the PDF is made (a copy left by
  an unfinished compile is removed at the next start or compile). Choosing one
  that is not installed shows an error asking the teacher to install it; they
  are never used as fallbacks. As both licences require for sharing, a PDF
  made with one is protected so that it can be viewed and printed but not
  edited or copied from. The self-test also typesets its sample with each of
  them that is installed, and checks that the copy is removed.

### Fixed

- On Windows the window opened at 1280 by 820 even on a smaller screen (such as
  1366 by 768, or 1920 by 1080 at 150%), so that the end of both panes, and of
  their scroll bars, was behind the taskbar and out of reach. The window now
  opens centred and no larger than the usable part of the screen (Tauri's
  `center` and `preventOverflow`, which shrink it rather than maximise it, so
  restoring it does not bring the problem back). The self-test checks that the
  window fits its screen and that both panes scroll.

## [1.3.1] - 2026-10-13

### Added

- Clear history in Corrections, which deletes the corrections recorded for the
  maintainer after asking, so that an export holds only those not yet sent.
  The corrections in the lessons stay. The notice after an export points to
  it.

## [1.3.0] - 2026-10-13

### Added

- A choice of fonts in Settings, used both in the window and in the PDF: the
  Chinese font of the characters (I.Ming, Noto Serif CJK HK, and new Chiron
  Hei HK, GenSenRounded TW and JyunsaiKaai) and the Jyutping font of the
  readings (Latin Modern Roman, and new Andika, Atkinson Hyperlegible, Source
  Sans 3 and Source Serif 4), with a sample. They are listed in
  `py/fonts.json`, which `vendor.mjs`, `py/app.py` and the interface all read,
  and each is pinned by sha256.
- A character the chosen Chinese font lacks is printed in the first of the
  other Chinese fonts that has it, marked in the preview with a dashed orange
  box that names both fonts and listed after Generate PDF; a dashed red box
  now means that the character prints as a blank, since no Chinese font has
  it or, for Latin text, which has no fallback, its font lacks it. The check follows
  xeCJK's own character classes, so curly quotes and full-width punctuation
  are checked against the Chinese font and Latin letters against Latin
  Modern or, in the Jyutping column, the Jyutping font.
- The fonts' copyright lines and licence texts (`tex/fonts/`), which the app
  now ships next to the fonts.
- Settings, opened by the gear next to Corrections, with three new PDF options:
  evenly spaced characters (on), fancy Jyutping (on) and each section on its
  own page (off). Even spacing sets xjyutping's `width` to the widest
  Jyutping of the lesson, measured at `\begin{document}` with the package's
  own ruby box (`\__xjyutping_ruby:nn`), since `width=auto` does nothing
  for `\xjyutping{..}{..}`. The fancy tone numbers need
  `lmroman5-regular.otf`, now in `tex/tl2024/`.
- Fancy Jyutping in the preview, a separate switch under Settings, Preview
  (on), kept with the text size in the app's settings. The strokes are drawn
  as inline SVG with the geometry of xjyutping's fancy option.

### Changed

- The students' language and the tone chart moved from the preview toolbar
  into Settings.
- The xjyutping LaTeX package is version 1.5.2, which keeps the spacing of a
  character at the end of a group, such as each entry's
  `\xjyutping{..}{..}`, even under XeLaTeX.
- `scripts/compile-check.sh` also compiles the fixture once with each other
  font, and fails when a character prints as a blank. The self-test of the
  built app also loads every bundled font in its window, and fails if one is
  refused.

### Fixed

- The header of the blank column (English, 普通話, 筆記) is centred like the
  other two.

## [1.2.1] - 2026-10-03

### Changed

- The code is simpler and about 90 lines shorter, with the same behaviour. The
  Rust commands are one `src-tauri/src/main.rs` without the mobile scaffolding
  of the Tauri template, Tectonic is started with the standard library instead
  of the shell plugin, which made the macOS .dmg about 1.4 MB smaller, and
  `py/app.py` uses `bisect`, `functools.cache` and `os.path.commonprefix` in
  place of hand-written code.

## [1.2.0] - 2026-10-03

### Changed

- The interface is rewritten in Svelte 5 with a cleaner layout: a header with
  the lesson's title, author and date, the file actions, Corrections and
  Generate PDF, then the text and the preview, whose own toolbar holds the
  students' language, Tone chart, the text size and Present.
- Light and dark mode follow the system automatically, with an ink accent like
  the 粵 icon, and messages appear as notices at the bottom instead of a status
  line.

## [1.1.0] - 2026-10-03

### Added

- A third choice for the students' language, Cantonese (廣東話). The blank
  column and the lines of the sentences are then headed 筆記, for notes, and the
  fixed text of the PDF is Chinese.
- Tone chart: a vocabulary list can start with a chart of the six tones, five
  pitch levels with the tones as coloured arrows (55, 35, 33, 21, 13, 22),
  labelled with the traditional names, or for English speakers with English
  names and the traditional ones ("Tone 1 (陰平) High level"). The checkbox is
  kept in the lesson, and a new lesson keeps the previous choice.
- A new app icon, the character 粵 in brush ink on a white tile.

### Changed

- Sentences are no longer set in a table. Each is written out with its
  Jyutping above the characters and one to three lines under it, headed
  English, 普通話 or 筆記, for the translation or notes, since the plain Jyutping
  of a long sentence made the table crowded.

## [1.0.0] - 2026-10-02

### Added

- A window with the lesson's title, author, date and the students' language
  (English or 普通話) at the top, the text typed one entry per line on the
  left and the same lines with Jyutping above every character on the right.
- Corrections by clicking a character. A correction to a word applies in the
  whole lesson, including inside later sentences, while a correction to a
  lone character applies to that place only. ◀ + and + ▶ widen a correction
  to the neighbouring characters, so that a word xjyutping reads separately
  can be corrected as one.
- Marks for the characters to check: guessed polyphones, characters with no
  reading (which block the PDF) and characters that neither font of the PDF
  contains.
- Generate PDF: a vocabulary list typeset by the xjyutping LaTeX package with
  Tectonic, grouped into Characters, Words and Sentences, with three columns
  (the characters with Jyutping above them, the Jyutping and a blank column
  headed English or 普通話) in the table style of `test/main.tex`.
- Automatic sorting of the lines into characters, words and sentences, which
  the tag at the end of each line changes.
- Lesson files (`.jyutlesson`) with New, Open, Save and Save As, and the
  lesson on screen kept between launches.
- A database of all corrections on the computer, exported as a JSON file for
  the maintainer of xjyutping.
- A− and A+ for the text size, and Present for showing only the annotated text
  in full screen.
- A universal macOS app (13.3 or later) and a Windows installer built by
  GitHub Actions, neither needing Python or TeX on the computer.

---

# Part II: Handover notes

## 0. Start here

This repository holds the teaching tool, and the table below lists its files.

| Path | What it is |
| --- | --- |
| `src/App.svelte`, `src/components/`, `src/lib/`, `src/app.css` | The interface in Svelte 5: the layout, the parts of the window, the state and the design tokens (Section 7). |
| `py/app.py` | The bridge to xjyutping-py: readings with corrections, sorting, candidates, checks and the LaTeX source (Sections 2.2 and 2.3). |
| `py/test_app.py` | The tests of `app.py`. |
| `py/fonts.json`, `py/glyphs/` | The fonts the teacher chooses from, pinned by sha256, and the code points of each, made by `scripts/glyphs.py` (Section 9.3). |
| `tex/fonts/` | The fonts' copyright lines and licence texts, shipped in the app. |
| `src-tauri/src/main.rs` | The Rust commands: compile with Tectonic, open and save lessons, export corrections and the self-test (Section 2.7). |
| `src-tauri/icons/icon-source.png` | The light icon at 1024 pixels, which `scripts/icon.sh` exports from `AppIcon.icon` and makes the other sizes from. |
| `src-tauri/tauri.conf.json`, `capabilities/default.json` | The app, its bundle (sidecar, resources) and what the window may call. |
| `scripts/vendor.mjs` | Assembles the generated parts before every build (Section 2.6). |
| `scripts/harvest_bundle.py` | Rebuilds `tex/tl2024/` from the template (Section 2.5). |
| `scripts/compile-check.sh` | Compiles the fixture offline with the bundled engine and renders it. |
| `tests/fixture-lesson.json` | The lesson used by the harvest and the compile check. |
| `tex/tl2024/`, `tex/NOTICE.md` | The TeX Live 2024 files of the template and their licences. |
| `.github/workflows/build.yml` | The release: builds and self-tests the Windows and macOS installers and publishes them for a `v*` tag. |

The following invariants must be kept.

1. The PDF must show the readings shown on screen. Every entry is therefore
   written with `\xjyutping{<entry>}{<readings>}` (manual mode), and the
   Python side decides which characters take a syllable with the same test as
   `xjyutping.sty` (lines 2343–2359): a character with data, or in U+3400–4DBF,
   4E00–9FFF, F900–FAFF or 20000–3FFFF.
2. Corrections never change how xjyutping divides a line (Section 2.2), so a
   correction can only change the readings it covers.
3. The xjyutping packages are not copied into this repository. `vendor.mjs`
   reads them from the sibling repositories, and CI checks them out at the
   commits written in `build.yml`.
4. After a change to the template, rebuild the bundle with
   `harvest_bundle.py` and run `compile-check.sh`, since the bundle holds only
   the files the template uses.

## 1. Origin

### 1.1 The request

The user asked for a classroom tool built on the xjyutping LaTeX and Python
packages: Cantonese typed on the left is shown on the right with Jyutping above
the characters, a click on a character corrects its reading, the corrections
are remembered, and a button generates a vocabulary list in LaTeX with a title
and author for `\maketitle`, in the table style of `test/main.tex` with the
Mandarin or English column left blank for students, the language chosen in the
UI. Everything had to be packaged with Tauri as an installer that needs no
Python or TeX.

### 1.2 Answers to the questions asked

- macOS and Windows, with a universal macOS app (Apple Silicon and Intel), unsigned, with the Windows installer built by GitHub Actions.
- A word correction stays for the whole lesson, including in later sentences, while a character standing alone that is corrected keeps the standard reading elsewhere. All word corrections also go into a local database that can be sent to the maintainer, as an exported file. (Since 2.0.0 a correction applies to the place where it is made, Section 2.2.)
- Continuous entry, one entry per line, with the PDF separating characters, words and sentences automatically and adjustably.
- The PDF only (no `.tex`), and lessons saved and reopened as files.
- Three columns (characters with rubies, Jyutping, blank), one column per page, the font I.Ming as in `test/main.tex`, with Noto Serif CJK HK as fallback for the characters I.Ming lacks.

## 2. Architecture

### 2.1 Processes

The interface runs in Tauri's web view. The readings come from xjyutping-py
running under Pyodide 314.0.7 in the same web view, so there is no Python
process and nothing to sign or build per platform. The PDF is compiled by the
Tectonic 0.17.0 command-line program, shipped as a Tauri sidecar and run from
Rust. The measurements of the spike on this Mac (production build, Apple
Silicon) were 1.0 s to load Pyodide, 0.12 s to build `Jyutping()` and 7 ms to
read 100 lines of 20 characters.

### 2.2 Corrections

The lesson is one JSON object,

```
{format, title, author, date, audience: 'en'|'zh', text,
 words: {text: "r1 r2 …"}, spots: {line: {code point index: syllable}}, kinds: {line: kind}}
```

Each line is segmented once by a plain `Jyutping()`, and the corrections are
applied on top, a spot before a word before the automatic reading. Since 2.0.0
the app saves every correction as a spot, at one place of one line, also inside
a word; `words` is read only from older lessons, whose word corrections are
turned into spots at the places they covered. A word
correction replaces the readings of every occurrence of its text that starts
and ends on segment boundaries, so it reaches later sentences wherever
xjyutping reads those characters as whole segments, and it never cuts a
dictionary word (行街 does not apply inside 步行|街). A spot also reaches a
character with no data.

We did not use `set_jyutping` for word corrections, although it is the
package's own mechanism. A user word gets cost 0, and the review measured that
saving a word with its own reading changed the readings of other lines in
2,736 of 12,564 overlapping pairs of frequent words (步行街 becomes 步|行街,
佢唔好奇 becomes 唔好|奇). Since TeX receives explicit readings, parity with
`\setjyutping` is not needed either.

The corrections database is a store file (`corrections.json` in the app's data
folder) with one record per correction, keyed `w|<word>` or
`c|<line>|<index>`, holding the automatic and corrected readings, the line, the
time and the versions of xjyutping-py, xjyutping-tex and the app. A Reset
deletes its record.

### 2.3 The LaTeX source

`make_tex` checks every syllable against `^[a-z]+[1-6]\Z`, which also keeps
TeX code out of the readings, and refuses a lesson with a character that has
no reading. It escapes the title, author, date, entries and the plain-Jyutping
column in one pass. The template was written from scratch with the look of the
vocabulary tables of `test/main.tex`, whose text is copyrighted and was never
copied. The xeCJK setup needed two lines that are easy to get wrong,

```
\usepackage[AutoFallBack=true]{xeCJK}
\xeCJKDeclareCharClass{CJK}{"2EBF0 -> "2EE5F, "31350 -> "323AF}
```

since `AutoFallBack` is a package option of xeCJK 3.9 (not a font option), and
xeCJK's CJK class stops at U+3134F while the data has characters up to
U+323AF (without the second line, 𱍐 is set in Latin Modern and its ruby is
lost). The characters are set in `\Large` with `ratio=0.5`, which gives about
7 pt Jyutping.

### 2.4 The interface

The state module (`src/lib/lesson.svelte.ts`, Section 7) holds the lesson,
and the preview draws each line from the JSON of `app.render`, as one
`<ruby>` per character. It does not re-render while an
input method composes, it moves the spots and kinds of edited lines, also over
a split or a join (by common prefix and suffix of the text, in `app.migrate`), and it keeps the draft
in the store. In a plain browser (`npx vite`), it uses `localStorage` instead
of the store, so the interface can be tried without Tauri; only the files and
the PDF then need the app.

### 2.5 The TeX engine and its bundle

Tectonic's default bundle is TeX Live 2022, whose kernel lacks
`\ProcessKeyOptions` and the e-type expl3 functions that xjyutping needs. The
TeX Live 2024 bundle (LaTeX 2023-11-01, l3kernel 2024-02-20) has all 268 expl3
functions xjyutping uses, and the regression test of xjyutping-tex gives
readings identical to `tests/regression.expected` under Tectonic, online and
offline. Only the hook `build/page/reset` (LaTeX 2025-06) is missing, so
running heads would get rubies, which does not matter with
`\pagestyle{plain}`.

The app ships only the files the template uses. `harvest_bundle.py` compiles
the fixture against the bundle's URL (range requests fetch only the files
used), checks the bundle hash against Tectonic's official `bundle.toml` and
flattens the cache into `tex/tl2024/` (286 files, 15.6 MB). Two traps were
found on the way: a local copy of the `.ttb` file is read directly and never
cached, so it gives nothing to harvest, and Tectonic 0.17.0 panics
(`ttb_net.rs:185`) when a cached index meets an uncached file in a new
process, so the script deletes the index before each run. The app runs
`tectonic -b texbundle` from its resource folder, since a Windows path such as
`C:\…` given to `-b` is read as a URL.

### 2.6 Building

`vendor.mjs` runs before `vite` and `vite build`. It copies the Pyodide
runtime, zips `app.py`, `fonts.json`, `glyphs/`, `versions.json` and the xjyutping package
into `public/py.zip` (stored, so that Tauri's brotli compresses the tables),
assembles `src-tauri/resources/texbundle/` with a `SHA256SUM` (Tectonic keys
its format cache on it) and places the Tectonic binary for the target triple.
A universal macOS build needs three sidecars, one per architecture for the
two compile passes and the merged one for the bundle, and `CI=true` lets the
`.dmg` be made without Finder scripting, which fails outside a logged-in
Terminal.

### 2.7 The self-test

Since the app's window and dialogs cannot be driven from a script on macOS,
a built app accepts `--self-test <report file>`. The window then loads
Pyodide, reads a sample lesson with a word and a spot correction, and the Rust
side compiles it exactly as Generate PDF does, but without the save dialog
and with settings and corrections kept in memory (`kv` in `platform.ts`), as the
store plugin writes every file it has loaded when the app ends. It
writes the readings, timings and result to the file and quits with 0 on
success. Until then the file lists the steps reached, and after 4 minutes the
app quits with 2, so the last step says what it waited for. macOS suspends the
page of a window nobody sees after about 10 s, which hung the test on a locked
screen until `backgroundThrottling` was set to `disabled` in
`tauri.conf.json`. The release workflow runs it after each build. On this Mac the
universal app reported Python loaded in 1.2 s, the corrected readings (銀行
*ngan4 haang4* inside the sentence, 𠮶 *go2*) and a PDF, in 5.4 s in all.

## 3. Development log (2026-10-02)

1. We researched the packages, the table style of `test/main.tex`, Tectonic
   with its bundles and Tauri's sidecars and Python options. A skeptical check
   then confirmed that only a TeX Live 2024 or later bundle can run
   xjyutping.
2. A review of the first plan from three angles (requirements, readings,
   packaging) found the leaking `set_jyutping` (Section 2.2), the empty
   harvest of a local `.ttb`, Tectonic writing no log without `--keep-logs`,
   spots not applying to characters with no data and the missing glyphs of
   I.Ming (2,189 characters of the data), all fixed in the plan before
   building.
3. Two spikes ran in parallel: Tectonic with the TeX Live 2024 bundle on
   xjyutping's regression test (identical readings, offline under
   `sandbox-exec`) and Pyodide in a production Tauri build (working, figures
   in Section 2.1).
4. During building, the harvest missed `lmroman7-regular.otf` after the
   ruby size changed to 7.2 pt, which gave "not loadable" and confirmed
   invariant 4, and I.Ming copied from `~/Library/Fonts` kept the mode 700, so
   `vendor.mjs` now makes every bundled file readable by all users.
5. A last review of the code from three angles (interface, Rust and
   packaging, Python and LaTeX) found 19 defects, all fixed with tests where
   they concern `app.py`. The main ones were,
   - a word that xjyutping joins across a space (銀 行) could not be
     corrected, since the spot was ignored and the word never matched,
   - editing a line into a copy of another line overwrote that line's
     corrections (`migrate` now leaves them),
   - control characters, such as the soft line break PowerPoint pastes, and
     the ligatures `<<`, `>>` and `,,` broke or changed the PDF,
   - the editor lost what was typed in one field when another was focused,
     and two adjacent copies of a corrected word opened the wrong span
     (`render` now gives each occurrence its start, `at`),
   - Save while Python was still loading dropped every spot, and text typed
     during loading was ignored,
   - the Windows checkout would have given `compile-check.sh` CRLF endings
     (`.gitattributes` and `core.autocrlf false`), and
   - errors of Tectonic and of the file commands reached the teacher as a
     generic line or not at all.

## 4. Open issues

- The Windows installer is checked only by the self-test of the workflow
  and must still be tried by hand on a Windows computer without TeX or Python,
  including a user name with non-ASCII characters.
- A character or word entry taller than a page cannot break (`longtable` rows
  do not split); the app reports it. Long sentences go on over pages.
- The app is not signed, so macOS and Windows ask once before opening it.
- Characters that no bundled Chinese font contains print as a blank; they
  are marked before generating and listed after it. Latin letters have no
  fallback, so a letter that Latin Modern or the Jyutping font lacks (such as
  α) prints as a blank too.
- JyunsaiKaai, the only open Kai font with Hong Kong school forms, has been
  unmaintained since 2024 and covers fewer rare characters than the others;
  those come from the fallback fonts.

## 5. How to test

```bash
PYTHONPATH=../xjyutping-py/src:py python3 -m pytest py/test_app.py
```

```bash
scripts/compile-check.sh
```

```bash
cd src-tauri && cargo test
```

`npm test` runs the tests of the TypeScript modules.

The first runs the tests of `app.py`, the second compiles the fixture for
the three audiences and once with each other font with the bundled engine
from an empty cache without network and renders the pages to
`.downloads/check/`. The third tests the Rust helpers.

## 6. Version 1.1.0 (2026-10-03)

### 6.1 The request

After 1.0.0, the user asked for a third choice of the students' language,
Cantonese speakers, whose blank column is headed 筆記; for the attached brush
character 粵 on white as the logo; for an option to start each vocabulary
list with a version of an attached chart of the six tones, without adding
much to the TeX engine; and, before the release, for sentences without the
table, since their plain Jyutping made it crowded. The questions asked gave
the chart as drawn (levels 1–5, 55 35 33 21 13 22, the colours of the image),
English names followed by the traditional ones in English lessons, a white
tile with rounded corners for the icon and a release as 1.1.0.

### 6.2 Cantonese speakers and the sentences

The audience is now one of `en`, `zh` and `yue` (`_audience` in `app.py`,
with `en` as fallback for anything else). `TEXT['yue']` is the Chinese text
of `zh` with `blank: '筆記'`, and the date is written in Chinese for both. In
the UI it is the third radio button, 廣東話.

Sentences are written by `_sentence`: the sentence in `\Large` with its
readings through `\xjyutping{…}{…}`, as before, then the label (English:,
普通話： or 筆記：) and one writing line per 15 characters, at most three, all
in the `sentence` environment of the preamble, which keeps a sentence on one
page unless it is longer than a page. The plain
Jyutping of a sentence is no longer printed, since the rubies carry it.

### 6.3 The tone chart

The chart is drawn by TeX in `picture` mode with `pict2e` (arrows at any
slope, thick lines) and `color`, which the preamble loads only when the
lesson asks for the chart. We chose this over TikZ, which would have added
several MB of files to the bundle, and over a prepared image, which would
have needed `graphicx` and a separate file to keep in step with the fonts.
The harvest with the chart added eight files (`pict2e.sty`, `pict2e.cfg`,
`p2e-xetex.def`, `color.sty`, `color.cfg`, `xetex.def`, `trig.sty` and
`mathcolor.ltx`), and `tex/tl2024/` grew from 15.6 to 15.7 MB.

`TONES` in `app.py` holds, for each tone, the start and end pitch level, where
the arrow starts and ends across the chart, its colour, the positions of the
Chinese and of the two-line English label and the names. Each label sits on a
white box, so that the dotted levels do not run through it. The positions
were set by rendering both versions, so a change to the names or the font
should be checked the same way (`scripts/compile-check.sh`). The fixture
lesson has the chart on, so the harvest and the compile check cover it, and
so does the self-test of the built app.

### 6.4 The icon

This was the icon of 1.x; `scripts/icon.sh` now makes `icon-source.png` from
`AppIcon.icon`. The first `icon-source.png` was made from the attached image with
PIL. The paper texture was whitened (grey levels above 200 set to white, the
ink kept), the ink cropped to its bounding box with a margin, and the
character centred at 78% of a white tile of 824 pixels with corners of 185
pixels on a transparent 1024 by 1024 canvas, with a faint shadow, as macOS
icons are drawn. `npx tauri icon` then made every size, and the Android and
iOS sets it also writes were deleted. The character still reads at 32
pixels.

### 6.5 Tests

`py/test_app.py` has three more tests: the Cantonese audience, the tone chart
only when asked (with the English and the Chinese labels), and the sentences
with their lines for each language. `scripts/compile-check.sh` now compiles
the fixture for all three audiences.

## 7. Version 1.2.0: the interface in Svelte (2026-10-03)

### 7.1 The request

After 1.1.0, the user asked for a clean, unified and modern interface in
Svelte that follows the system's light or dark mode. The questions asked gave
a header with two panes, an ink accent and a release as 1.2.0. Nothing changed
in `py/app.py`, the Rust commands, the TeX bundle or the PDF.

### 7.2 Structure

The 703 lines of the imperative `src/main.ts` became the following parts,
with the same logic.

| Path | What it is |
| --- | --- |
| `src/main.ts` | Mounts `App.svelte`. |
| `src/App.svelte` | The layout, the window title, the keyboard shortcuts and Present. |
| `src/lib/types.ts` | The JSON shapes of `py/app.py`. |
| `src/lib/python.ts` | Pyodide (with the 30 s timeout) and typed calls to `render`, `candidates`, `check`, `clean`, `migrate`, `make_tex` and `versions`. |
| `src/lib/platform.ts` | The store (or `localStorage` in a plain browser), the Rust commands, the window and the fonts of the PDF. |
| `src/lib/lesson.svelte.ts` | The state: the lesson, its file, the rows derived from `render`, the correction editor and every action. |
| `src/components/` | `Header`, `TextPane`, `PreviewPane`, `PreviewRow`, `CorrectionPopover`, `CorrectionsDialog`, `Toast`, and the small `Segmented`, `Switch`, `IconButton` and `Icon`. |
| `src/app.css` | The design tokens and the shared buttons. |

The rows are now derived from the lesson (`$derived` over a snapshot of it),
so any change to the lesson redraws the preview, where 1.1.0 called `render`
by hand. A character is a `<span role="button">` around its `<ruby>`, since a
ruby may not carry the role of a button, and the characters are written
without whitespace between them, which would show as gaps. The icons are ten
paths of Lucide (ISC licence) copied into `Icon.svelte`, so there is no icon
dependency. `npm run build` runs `svelte-check --fail-on-warnings` first.

### 7.3 Design

The colours are tokens on `:root`, redefined under `prefers-color-scheme:
dark`. `light-dark()` was not used, since WKWebView on macOS 13.3 (Safari
16.4) lacks it. The accent is ink, near-black in light mode and near-white in
dark mode, while the marks keep their own colours in both (corrections blue,
guesses amber, missing readings red), and the text colours keep a contrast of
4.5:1 or more on their surfaces. The segmented control and the switch are
built on radio buttons and a checkbox, so the keyboard and screen readers
work, and motion is turned off under `prefers-reduced-motion`.

### 7.4 Checks

Every feature of 1.1.0 was exercised in the browser pane with Vite, in light
and dark mode, at 1280×820 and at the minimum 760×480: a correction typed in
one field survives focusing the next, a word correction reaches all three
occurrences, a missing reading takes a spot, the kind tag cycles, widening
stops at punctuation, Esc closes the editor before it leaves Present, a line
edit keeps its spot, an adjacent occurrence opens its own span, the corrections
dialog resets and counts and the lesson, the students' language and the tone
chart survive a reload and are kept by New.

## 8. Version 1.2.1: a simpler codebase (2026-10-03)

After 1.2.0, the user asked for a review of the whole repository for
unnecessary complexity and for every fix that loses no functionality. The
changes are the following.

- `src-tauri/src/lib.rs` and the six-line `main.rs` are merged into one
  `main.rs`, without the `[lib]` target (staticlib, cdylib and rlib) and the
  `mobile_entry_point` of the template, since the app runs on desktops only.
- Tectonic is started with `std::process::Command` on the file next to the
  app's executable (`tectonic.exe` on Windows), found with Tauri's own
  `current_exe`, which resolves a symlinked executable, and run in
  `spawn_blocking` with `CREATE_NO_WINDOW` on Windows, as the shell plugin did. Without the plugin,
  `Cargo.lock` lost 96 lines and the .dmg about 1.4 MB.
- In `py/app.py`, the glyph lookup uses `bisect.bisect_left` and
  `functools.cache` (the fallback for a missing `glyphs.txt` is gone, since the
  file is always shipped), `migrate` finds the edited part with
  `os.path.commonprefix` and `candidates` removes duplicates with
  `dict.fromkeys`.
- The store has one `set(field, value)` in place of three setters, the header
  hides itself in Present, the 粵 mark is imported from `src-tauri/icons`
  instead of a copy and `vite.config.ts` lost the mobile host settings of the
  template.
- The `vite preview` script, `.vscode/extensions.json` and the entries of
  `.gitignore` for tools the project does not use are removed.

The plugin-store was kept, although `localStorage` could replace it, since the
users of 1.0.0 to 1.2.0 would lose their corrections database without an
import of the store files. The old and the new `py/app.py` gave the same
output for `render`, 224 candidate lists, 200,000 code points of the glyph
lookup, 14 line edits and the six LaTeX sources, and the universal build
passed its self-test.

## 9. Version 1.3.0: settings and fonts (2026-10-13)

### 9.1 The requests

The user asked for a settings panel with three PDF options (each part on its
own page, fancy Jyutping as in the LaTeX package, evenly spaced or tightly
packed characters), a separate switch for fancy Jyutping in the preview, a
centred blank column, a choice of the Chinese and the Jyutping font for both
the window and the PDF with an error for characters the font lacks, which was
then changed into a fallback that is noted but never stops the PDF, and the
release of xjyutping-tex 1.5.2 in a new version of the tool.

### 9.2 Even spacing and page breaks

`width=auto` of xjyutping measures the rubies of a block, but a manual
`\xjyutping{<entry>}{<readings>}` keeps the width it has. The preamble
therefore measures every syllable of the lesson at `\Large` with the
package's internal `\__xjyutping_ruby:nn` at `\begin{document}` and sets
`width` to the widest, so fancy marks count. The internal macro is the one
coupling to the package's internals; if it is renamed, the compile check and
the self-test fail with a TeX error. Separate pages put `\clearpage` before
every section but the first, so the characters stay with the title and the
tone chart.

### 9.3 The fonts

Fifteen agents downloaded, measured and test-compiled 33 candidate fonts with
two scripts that are not part of the repository: one counted coverage of the
30,089 characters with readings, the 18,083 with a known frequency, the 5,066
frequent ones outside Big5 (嘅咗啲喺嚟…) and the character tokens of
HKCanCor, and one compiled a test page with the app's own Tectonic offline.
A second agent per recommended font downloaded it again and tried to refute
the recommendation (hash, licence text, one static face, compile). The
choices were one font per style: Chiron Hei HK (Hong Kong forms, 100% of the
frequent characters), GenSenRounded TW and JyunsaiKaai, the only open Kai
with Hong Kong school forms. LXGW WenKai TC was left out because it merges
variants, so that 教 prints as 敎 and 值 as 値; TW-Kai and TW-Sung keep their
Plane 2 characters in separate files; Edukai is CC BY-ND with an extra
written-application clause.

The code points xeCJK 3.9 sets in the CJK font (its classes CJK, FullLeft,
FullRight and HangulJamo with the template's extra CJK ranges) were read
from `\XeTeXcharclass` for every code point up to U+3FFFF and are the 29
ranges of `CJK_FONT_RANGES` in `py/app.py`. xeCJK takes a list of fallback
fonts and initialises each only when a character first needs it, so the
other Chinese fonts are declared in the order of `py/fonts.json` at no cost
for lessons that need none of them, and only the fonts used are embedded.

### 9.4 Review

Before the release, four agents reviewed the changes and two more tried to
refute each finding. Confirmed and fixed: Tauri's asset protocol allowed only
the two fonts of 1.2 (`assetProtocol.scope` in `tauri.conf.json`), so the
window could not show any other font, which the self-test now catches (2 of
10 fonts before the fix, 10 of 10 after); on Windows the job list of
`compile-check.sh` ended in a carriage return; `LICENSE` did not list the new
fonts; xeCJK's CM marks (U+302A to 302F, U+3099 and 309A), which it sets in
the Chinese font without fallback, and private-use characters were not
checked; and a failed font load left the previous font on screen.

## 10. Text sliding out of view on Windows (2026-10-22)

A teacher filmed the lesson text vanishing while typing with Cangjie on
Windows 11: only the ends of the longest lines stayed, and the text came back
now and then. It never happened on macOS.

The cause was pinch zoom. wry sets WebView2's `IsPinchZoomEnabled` from
`zoomHotkeysEnabled` (`webview2/mod.rs` in wry), so a pinch on a touchpad or
touchscreen magnified the page as a page scale. The layout stays as it is,
the window shows part of the page, and that part can be panned although the
page has no scrollbars. `follow()` in `TextPane.svelte` used
`scrollIntoView`, which also pans this view, so each committed line panned it
towards the preview row; Chromium's caret reveal panned it back while typing.
`window.scrollX` and the text box's `scrollLeft` stay 0; only
`visualViewport.offsetLeft` and `offsetTop` show the pan, which is why the
first checks missed it. In Chrome, CDP's `Emulation.setPageScaleFactor` (or
`Input.synthesizePinchGesture`) at 1.1 to 1.14 reproduces the video.

The fix:
- `scrollIntoView` now takes `container: 'nearest'` (Chromium 140), so only
  the preview scrolls; `vite-env.d.ts` declares the option for TypeScript.
- `additionalBrowserArgs` in `tauri.conf.json` adds `--disable-pinch`. This
  option replaces wry's default arguments, so they are repeated in front of
  it; compare them with wry's list when updating wry. Setting
  `IsPinchZoomEnabled` from Rust was not used, as Microsoft says it applies
  only after the next navigation, which Tauri's setup is too late for.

Still to try by hand on Windows: a pinch on a touchpad and on a touchscreen
must not magnify the page, and Ctrl+= and Ctrl+- must still zoom.

