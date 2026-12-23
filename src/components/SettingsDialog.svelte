<script lang="ts">
  import { store, FONTS, APP_ICONS, markUrl } from '../lib/lesson.svelte'
  import type { Audience, Lazy, PdfOption, Script } from '../lib/types'
  import Icon from './Icon.svelte'
  import Toast from './Toast.svelte'
  import Segmented from './Segmented.svelte'
  import Switch from './Switch.svelte'
  import { updater } from '../lib/update.svelte'
  import { appVersion, commands } from '../lib/platform'

  let version = $state('')
  appVersion().then(v => (version = v))

  const AUDIENCES: [Audience, string][] = [['en', 'English'], ['zh', '普通話'], ['yue', '廣東話']]
  const SCRIPTS: [Script, string][] = [['auto', 'Auto'], ['traditional', 'Traditional'], ['simplified', 'Simplified']]
  const LAZY: [Lazy, string][] = [['off', 'Off'], ['on', 'On'], ['all', 'All mergers']]
  const SWITCHES: [PdfOption, string, string][] = [
    ['evenSpacing', 'Evenly spaced characters', 'Every character as wide as the longest Jyutping; off packs them tightly'],
    ['fancy', 'Fancy Jyutping', 'Tone strokes and small tone numbers, in the style of Visual Jyutping'],
    ['separatePages', 'Each section on its own page', 'Characters stay on the first page; words and sentences start new pages'],
    ['toneChart', 'Tone chart', 'Start the PDF with a chart of the six tones'],
  ]

  const FONT_CHOICES = [['chineseFont', 'chinese', 'Chinese font'], ['jyutpingFont', 'jyutping', 'Jyutping font']] as const
  const SAMPLE: [string, string][] = [['粵', 'jyut6'], ['語', 'jyu5'], ['拼', 'ping3'], ['音', 'jam1']]

  let dlg: HTMLDialogElement | undefined = $state()
  // shown in the dialog, since a notice would sit behind it
  let fontError = $state('')

  let licenceError = $state('')
  async function openLicences() {
    licenceError = ''
    try {
      await commands.openLicences()
    } catch (e) {
      licenceError = `The licences could not be opened. ${e}`
    }
  }

  $effect(() => {
    if (!dlg) return
    if (store.settingsOpen && !dlg.open) {
      // a font may have been installed since
      fontError = ''
      store.checkInstalled()
      dlg.showModal()
    } else if (!store.settingsOpen && dlg.open) dlg.close()
  })

  // a font that is not installed is refused, and the list shows the font in use again
  async function choose(key: 'chineseFont' | 'jyutpingFont', select: HTMLSelectElement) {
    fontError = (await store.chooseFont(key, select.value)) ?? ''
    if (fontError) select.value = store.lesson[key]
  }
</script>

<dialog bind:this={dlg} onclose={() => (store.settingsOpen = false)} aria-labelledby="settings-title">
  <header>
    <h2 id="settings-title">Settings</h2>
    <button class="btn ghost icon" aria-label="Close" title="Close" onclick={() => (store.settingsOpen = false)}>
      <Icon name="x" />
    </button>
  </header>

  <h3 class="barred">Fonts</h3>
  <ul>
    {#each FONT_CHOICES as [key, kind, label] (key)}
      <li>
        <label class="name" for="font-{kind}">{label}</label>
        <select id="font-{kind}" value={store.lesson[key]} onchange={e => choose(key, e.currentTarget)}>
          {#each FONTS.filter(f => f.kind === kind) as f (f.id)}<option value={f.id}>{f.name} · {f.style}{f.system
            ? (store.installed[f.id] ? ' · installed by you' : ' · not installed') : ''}</option>{/each}
        </select>
      </li>
    {/each}
    {#if fontError}<li><p class="error" role="alert">{fontError}</p></li>{/if}
    <li>
      <span class="sample" lang="zh-HK">{#each SAMPLE as [c, j]}<ruby>{c}<rt>{j}</rt></ruby>{/each}</span>
      <p>On screen and in the PDF. A character the Chinese font lacks is printed in another of the bundled fonts and has an orange dashed box.
        {FONTS.filter(f => f.system).map(f => f.name).join(' and ')} are commercial fonts the app may not include; they work once
        you install them on this computer.</p>
    </li>
  </ul>
  <h3 class="barred">Readings</h3>
  <ul>
    <li>
      <span class="name">Characters</span>
      <Segmented label="Characters" value={store.lesson.script} options={SCRIPTS} onchange={v => store.set('script', v)} />
      <p>Auto reads each paragraph as simplified or traditional by the characters only one of them uses; the text is printed as typed</p>
    </li>
    <li>
      <span class="name">Lazy sounds</span>
      <Segmented label="Lazy sounds" value={store.lesson.lazy} options={LAZY} onchange={v => store.set('lazy', v)} />
      <p>懶音: n- as l-, no ng-, gw- and kw- as g- and k- before o, ng as m (你 lei5, 我 o5); all mergers also -ng as -n and -k as -t (講 gon2)</p>
    </li>
  </ul>
  <h3 class="barred">App icon</h3>
  <ul>
    <li>
      <div class="icons" role="radiogroup" aria-label="App icon">
        {#each APP_ICONS as [mark, name] (mark)}
          <label class:on={store.appIcon === mark} title={name}>
            <input type="radio" class="visually-hidden" name="app-icon" checked={store.appIcon === mark}
              onchange={() => store.setAppIcon(mark)} />
            <picture>
              <source srcset={markUrl(mark, true)} media="(prefers-color-scheme: dark)" />
              <img src={markUrl(mark, false)} alt={name} width="52" height="52" />
            </picture>
          </label>
        {/each}
      </div>
      <p>The icon in the Dock or the taskbar while JyutPen runs. Finder, Launchpad and the Start menu keep 粵.</p>
    </li>
  </ul>
  <h3 class="barred">Preview</h3>
  <ul>
    <li>
      <Switch label="Fancy Jyutping" checked={store.fancyPreview} onchange={on => store.setFancyPreview(on)} />
      <p>The same tone strokes as the PDF, above the characters on screen</p>
    </li>
  </ul>
  <h3 class="barred">PDF</h3>
  <ul>
    <li>
      <span class="name">The students speak</span>
      <Segmented label="The students speak" value={store.lesson.audience} options={AUDIENCES}
        onchange={v => store.set('audience', v)} />
      <p>Heads the blank column: English, 普通話, or 筆記 for notes</p>
    </li>
    {#each SWITCHES as [key, label, hint] (key)}
      <li>
        <Switch {label} checked={store.lesson[key]} onchange={on => store.set(key, on)} />
        <p>{hint}</p>
      </li>
    {/each}
  </ul>

  {#if updater.enabled}
    <h3 class="barred">Updates</h3>
    <ul>
      <li>
        <Switch label="Check for updates automatically" checked={updater.auto} onchange={on => updater.setAuto(on)} />
        <button class="btn" onclick={() => { store.settingsOpen = false; updater.check(true) }}>Check now</button>
        <p>JyutPen {version}. The check asks GitHub for the newest version and sends nothing about you or your lessons; nothing is downloaded until you click.</p>
      </li>
    </ul>
  {/if}
  <footer>The fonts, the readings and the PDF settings are kept in the lesson and carried over to a new one.
    <p>JyutPen {version} is free software (MIT licence). Its readings are data under CC BY-SA 4.0, built from the LSHK Jyutping table,
      rime-cantonese, CC-Canto, CC-CEDICT, ToJyutping, OpenCC and 粵音資料集叢.</p>
    <button class="btn" onclick={openLicences}>Licences</button>
    {#if licenceError}<p class="error" role="alert">{licenceError}</p>{/if}
  </footer>
  <Toast dialog="settings" />
</dialog>

<style>
  dialog {
    width: min(480px, calc(100vw - 32px));
    max-height: calc(100vh - 48px);
    overflow-y: auto;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 18px;
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow);
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.35);
    backdrop-filter: blur(2px);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 14px 8px 20px;
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--surface);
  }
  h2 {
    margin: 0;
    font-size: 15px;
  }
  h3 {
    margin: 14px 20px 0;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0 20px;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 12px;
    padding: 10px 0;
    border-bottom: 1px solid var(--border);
  }
  li:last-child {
    border-bottom: 0;
  }
  .name {
    color: var(--text-2);
  }
  select {
    flex: 1;
    min-width: 0;
    padding: 4px 8px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--text);
    font: inherit;
  }
  select:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 1px;
  }
  .sample {
    font-family: var(--font-han);
    font-size: 26px;
    line-height: 1.9;
  }
  .sample ruby {
    padding: 0 0.12em;
  }
  .sample rt {
    font-family: var(--font-jyutping);
    font-size: 0.42em;
    color: var(--text-2);
  }
  p.error {
    color: var(--missing);
  }
  p {
    flex-basis: 100%;
    margin: 0;
    font-size: 12.5px;
    color: var(--text-3);
  }
  .icons {
    display: flex;
    gap: 10px;
  }
  .icons label {
    padding: 3px;
    border: 2px solid transparent;
    border-radius: 16px;
    cursor: pointer;
    line-height: 0;
  }
  .icons label:hover {
    border-color: var(--border-strong);
  }
  .icons label.on {
    border-color: var(--brand);
  }
  .icons label:has(input:focus-visible) {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
  footer {
    padding: 12px 20px 16px;
    border-top: 1px solid var(--border);
    font-size: 12.5px;
    color: var(--text-2);
  }
  footer p {
    margin: 8px 0;
  }
</style>
