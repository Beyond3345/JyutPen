// Updates, as Spectrum does them: a quiet check at start and every few hours, a
// pill in the header when a newer version exists, and nothing downloaded or
// restarted without a click. tauri-plugin-updater fetches latest.json from the
// newest GitHub release and refuses a download whose signature does not match
// the public key in tauri.conf.json.
import { check, type Update } from '@tauri-apps/plugin-updater'
import { relaunch } from '@tauri-apps/plugin-process'
import { TAURI, commands, type KV } from './platform'
import { HOUR, due, offered, type Last } from './update-timing'

export type Stage = 'idle' | 'checking' | 'latest' | 'available' | 'downloading' | 'ready' | 'failed' | 'blocked'

class Updater {
  stage = $state<Stage>('idle')
  open = $state(false)
  update = $state.raw<Update | null>(null)
  error = $state('')
  done = $state(0)
  total = $state(0)
  auto = $state(true)
  skip = $state<string | undefined>(undefined)
  later = $state(0)
  now = $state(Date.now())
  /** false while testing, in a browser or in a development build */
  enabled = $state(false)
  #kv: KV | null = null
  #last: Last | undefined

  get pill() {
    return offered(this.update?.version, this.skip, this.later, this.now) || this.stage === 'downloading'
  }

  async init(kv: KV, testing: boolean) {
    // no checks while testing, in a plain browser or in a development build
    if (!TAURI || testing || import.meta.env.DEV) return
    this.#kv = kv
    this.enabled = true
    this.auto = (await kv.get<boolean>('updateCheck')) ?? true
    this.#last = await kv.get<Last>('updateLast')
    this.skip = await kv.get<string>('updateSkip')
    this.later = (await kv.get<number>('updateLater')) ?? 0
    // after Python has loaded, then every 30 minutes (each time only if due)
    setTimeout(() => this.check(false), 10_000)
    setInterval(() => { this.now = Date.now(); this.check(false) }, HOUR / 2)
  }

  setAuto(on: boolean) {
    this.auto = on
    this.#kv?.set('updateCheck', on)
  }

  async check(manual: boolean) {
    if (!this.#kv) return
    if (['checking', 'downloading', 'ready'].includes(this.stage)) {
      if (manual) this.open = true      // put off with Later: Check now brings it back
      return
    }
    if (!manual && (!this.auto || !due(Date.now(), this.#last))) return
    if (manual) {
      this.open = true
      this.stage = 'checking'
    }
    try {
      const found = await check({ timeout: 30_000 })
      this.#remember(true)
      this.update = found
      this.now = Date.now()
      if (found) {
        this.stage = 'available'
        if (manual) {                    // asked for: show it even if skipped or put off
          this.#setLater(0)
          this.skip = undefined
        }
      } else this.stage = manual ? 'latest' : 'idle'
    } catch (e) {
      this.#remember(false)            // a failure is never taken for "no update"
      if (manual) this.#fail(`Could not reach the update server. ${e}`)
      else if (this.stage === 'checking') this.stage = 'idle'
    }
  }

  async show() {
    this.open = true
    if (this.stage === 'available') {
      const why = await commands.updateBlocked().catch(() => null)
      if (why) this.#fail(why, 'blocked')
    }
  }

  async download() {
    const u = this.update
    if (!u || this.stage !== 'available') return
    this.stage = 'downloading'
    this.done = this.total = 0
    try {
      await u.download(ev => {
        if (ev.event === 'Started') this.total = ev.data.contentLength ?? 0
        else if (ev.event === 'Progress') this.done += ev.data.chunkLength
      })
      this.stage = 'ready'
      this.open = true
    } catch (e) {
      this.#fail(String(e).includes('signature') ? 'The download could not be verified, so it was not installed.' : `The download failed. ${e}`)
    }
  }

  /** flush: writes the lesson and the history first; nothing is installed if that fails */
  async restart(flush: () => Promise<void>) {
    const u = this.update
    if (!u || this.stage !== 'ready') return
    try {
      await flush()
    } catch (e) {
      return this.#fail(`The lesson could not be saved, so nothing was updated. ${e}`)
    }
    try {
      await u.install()       // on Windows the installer closes the app here
      await relaunch()
    } catch (e) {
      this.#fail(`The update could not be installed. ${e}`)
    }
  }

  laterClick() {
    this.#setLater(Date.now() + 24 * HOUR)
    this.open = false
  }

  skipClick() {
    this.skip = this.update?.version
    this.#kv?.set('updateSkip', this.skip)
    this.open = false
  }

  /** after Failed: back to the version found, or a new check */
  retry() {
    if (this.update) this.stage = 'available'
    else this.check(true)
  }

  #remember(ok: boolean) {
    this.#last = { time: Date.now(), ok }
    this.#kv?.set('updateLast', this.#last)
  }

  #setLater(t: number) {
    this.later = t
    this.#kv?.set('updateLater', t)
  }

  #fail(text: string, stage: Stage = 'failed') {
    this.error = text
    this.stage = stage
    this.open = true
  }
}

export const updater = new Updater()
