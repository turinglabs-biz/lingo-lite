const latin = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** Each tick advances exactly one stop on this character's reel. */
export function steps(from: string, to: string, reel = latin): string[] {
  if (from === to) return []
  const start = reel.indexOf(from)
  const distance = (reel.indexOf(to) - start + reel.length) % reel.length
  return Array.from({ length: distance }, (_, i) => reel[(start + i + 1) % reel.length])
}

// Carry frame lateness into the next flip. After a stall, leave at least
// half a turn visible instead of skipping ahead through the reel.
export function reelClock(start: number, stepMs: number) {
  let deadline = start + stepMs
  return (now: number) => {
    if (now < deadline) return
    const late = Math.min(now - deadline, stepMs / 2)
    deadline = now + stepMs - late
    return late
  }
}
