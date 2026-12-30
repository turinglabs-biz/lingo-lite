// R01A: real production builds of the app as it was merged to main, one per stored schema, for the old-writer fence
// proof (scripts/fence-browser.mjs). Each is exported from git, installed from its own lockfile and built with its own
// build script, so what runs in the proof is the shipped code and its shipped Dexie, not a stand-in.
//
//   node scripts/legacy-shells.mjs           build whatever is missing
//   node scripts/legacy-shells.mjs --force   rebuild everything
//
// Output: .cache/legacy-shells/<name>/dist (gitignored). Only npm's registry is contacted.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'

const run = promisify(execFile)
const root = resolve(import.meta.dirname, '..')
export const shellsDir = join(root, '.cache/legacy-shells')

/** `db` and `schema` are checked against the built bundle's own source, below. */
export const shells = [
  { name: 'pre-rename', commit: 'b63a883', schema: 3, db: 'korean-made-easy' },
  { name: 'schema-3', commit: '24d9f79', schema: 3, db: 'lingo-lite' },
  { name: 'schema-4', commit: '9be7bc3', schema: 4, db: 'lingo-lite' },
  { name: 'schema-5', commit: '9e7bb14', schema: 5, db: 'lingo-lite' },
  { name: 'schema-7', commit: '2d27f0d', schema: 7, db: 'lingo-lite' },
  // v1.0.0, the recorded deployment.
  { name: 'v1.0.0', commit: '0361806', schema: 8, db: 'lingo-lite' },
  // The same commit's private build: the only shell that opens a second pack's database.
  { name: 'v1.0.0-lab', commit: '0361806', schema: 8, db: 'lingo-lite', script: 'build:packs', out: 'dist-packs' },
]

export const distOf = (shell) => join(shellsDir, shell.name, shell.out ?? 'dist')

function hashTree(dir) {
  const hash = createHash('sha256')
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = join(d, e.name)
      if (e.isDirectory()) walk(path)
      else hash.update(path.slice(dir.length)).update(readFileSync(path))
    }
  }
  walk(dir)
  return hash.digest('hex')
}

async function build(shell, force) {
  const dir = join(shellsDir, shell.name)
  const record = join(dir, 'shell.json')
  if (!force && existsSync(record)) return JSON.parse(readFileSync(record, 'utf8'))
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const options = { cwd: dir, maxBuffer: 1 << 28, env: { ...process.env, ONNXRUNTIME_NODE_INSTALL: 'skip' } }
  const tar = join(shellsDir, `${shell.name}.tar`)
  await run('git', ['-C', root, 'archive', '-o', tar, shell.commit])
  await run('tar', ['-xf', tar, '-C', dir])
  rmSync(tar)
  await run('npm', ['ci', '--no-audit', '--no-fund', '--prefer-offline'], options)
  await run('npm', ['run', shell.script ?? 'build'], options)
  const source = readFileSync(join(dir, 'src/db.ts'), 'utf8')
  const schema = Math.max(...[...source.matchAll(/version\((\d+)\)/g)].map((m) => Number(m[1])))
  if (schema !== shell.schema || !source.includes(`'${shell.db}'`)) throw new Error(`${shell.name}: unexpected schema ${schema} or database name`)
  const dexie = JSON.parse(readFileSync(join(dir, 'node_modules/dexie/package.json'), 'utf8')).version
  const commit = (await run('git', ['-C', root, 'rev-parse', shell.commit])).stdout.trim()
  const out = { name: shell.name, commit, schema, db: shell.db, dexie, sha256: hashTree(distOf(shell)) }
  writeFileSync(record, JSON.stringify(out, null, 2))
  return out
}

export async function buildShells(force = false) {
  mkdirSync(shellsDir, { recursive: true })
  const queue = [...shells]
  const done = []
  // Three at a time: each is a full install and build.
  await Promise.all(
    [1, 2, 3].map(async () => {
      for (let s = queue.shift(); s; s = queue.shift()) done.push(await build(s, force))
    }),
  )
  return done.sort((a, b) => a.name.localeCompare(b.name))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.table(await buildShells(process.argv.includes('--force')))
