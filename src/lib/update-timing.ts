// When to check for an update and when to offer one (src/lib/update.svelte.ts);
// tested by update-timing.test.ts (node --test).
export const HOUR = 3600_000
export type Last = { time: number; ok: boolean }

/** whether to ask the server now: 6 hours after a good check, 30 minutes after a failed one */
export function due(now: number, last: Last | undefined) {
  return !last || now - last.time > (last.ok ? 6 * HOUR : HOUR / 2)
}

/** whether the header shows the pill for version v */
export function offered(v: string | undefined, skip: string | undefined, later: number, now: number) {
  return !!v && v !== skip && now >= later
}
