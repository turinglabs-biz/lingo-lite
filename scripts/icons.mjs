// The app's icons: one flap of the landing page's board (src/welcome/welcome.css), showing an L and cut by the seam.
// Run npm run icons after changing a drawing, and commit what it writes to public/ (the Docker build has no browser).
// Two drawings: a small one on a 16px grid, so a favicon's edges land on whole pixels, and a large one with a finer
// seam. The seam crosses the L's stem and never its foot; in the small drawing it is pale there, so the stem stays whole.
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const css = readFileSync('src/welcome/welcome.css', 'utf8')
const token = name => css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`))[1]
const [wall, upper, lower, ice, haze] = ['wall', 'flap-top', 'flap-bottom', 'ice', 'haze'].map(token)

/** A flap of `size` with its corners rounded by `radius`, its seam from `seam` for `gap`, and `letter`, an SVG path.
    `crossing` is the part of the seam over the stem, where it is drawn paler. */
const flap = ({ size, radius, seam, gap, letter, crossing }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
  <clipPath id="tile"><rect width="${size}" height="${size}" rx="${radius}"/></clipPath>
  <g clip-path="url(#tile)">
    <path fill="${upper}" d="M0 0h${size}v${seam}H0z"/>
    <path fill="${lower}" d="M0 ${seam}h${size}v${size - seam}H0z"/>
    <path fill="${ice}" d="${letter}"/>
    <path fill="${wall}" d="M0 ${seam}h${size}v${gap}H0z"/>${crossing ? `\n    <path fill="${haze}" d="${crossing}"/>` : ''}
  </g>
</svg>
`
const small = flap({ size: 16, radius: 2, seam: 7, gap: 1, letter: 'M4 2h3v8h5v3H4z', crossing: 'M4 7h3v1H4z' })
const large = radius => flap({ size: 512, radius, seam: 250, gap: 12, letter: 'M162 112h72v222h128v66H162z' })

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
const page = await browser.newPage()
async function png(svg, size) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`)
  return page.screenshot({ omitBackground: true })
}

/** An .ico holding PNGs: a 6-byte header, a 16-byte entry each, then the images. */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(images.length, 4)
  let offset = head.length
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i
    head.writeUInt8(size, at)
    head.writeUInt8(size, at + 1)
    head.writeUInt16LE(1, at + 4)
    head.writeUInt16LE(32, at + 6)
    head.writeUInt32LE(data.length, at + 8)
    head.writeUInt32LE(offset, at + 12)
    offset += data.length
  })
  return Buffer.concat([head, ...images.map(image => image.data)])
}

const favicons = []
for (const size of [16, 32, 48]) favicons.push({ size, data: await png(small, size) })
writeFileSync('public/flap.svg', small)
writeFileSync('public/favicon.ico', ico(favicons))
writeFileSync('public/flap-192.png', await png(large(64), 192))
writeFileSync('public/flap-512.png', await png(large(64), 512))
// Full bleed: iOS and Android cut these to their own shape.
writeFileSync('public/flap-maskable-512.png', await png(large(0), 512))
writeFileSync('public/apple-touch-icon.png', await png(large(0), 180))
await browser.close()
