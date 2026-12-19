const latin = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** Each tick advances exactly one stop on this character's reel. */
export function steps(from: string, to: string, reel = latin): string[] {
  if (from === to) return []
  const start = reel.indexOf(from)
  const distance = (reel.indexOf(to) - start + reel.length) % reel.length
  return Array.from({ length: distance }, (_, i) => reel[(start + i + 1) % reel.length])
}
