# 粵筆 · JyutPen

JyutPen (粵筆, "Cantonese pen"; called xjyutping-Tool up to 1.3.4) is a
desktop teaching tool for Cantonese lessons, built on the xjyutping packages.
It is for teachers who want their vocabulary and sentences shown with Jyutping
above every character while they type in class, and a vocabulary list for the
students at the end of the lesson. The tool runs on macOS and Windows and
needs neither Python nor TeX on the computer, since both are bundled with it.

## What it does

The window is divided into two parts. On the left, the teacher types one word
or sentence per line, and on the right every line appears at once with its
Jyutping above the characters. The readings come from
[xjyutping-py](https://github.com/Beyond3345/xjyutping-py), which runs inside
the app, so they are exactly the readings of the
[xjyutping](https://github.com/Beyond3345/xjyutping-tex) LaTeX package.

When a reading is wrong, or the teacher prefers another one, a click on the
character opens an editor with the possible readings. At the end of the lesson,
Generate PDF writes a vocabulary list typeset by the xjyutping LaTeX package,
with a title, the author and the date, and with the entries grouped into
characters, words and sentences. The characters and the words are set in
tables of the characters with their Jyutping, the Jyutping on its own and a
blank column for the students, while each sentence is written out with its
Jyutping above the characters and lines under it. The blank column and the
lines are headed English or 普通話 for translation, or 筆記 for notes when the
students already speak Cantonese, and the vocabulary list can start with a
chart of the six tones. Settings also chooses the Chinese font and the
Jyutping font, which the window and the PDF both use, evenly spaced or tightly
packed characters, fancy tone marks and a new page for each part.

## Installing

### macOS

1. Open `JyutPen_<version>_universal.dmg` and drag JyutPen into Applications
2. Open the app once from Applications, then allow it in System Settings, Privacy & Security, "Open anyway"

The second step is needed because the app is not signed with an Apple
Developer ID. The app needs macOS 13.3 or later and runs on both Apple Silicon
and Intel Macs. When updating from xjyutping-Tool, delete `xjyutping-Tool` from
Applications; JyutPen keeps its lessons, settings and corrections.

### Windows

1. Run `JyutPen_<version>_x64-setup.exe`
2. If SmartScreen warns about an unknown publisher, choose "More info", then "Run anyway"

The installer installs for the current user only and needs no administrator
rights. It uses Microsoft Edge WebView2, which Windows 11 and updated Windows
10 already include; on a computer without it and without internet access, the
installer cannot add it. When updating from xjyutping-Tool, uninstall it in
Settings, Apps, leaving "Delete the application data" unticked: JyutPen goes
on using that data, the lessons, settings and corrections.

## Using the tool

1. Enter the title, the author and, if it should not be today, the date
2. In Settings (the gear), choose whether the students speak English, Mandarin (普通話) or Cantonese (廣東話), and the other options of the PDF
3. Type the vocabulary and sentences on the left, one per line
4. Check the readings on the right and correct any by clicking the character
5. Click Generate PDF and choose where to save the vocabulary list

Characters that xjyutping has to guess between several readings are underlined
with orange dots, so they are the ones to check first. A red `?` marks a
character with no reading in the data, which must be given one before the PDF
can be made. A dashed orange box marks a character the chosen Chinese font
lacks, which the PDF prints in another of the bundled fonts, and a dashed red
box one that prints as a blank, since no bundled Chinese font has it or, for
a Latin letter, Latin Modern or the Jyutping font lacks it. Neither stops the
PDF.

### Correcting a reading

A correction applies to the place where it is made, and to the same place in
any line that is exactly the same, and nowhere else. The
same word or character in another line, or elsewhere in the same line, keeps
xjyutping's reading: 地下 corrected inside 地下樂團 does not change 地下
standing alone.

- Clicking any character of a word, shown with a thin line under it, opens
  the word. The two Add buttons, with arrows to the left and right, add the
  neighbouring characters, so that several characters can be corrected
  together.
- Clicking a character that stands alone opens that character.

Corrected characters are shown in vermilion. Lessons saved before 2.0.0 corrected
a word in the whole lesson; when such a lesson is opened, each of those
corrections is kept at every place where it applied, so the lesson reads as
before and each place can then be changed or reset on its own. Saving the reading xjyutping gave removes the correction,
and so does Reset. Corrections (n) lists the corrections of the lesson, each
with its own Reset. Cmd+Z (Ctrl+Z on Windows) takes back the last change of
the text or of its corrections, and Shift with it (or Ctrl+Y) makes the change
again.

### Characters, words and sentences

The tag at the end of each line says in which part of the PDF the line will be
printed. A line with one character goes to Characters, a word or a short
phrase without sentence punctuation goes to Words, and anything else goes to
Sentences. Clicking the tag changes this (automatic, Character, Word,
Sentence). A line that appears twice is printed once.

Characters and words are printed in tables, and sentences are written out on
their own, each with its Jyutping above the characters and one to three lines
under it for the translation or notes, depending on its length.

### Settings

The gear next to Corrections opens the settings. Under Fonts are the
Chinese font of the characters and the Jyutping font of the readings, which
the window and the PDF both use, with a sample.

| Chinese font | Style | Notes |
| --- | --- | --- |
| I.Ming (default) | 明體 | old-print Ming forms, the widest repertoire |
| Noto Serif CJK HK | 宋體 | Hong Kong reference forms |
| Chiron Hei HK | 黑體 | Hong Kong forms |
| GenSenRounded TW | 圓體 | rounded, common print forms |
| JyunsaiKaai | 楷書 | Hong Kong school forms; fewer rare characters |
| Ku Mincho | 明朝體 | commercial (Kowloon Type), installed by you |
| Prison Gothic | 黑體 | commercial (Road Research Society), installed by you |

| Jyutping font | Style |
| --- | --- |
| Latin Modern Roman (default) | serif, the font of the rest of the PDF |
| Andika | sans designed for beginning readers |
| Atkinson Hyperlegible | high-legibility sans |
| Source Sans 3 | sans |
| Source Serif 4 | serif |

Ku Mincho and Prison Gothic are commercial fonts whose licences do not allow
an app to include them, so the tool uses the copy installed on the computer
(in `/Library/Fonts` or `~/Library/Fonts` on macOS, and in the Fonts folder
of Windows or of the user). Settings marks each as installed or not, and
choosing one that is not installed shows an error asking you to buy and
install it yourself. A lesson saved with such a font opens on a computer
without it with the same error; the preview then shows other fonts, and
Generate PDF needs the font installed or another one chosen. Only Chinese
fonts can be such installed fonts. The font is copied into the app's cache
folder for the PDF and deleted again afterwards (or, if the app was closed
meanwhile, when it next starts or makes a PDF). Fonts installed on Windows
as shortcuts to another folder are not found.

Both licences allow a document with the font embedded to be shared only when
its readers can view and print it but not edit it or take the font out of it.
A PDF made with one of these fonts is therefore protected: it opens without a
password and can be printed, but not edited or copied from. Prison Gothic's
licence speaks of the font embedded as rasterised or outlined shapes, so read
it before sharing such a PDF; using the fonts within their licences is the
teacher's responsibility.

A character the chosen Chinese font lacks is printed in the first of the
other bundled Chinese fonts, in the order above, that has it. The preview marks it
with a dashed orange box whose tooltip names both fonts, and Generate PDF
lists such characters after saving. Latin letters of the lines are set in
Latin Modern Roman, and in the Jyutping column of the tables in the Jyutping
font, without such a fallback.

Under Preview, Fancy Jyutping (on by default) draws the tone strokes of the
PDF above the characters on screen too; it is a setting of the app, not of
the lesson. The settings under PDF are,

| Setting | Default | Meaning |
| --- | --- | --- |
| The students speak | English | Heads the blank column and the lines: English, 普通話, or 筆記 for notes. |
| Evenly spaced characters | on | Every character is as wide as the longest Jyutping of the lesson. Off, each character is only as wide as its own Jyutping. |
| Fancy Jyutping | on | The tone numbers above the characters become strokes tracing the pitch with a small number, as the `fancy` option of xjyutping draws them. The Jyutping column keeps the plain numbers. |
| Each section on its own page | off | Words and sentences each start a new page; the characters stay on the first page. |
| Tone chart | off | The list starts with a chart of the six tones. |

The fonts and the PDF settings are kept in the lesson, and a new lesson keeps
those of the previous one. Lessons saved before these settings existed open
with the defaults.

Under Readings are two settings for how the text is read,

| Setting | Default | Meaning |
| --- | --- | --- |
| Characters | Auto | Auto reads each paragraph (lines between blank lines) as simplified or traditional by the characters in it, then by the whole lesson, and as traditional where nothing tells. Traditional and Simplified fix the script. Simplified text is printed as typed. A short lesson in simplified characters is safer with Simplified. |
| Lazy sounds | Off | On writes the lazy sounds (懶音): n- as l-, no ng-, gw- and kw- as g- and k- before o, and syllabic ng as m (你我 *lei5 o5*). All mergers also writes -ng as -n and -k as -t. Readings typed as corrections are left alone. |

### The tone chart

With Tone chart ticked, the vocabulary list starts with a chart of the six
tones of Cantonese, drawn as arrows over five pitch levels (1 陰平 55, 2 陰上
35, 3 陰去 33, 4 陽平 21, 5 陽上 13, 6 陽去 22). In lessons for Mandarin or
Cantonese speakers the labels are the traditional names, and in lessons for
English speakers they read, for example, "Tone 1 (陰平) High level". The choice
is kept in the lesson, and a new lesson keeps the choice of the previous one.

### Lessons

The arrow beside Open lists recent lessons. Cmd (Ctrl on Windows) with N, O,
S, P or comma is New, Open, Save, Generate PDF or Settings.

New, Open and Save work with lesson files (`.jyutlesson`), which keep the
text, the title, the author, the date, the students' language and all
corrections. The lesson on screen is also kept between launches, so closing
the app loses nothing, and New and Open ask before replacing changes that are
not saved in a file.

### Updates

JyutPen asks GitHub for a newer version when it starts and every six hours
(Settings → Updates turns this off; Check now asks at once). A newer version
shows as a pill in the header; nothing is downloaded until you click
Download & Update, and nothing is installed until you click Restart to
Update, which saves the lesson on screen first. Later hides the pill for a
day, Skip until a newer version. An update is installed only if its
signature matches the key built into the app. On macOS the app must be in
Applications (or any folder you can write to), not run from the disk image.

### Presenting in class

The minus and plus buttons change the size of the annotated text, and Present shows only the
annotated text on the whole screen, without the input and the marks. Esc,
or the × in the corner, leaves it. The eye beside it, or H, hides the
readings for a quiz: click a character to show its reading, and press H again
to show them all.

### Sending corrections to the maintainer

Every correction is also recorded in a small database on the computer, so
that the readings of xjyutping can be improved. In Corrections (n), "Export
all corrections" writes them to `xjyutping-corrections-<date>.json`, which can
be sent to the maintainer through the
[issues of xjyutping-tex](https://github.com/Beyond3345/xjyutping-tex/issues).
Each record holds the word or character, the reading xjyutping gave, the
corrected reading, the line it was corrected in and the versions used, and
nothing leaves the computer unless the teacher sends the file. Once the file
is sent, "Clear history" deletes the recorded corrections from the computer,
after asking, so that the next export holds only new ones. The corrections in
the lessons themselves stay.

## How it works

The tool is mainly divided into three parts, the window, the readings and the
PDF.

- The window is a [Tauri](https://tauri.app) 2 app whose interface is written
  in [Svelte](https://svelte.dev) 5 (`src/App.svelte`, `src/components/` and
  `src/lib/`) and follows the system's light or dark mode. The Rust side
  (`src-tauri/src/main.rs`) only runs the TeX engine and reads and writes the
  files chosen in dialogs.
- The readings come from xjyutping-py, unchanged, running under
  [Pyodide](https://pyodide.org) inside the window. `py/app.py` applies the
  corrections on top of xjyutping's reading and writes the LaTeX source.
  Corrections never change how xjyutping divides a line into words, so a
  correction cannot change the reading of another line.
- The PDF is typeset by [Tectonic](https://tectonic-typesetting.github.io)
  0.17.0, a self-contained XeTeX engine shipped inside the app, from the
  TeX Live 2024 files the template needs (`tex/tl2024/`), the xjyutping package and
  the bundled fonts of `py/fonts.json`. The chosen Chinese font is xeCJK's
  main font and the other bundled Chinese fonts are its fallbacks, which it
  loads only when a character needs one. An installed commercial font is found
  by its PostScript name (`src-tauri/src/main.rs`, with ttf-parser), which also
  reads the code points it has for `py/app.py`, gives its bytes to the window,
  and copies it next to the lesson while Tectonic runs. `py/glyphs/` holds the code points of each font, from
  which `py/app.py` tells which characters a font lacks and which font prints
  them instead, and the window shows the chosen fonts from the same files.
  Every entry is written with `\xjyutping{<entry>}{<readings>}`, which gives
  each character the reading shown on screen, so the PDF always matches the
  window.

The table style follows the vocabulary tables of the workspace's
`test/main.tex`: centred columns, inner vertical rules only and a double line
under the header.

## Building from source

The tool reads xjyutping from the two sibling repositories, so the three
repositories sit side by side, as in the workspace.

```
xjyutping/
  JyutPen/          this repository (xjyutping-Tool up to 1.4.0)
  xjyutping-py/     https://github.com/Beyond3345/xjyutping-py
  xjyutping-tex/    https://github.com/Beyond3345/xjyutping-tex
```

1. Install Node.js and Rust, and on macOS run `rustup target add x86_64-apple-darwin`
2. Run `npm ci` in `JyutPen`
3. Run `npm run tauri dev` to try the app
4. Run `CI=true npm run tauri build -- --target universal-apple-darwin` for the macOS app and `.dmg`

The `CI=true` makes Tauri skip arranging the `.dmg` window through Finder,
which fails when the build does not run in a logged-in Terminal.

Before each run, `scripts/vendor.mjs` copies the Python package, the
xjyutping LaTeX package and the Pyodide runtime into the app and downloads
Tectonic and the fonts, each checked against a pinned sha256 and cached in
`.downloads/`. The environment variables `XJYUTPING_PY` and `XJYUTPING_TEX`
point it at other copies of the two repositories.

The released installers are built by GitHub Actions
(`.github/workflows/build.yml`), since Tauri cannot build the Windows one on a
Mac. The workflow checks out xjyutping-py and xjyutping-tex at the commits
given at its top and builds the Windows installer and the macOS `.dmg`, each
checked with the self-test described under Testing.

1. Bump the version in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`, and add its entry to `CHANGELOG.md`
2. Commit, then push a tag such as `v1.0.0`

The tag creates a draft release with the notes of that version from
`CHANGELOG.md`, both installers are attached to it, and it is published once
both builds have passed. Started by hand (Actions, build, "Run workflow"), the
workflow only builds, and the installers are kept as artifacts of the run.
With "release" ticked it releases the version of `package.json` instead of
step 2, making the tag when the release is published, and with "windows"
unticked it builds and releases the macOS `.dmg` only.
[docs/windows-build.md](docs/windows-build.md) explains how to build the
Windows installer on a Windows computer and add it to such a release.

### Changing the app icon

The icon is `src-tauri/icons/AppIcon.icon`, an Icon Composer document: 粵 in
GenSen Rounded TW Bold (SIL Open Font License) on paper, with a short
vermilion bar above it for its reading. Each layer has its colours for the
light and the dark look, and white for the tinted one.

Settings → App icon offers three other marks: J, a practice cell and a seal.
They are in `src-tauri/icons/marks`: `<mark>-light.svg` and `-dark.svg` for the
header and Settings, `<mark>.png` for the Dock, `<mark>-square.png` for the
Windows taskbar. The chosen mark replaces the icon only while the app runs;
the app bundle, Finder, Launchpad and the Start menu keep 粵.

1. Edit `src-tauri/icons/AppIcon.icon` in Icon Composer
2. Run `scripts/icon.sh` (it needs Xcode 26 or later). It compiles the icon
   into `src-tauri/icons/Assets.car`, which the app carries, and exports it
   for the systems that cannot use it: `icon-source.png` (the light icon on
   the 1024 px grid of macOS icons), the `.icns` of older macOS, and the
   Windows `.ico` and the PNGs made from it by `tauri icon`
3. If mark A changed, also update `src-tauri/icons/marks/A-*`

The builds take `Assets.car` as it is rather than compiling the `.icon`
themselves: `actool`'s background server fails ("failed to run actool", "Bad
file descriptor") when Tauri is the program that starts it, so `icon.sh`
stops any running server first and compiles from the shell.

### Signing updates

The updater installs only archives signed with the key whose public half is
`plugins.updater.pubkey` in `src-tauri/tauri.conf.json`. Make the key once
and keep the private half out of the repository:

```sh
npx tauri signer generate -w ~/.tauri/jyutpen.key
```

Put the contents of `~/.tauri/jyutpen.key.pub` into `pubkey`, and the private
key and its password into the repository secrets `TAURI_SIGNING_PRIVATE_KEY`
and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. A release then attaches the signed
archives and `latest.json`, and is published only when `latest.json` lists
every platform. Losing the private key means the installed copies can no
longer be updated and must be reinstalled by hand.

### Changing the PDF template

The template is in `make_tex` and `PREAMBLE` in `py/app.py`. Since the bundle
holds only the TeX files the template uses, a change that needs another file,
such as a new package or font size, needs the bundle rebuilt.

1. Run `PYTHONPATH=../xjyutping-py/src:py python3 scripts/harvest_bundle.py`
2. Run `scripts/compile-check.sh` and look at the pages in `.downloads/check/`

The first step compiles `tests/fixture-lesson.json`, with the tone chart, for
the three audiences against the official TeX Live 2024 bundle of Tectonic,
downloading only the files that are used, and copies them into `tex/tl2024/`.
The second compiles the fixture again from the bundle of the app, with an
empty cache and without network, for the three audiences and once with each
other font.

### Adding a font

A font must be a single static face (`.ttf` or `.otf`, not variable and not a
collection) under a licence that allows bundling it. A commercial Chinese
font is added instead with `"system": true`, its PostScript name
(`postscript`), a part of its usual file name (`hint`), the name it is copied
under to compile (`file`) and its `vendor`, and needs no download, glyph table
or licence text. A Jyutping font cannot be a system font yet, since only the
Chinese font is copied to compile.

1. Add it to `py/fonts.json` with a pinned URL (a release asset, or a raw file
   at a commit), its sha256 and, for a font inside an archive, the archive's
   sha256 and the path of the font in it. The Chinese fonts are tried as
   fallbacks in the order of the file.
2. Add its copyright and licence to `tex/fonts/FONTS.md`, and its licence text
   to `tex/fonts/` if it is a new one
3. Run `node scripts/vendor.mjs`, then `python3 scripts/glyphs.py` (needs
   fontTools), which writes `py/glyphs/<id>.txt`
4. Run the tests and `scripts/compile-check.sh`

## Testing

- `PYTHONPATH=../xjyutping-py/src:py python3 -m pytest py/test_app.py` tests
  the readings, the corrections, the sorting and the LaTeX source
- `scripts/compile-check.sh` compiles the fixture lesson with the bundled
  engine and renders the pages to PNG (with `--engine-only` it skips the
  rendering, as in CI)
- `npm run check` checks the types of the interface with svelte-check, which
  also runs before every build
- `cargo test` in `src-tauri` tests the Rust helpers: file names, logs,
  writing and recovering files, and font names
- `JyutPen --self-test <file>` runs a built app, loads every bundled
  font in its window, checks that the window fits its screen and that the
  preview scrolls, reads a sample lesson with corrections, compiles it (and
  once more with each commercial font installed on the computer) with the bundled engine without asking where to
  save, writes a report to the file and quits with 0 on success (on macOS the
  program is `JyutPen.app/Contents/MacOS/JyutPen`, and CI runs
  it on Windows). It leaves your settings and corrections alone; versions up to
  2.1.0 open and rewrite them, so close JyutPen before you test one of those

## Licences

The code of this repository is released under the MIT licence (`LICENSE`).
The app also ships the following, each under its own licence. The texts are in
`LICENCES.txt` in the app, which the Licences button in Settings opens.

| Part | Licence |
| --- | --- |
| xjyutping-py and the xjyutping LaTeX package | MIT and LPPL 1.3c for the code, CC BY-SA 4.0 for the data |
| Pyodide, with Python | MPL 2.0, PSF License |
| Tectonic | MIT |
| Tauri and Svelte | MIT |
| The Lucide icons | ISC, some MIT |
| TeX Live 2024 files in `tex/tl2024/` | the free licences of each package, mostly LPPL; see `tex/NOTICE.md` |
| I.Ming 8.10 | IPA Font License Agreement 1.0 |
| The other bundled fonts of `py/fonts.json` | SIL Open Font License 1.1, Latin Modern under the GUST Font License |

The fonts are bundled unmodified, with their copyright lines and licence texts
in `tex/fonts/`, which the app also ships. Ku Mincho and Prison Gothic, marked
`"system"` in `py/fonts.json`, are not shipped: the app uses the copies the
teacher installed.

## Troubleshooting

### The app shows "The dictionary could not be loaded"

The readings run in the system's web view, which on macOS is Safari's engine.
It needs macOS 13.3 or later, and on Windows an up-to-date Microsoft Edge
WebView2.

### The first PDF takes longer

The first Generate PDF after installing prepares the TeX engine (about 5 s),
and later ones take about 2 s.

### The end of the panes cannot be scrolled to

A window taller than the screen puts the end of both panes, and of their scroll
bars, behind the taskbar or the Dock. Before 1.3.2 the window could open like
that on Windows with a small or scaled-up screen; it now opens centred and no
larger than the usable part of the screen. A window moved or resized past the
edge of the screen has the same effect, and maximising it brings everything
back.

### A character prints as a blank

None of the bundled Chinese fonts contains it, which the dashed red box shows before
generating. The tool lists such characters after Generate PDF, and replacing
the character with a common variant is the only fix. A Latin letter in the red
box (such as α) is missing from Latin Modern or the Jyutping font, which have
no fallback.
