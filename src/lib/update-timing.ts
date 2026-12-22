// When to check for an update, when to offer one and what a failed check says (src/lib/update.svelte.ts);
// tested by update-timing.test.ts (node --test).
export const HOUR = 3600_000
export type Last = { time: number; ok: boolean }

/** whether to ask the server now: 6 hours after a good check, 30 minutes after a failed one */
export function due(now: number, last: Last | undefined) {
  return !last || now - last.time > (last.ok ? 6 * HOUR : HOUR / 2)
}

/** what a failed check tells: a release may lack this system (one made for macOS only) */
export function checkError(e: unknown) {
  return String(e).includes('`platforms` object')
    ? 'A newer version is out, but there is no update for this computer yet. The release page shows what there is.'
    : `Could not reach the update server. ${e}`
}

/** whether the header shows the pill for version v */
export function offered(v: string | undefined, skip: string | undefined, later: number, now: number) {
  return !!v && v !== skip && now >= later
}
