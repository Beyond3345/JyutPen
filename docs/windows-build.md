# Building the Windows installer

This guide builds the Windows installer of 粵筆 · JyutPen on a Windows
computer and adds it to a GitHub release that was made for macOS only. That
release comes from the build workflow started by hand with "release" ticked
and "windows" unticked (see
[Building from source](../README.md#building-from-source) in the README). The
examples use version 2.0.0; for another version, replace it everywhere.

Do not push a tag for the version from Windows. A pushed tag `v…` starts the
full workflow, which builds both installers again and makes a second draft
release. The tag of a release made by hand already exists once it is
published.

## What you need, once

- Windows 10 or 11, 64-bit
- [Git for Windows](https://git-scm.com/download/win), which brings Git Bash
- [Node.js](https://nodejs.org) LTS
- [Python](https://www.python.org/downloads/windows/) 3.13, with "Add
  python.exe to PATH" ticked
- [Rust](https://rustup.rs) with the stable `x86_64-pc-windows-msvc`
  toolchain, and the Microsoft C++ Build Tools with the "Desktop development
  with C++" workload, as in
  [Tauri's prerequisites](https://v2.tauri.app/start/prerequisites/)
- Microsoft Edge WebView2, which Windows 11 and updated Windows 10 include
- [GitHub CLI](https://cli.github.com), signed in with `gh auth login`, to
  upload the installer (or the GitHub website)

The first build downloads NSIS, Tectonic, the fonts and Pyodide, so the
computer needs internet access.

## 1. Get the sources

The three repositories sit side by side. The tool is checked out at the
release's tag, and xjyutping-py and xjyutping-tex at the commits that
`XJYUTPING_PY_COMMIT` and `XJYUTPING_TEX_COMMIT` give at the top of
`.github/workflows/build.yml` for that tag.

Keep Unix line endings first. Git for Windows converts them by default, and
the shell script of step 3 then fails:

```powershell
git config --global core.autocrlf false
```

Then, in PowerShell, in the folder that is to hold the three repositories:

```powershell
git clone https://github.com/Beyond3345/JyutPen
git clone https://github.com/Beyond3345/xjyutping-py
git clone https://github.com/Beyond3345/xjyutping-tex
git -C JyutPen checkout v2.0.0
Select-String -Path JyutPen\.github\workflows\build.yml -Pattern 'XJYUTPING_(PY|TEX)_COMMIT'
```

The last command prints the two commits. For 2.0.0 they are:

```powershell
git -C xjyutping-py checkout 8afd25f7dfdffcd4c18b85fa29a41bf8bae50d8a
git -C xjyutping-tex checkout 6dd2264a7e49e358ee0ecc7f565023dd74649bfc
```

If the repositories were cloned before, run `git fetch` in each of them
first.

## 2. Fetch the bundled files

In PowerShell, in `JyutPen`:

```powershell
npm ci
node scripts/vendor.mjs
```

`vendor.mjs` copies the Python package and the LaTeX package from the two
sibling repositories, and downloads Tectonic for Windows, the fonts and
Pyodide, each checked against a pinned sha256. It ends with a line such as
`vendor: ready for x86_64-pc-windows-msvc (… xjyutping-tex 2.0.0 …)`.

## 3. Check the PDF engine

In Git Bash, in `JyutPen`:

```bash
PYTHON=python scripts/compile-check.sh --engine-only
```

Every line must start with `ok`. The check compiles a sample lesson with the
bundled Tectonic for each audience and each font, as the workflow does
before it builds.

## 4. Build

In PowerShell, in `JyutPen`:

```powershell
npx tauri build --bundles nsis
```

The installer is
`src-tauri\target\release\bundle\nsis\JyutPen_2.0.0_x64-setup.exe`. The
build ignores `src-tauri/icons/Assets.car`, which only macOS uses; Windows
gets `icon.ico`.

## 5. Test it

The built app tests itself. It loads every font, checks that the window fits
the screen, reads a sample lesson and compiles it to a PDF, then writes a
report and quits:

```powershell
cd src-tauri\target\release
$report = "$env:TEMP\jyutpen-self-test.txt"
$app = Start-Process -FilePath .\JyutPen.exe -ArgumentList '--self-test', $report -PassThru -Wait
Get-Content $report
$app.ExitCode
```

The report starts with `app 2.0.0, xjyutping-py 2.0.0, xjyutping-tex 2.0.0`
and ends with `self-test ok`, and the exit code is 0.

Then install `JyutPen_2.0.0_x64-setup.exe`, open JyutPen, type a line and
generate a PDF. If xjyutping-Tool is installed, uninstall it in Settings,
Apps, leaving "Delete the application data" unticked: JyutPen keeps using
that data (the lessons, settings and corrections).

## 6. Add it to the release

Upload the installer, from `JyutPen`:

```powershell
gh release upload v2.0.0 src-tauri\target\release\bundle\nsis\JyutPen_2.0.0_x64-setup.exe --repo Beyond3345/JyutPen
```

Then add Windows to the release notes, which were written for macOS only:

```powershell
gh release view v2.0.0 --repo Beyond3345/JyutPen --json body -q .body > notes.md
notepad notes.md
gh release edit v2.0.0 --repo Beyond3345/JyutPen --notes-file notes.md
```

In `notes.md`, under "Installing", add this line after the one for macOS:

```
- Windows 10 or 11: run `JyutPen_2.0.0_x64-setup.exe`; if SmartScreen warns about an unknown publisher, choose "More info", then "Run anyway".
```

Change "It does not need Python or TeX" in the last line to "Neither needs
Python or TeX".

Both can also be done on the website: on the release's page, choose Edit,
drop the installer onto the assets area, edit the notes, then choose Update
release.

## 7. Offer it as an update

The installed copies of JyutPen read `latest.json` of the newest release. A
release made for macOS only has no entry for Windows there, so on Windows
"Check now" says that there is no update for the computer yet. The entry
needs the installer's signature, made with the private key of
[Signing updates](../README.md#signing-updates) in the README. The key need
not be on the Windows computer: do this step in Terminal on the Mac that has
it, in `JyutPen` after `npm ci`.

Download the installer from the release, so that the signed file is the one
that users get, and sign it (the command asks for the key's password):

```bash
V=2.0.0
gh release download v$V --repo Beyond3345/JyutPen --dir update -p '*-setup.exe' -p latest.json
npx tauri signer sign -f ~/.tauri/jyutpen.key --app-version $V update/JyutPen_${V}_x64-setup.exe
```

Then add the entry and put `latest.json` back:

```bash
python3 - $V <<'EOF'
import json, sys
version, file = sys.argv[1], 'update/latest.json'
exe = f'JyutPen_{version}_x64-setup.exe'
latest = json.load(open(file, encoding='utf8'))
assert latest['version'].lstrip('v') == version, latest['version']
latest['platforms']['windows-x86_64'] = {
    'signature': open(f'update/{exe}.sig').read().strip(),
    'url': f'https://github.com/Beyond3345/JyutPen/releases/download/v{version}/{exe}',
}
json.dump(latest, open(file, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
EOF
gh release upload v$V update/latest.json --clobber --repo Beyond3345/JyutPen
rm -r update
```

Check it on Windows with an older version of JyutPen installed: Settings,
"Check now" offers the new version, and it downloads and installs.

## Without a Windows computer

GitHub can build the installer instead. Under Actions, build, choose "Run
workflow" on the release's tag, with "release" unticked and "windows"
ticked. When the run has passed, its artifacts hold the installer, which is
uploaded as in step 6 and offered as an update as in step 7.
