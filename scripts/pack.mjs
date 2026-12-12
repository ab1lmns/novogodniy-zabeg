// Собирает архивы для шоуменов. Каждому шоумену — свой адрес и ключ, тогда они не мешают друг другу:
//   release-files/tunnel.json   → release/novogodniy-zabeg.zip   (zabeg.abilstudio.fyi)
//   release-files/tunnel-2.json → release/novogodniy-zabeg-2.zip (zabeg2.abilstudio.fyi), и так далее
// Внутри всё, что нужно на Windows: сайт (dist), сервер (server.cjs), Node.js (node/node.exe)
// и cloudflared (bin/cloudflared.exe). Ничего устанавливать и скачивать не надо.
import { build } from 'esbuild'
import fs from 'node:fs'
import crypto from 'node:crypto'
import { execFileSync, execSync } from 'node:child_process'

const NODE = 'v24.24.0'
const CLOUDFLARED = '2026.12.0'
const CLOUDFLARED_SHA = 'd0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba'

const CACHE = 'node_modules/.cache/zabeg'

const tunnels = fs
  .readdirSync('release-files')
  .filter((f) => /^tunnel(-\d+)?\.json$/.test(f))
  .sort()
if (!tunnels.length) throw new Error('Нет release-files/tunnel.json — без него не будет вашего домена')

// Скачивает файл один раз и всегда сверяет контрольную сумму
async function download(url, name, sha256) {
  const file = `${CACHE}/${name}`
  if (!fs.existsSync(file)) {
    console.log('Скачиваю', url)
    const res = await fetch(url)
    if (!res.ok) throw new Error(`${url}: ${res.status}`)
    fs.mkdirSync(CACHE, { recursive: true })
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()))
  }
  const got = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
  if (got !== sha256) {
    fs.unlinkSync(file)
    throw new Error(`${name}: контрольная сумма не совпала`)
  }
  return file
}

const nodeName = `node-${NODE}-win-x64`
const sums = await (await fetch(`https://nodejs.org/dist/${NODE}/SHASUMS256.txt`)).text()
const nodeSha = sums.split('\n').find((l) => l.endsWith(`  ${nodeName}.zip`))?.split(' ')[0]
const nodeZip = await download(`https://nodejs.org/dist/${NODE}/${nodeName}.zip`, `${nodeName}.zip`, nodeSha)
const cfExe = await download(
  `https://github.com/cloudflare/cloudflared/releases/download/${CLOUDFLARED}/cloudflared-windows-amd64.exe`,
  `cloudflared-${CLOUDFLARED}.exe`,
  CLOUDFLARED_SHA,
)

fs.rmSync('release', { recursive: true, force: true })
const server = `${CACHE}/server.cjs`
await build({
  entryPoints: ['server/index.js'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  outfile: server,
  external: ['bufferutil', 'utf-8-validate'],
  logLevel: 'error',
})

for (const t of tunnels) {
  const suffix = t.match(/-\d+/)?.[0] || ''
  const name = `novogodniy-zabeg${suffix}`
  const OUT = `release/${name}`
  const { url } = JSON.parse(fs.readFileSync(`release-files/${t}`, 'utf8'))
  fs.mkdirSync(`${OUT}/node`, { recursive: true })
  fs.mkdirSync(`${OUT}/bin`, { recursive: true })
  fs.cpSync(server, `${OUT}/server.cjs`)
  fs.cpSync('dist', `${OUT}/dist`, { recursive: true })
  for (const f of ['START-WINDOWS.bat', 'START-MAC.command']) fs.cpSync(`release-files/${f}`, `${OUT}/${f}`)
  fs.cpSync(`release-files/${t}`, `${OUT}/tunnel.json`)
  // в инструкции — адрес именно этого архива
  const txt = fs.readFileSync('release-files/INSTRUKCIYA.txt', 'utf8').replaceAll('https://zabeg.abilstudio.fyi', url)
  fs.writeFileSync(`${OUT}/INSTRUKCIYA.txt`, txt)
  execFileSync('unzip', ['-qjo', nodeZip, `${nodeName}/node.exe`, `${nodeName}/LICENSE`, '-d', `${OUT}/node`])
  fs.cpSync(cfExe, `${OUT}/bin/cloudflared.exe`)
  execSync(`zip -qr ${name}.zip ${name}`, { cwd: 'release' })
  console.log(`Готово: release/${name}.zip → ${url} (${Math.round(fs.statSync(`release/${name}.zip`).size / 1e6)} МБ)`)
}
