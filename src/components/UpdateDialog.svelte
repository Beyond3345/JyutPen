<script lang="ts">
  import { store } from '../lib/lesson.svelte'
  import { updater as u } from '../lib/update.svelte'
  import { appVersion, commands } from '../lib/platform'
  import Icon from './Icon.svelte'
  import Toast from './Toast.svelte'

  let dlg: HTMLDialogElement | undefined = $state()
  let current = $state('')
  appVersion().then(v => (current = v))

  const mb = (n: number) => (n / 1048576).toFixed(0)
  const percent = $derived(u.total ? Math.min(100, Math.round((u.done / u.total) * 100)) : 0)
  // the release notes as plain lines (they come from CHANGELOG.md)
  const notes = $derived((u.update?.body ?? '').replace(/^#+\s*/gm, '').trim())

  $effect(() => {
    if (!dlg) return
    if (u.open && !dlg.open) {
      dlg.showModal()
      dlg.focus()     // not the first button, which would show its focus ring
    }
    else if (!u.open && dlg.open) dlg.close()
  })
</script>

<dialog bind:this={dlg} tabindex="-1" onclose={() => (u.open = false)} aria-labelledby="update-title">
  <header>
    <h2 id="update-title" class="barred">
      {#if u.stage === 'available' || u.stage === 'downloading' || u.stage === 'ready'}JyutPen {u.update?.version}{:else}Updates{/if}
    </h2>
    <button class="btn ghost icon" aria-label="Close" title="Close" onclick={() => (u.open = false)}>
      <Icon name="x" />
    </button>
  </header>

  <div class="body" aria-live="polite">
    {#if u.stage === 'checking'}
      <p class="status"><Icon name="loader-circle" /> Checking for updates…</p>
    {:else if u.stage === 'latest' || u.stage === 'idle'}
      <p>JyutPen {current} is the newest version.</p>
    {:else if u.stage === 'available'}
      <p>A new version is ready to download{u.update?.date ? `, released ${u.update.date.slice(0, 10)}` : ''}. You have {current}.</p>
      {#if notes}<pre class="notes">{notes}</pre>{/if}
      <button class="link" onclick={() => commands.openReleasePage()}>Release page</button>
    {:else if u.stage === 'downloading'}
      <p>Downloading{u.total ? ` ${mb(u.done)} of ${mb(u.total)} MB` : '…'}</p>
      <progress max="100" value={percent}></progress>
      <p class="hint">You can close this and keep working.</p>
    {:else if u.stage === 'ready'}
      <p>The update is ready. JyutPen will close and open again; your lesson is kept as it is, unsaved changes included.</p>
    {:else}
      <p class="error" role="alert">{u.error}</p>
    {/if}
  </div>

  <footer>
    {#if u.stage === 'available'}
      <span class="grow"></span>
      <button class="btn ghost" onclick={() => u.skipClick()}>Skip {u.update?.version}</button>
      <button class="btn" onclick={() => u.laterClick()}>Later</button>
      <button class="btn primary" disabled={store.exporting} onclick={() => u.download()}>Download & Update</button>
    {:else if u.stage === 'ready'}
      <span class="grow"></span>
      <button class="btn" onclick={() => u.laterClick()}>Later</button>
      <button class="btn primary" disabled={store.exporting} onclick={() => u.restart(() => store.flush())}>Restart to Update</button>
    {:else if u.stage === 'failed' || u.stage === 'blocked'}
      <button class="btn ghost" onclick={() => commands.openReleasePage()}>Release page</button>
      <span class="grow"></span>
      {#if u.stage === 'failed'}<button class="btn" onclick={() => u.retry()}>Try again</button>{/if}
    {:else}
      <span class="grow"></span>
      <button class="btn" onclick={() => (u.open = false)}>Close</button>
    {/if}
  </footer>
  <Toast dialog="update" />
</dialog>

<style>
  dialog {
    width: min(480px, calc(100vw - 32px));
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 18px;
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow);
  }
  dialog:focus-visible {
    outline: none;
  }
  .link {
    margin-top: 8px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text-2);
    font: inherit;
    font-size: 12.5px;
    text-decoration: underline;
    cursor: pointer;
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.35);
    backdrop-filter: blur(2px);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 14px 4px 20px;
  }
  h2 {
    margin: 0;
    font-size: 15px;
    color: var(--text);
  }
  .body {
    padding: 4px 20px 8px;
  }
  .body p {
    margin: 8px 0;
  }
  .status {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .hint {
    font-size: 12.5px;
    color: var(--text-3);
  }
  .error {
    color: var(--missing);
  }
  .notes {
    max-height: 200px;
    overflow-y: auto;
    margin: 8px 0 0;
    padding: 10px 12px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    font: 12.5px/1.5 var(--font-ui);
    white-space: pre-wrap;
  }
  progress {
    width: 100%;
    height: 6px;
    accent-color: var(--brand);
  }
  footer {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 12px 16px 16px;
  }
  .grow {
    flex: 1;
  }
</style>
