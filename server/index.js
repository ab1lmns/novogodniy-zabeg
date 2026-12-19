// Сервер «Новогоднего забега»: раздаёт сайт и передаёт данные между телефонами и большим экраном.
// Запуск:  node server/index.js            — только локально (http://localhost:3000)
//          node server/index.js --tunnel   — плюс публичная HTTPS-ссылка через Cloudflare
import http from 'node:http'
import https from 'node:https'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn, spawnSync, exec } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { Server } from 'socket.io'
import { CONFIG, isTrackLength } from '../src/lib/config.js'

const BASE_DIR = typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT) || 3000
const MAX_PLAYERS = Number(process.env.MAX_PLAYERS) || 150
const USE_TUNNEL = process.argv.includes('--tunnel')
// Постоянный туннель Cloudflare: tunnel.json рядом с сервером ({ url, token }).
// Без него — временная ссылка trycloudflare.com (только для тестов).
const NAMED = (() => {
  for (const f of [path.join(BASE_DIR, 'tunnel.json'), path.join(BASE_DIR, '..', 'release-files', 'tunnel.json')]) {
    try {
      const c = JSON.parse(fs.readFileSync(f, 'utf8'))
      if (c.url && c.token) return { url: c.url.replace(/\/$/, ''), token: c.token }
    } catch {}
  }
  return null
})()
const DIST = [path.join(BASE_DIR, 'dist'), path.join(BASE_DIR, '..', 'dist')].find((d) =>
  fs.existsSync(path.join(d, 'index.html')),
)

// ---------- Раздача сайта ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.mp4': 'video/mp4',
}

// Метка этого запуска: по ней видно, что адрес ведёт именно на этот ноутбук, а не на второй с той же игрой
const INSTANCE = crypto.randomUUID()

const server = http.createServer((req, res) => {
  let pathname
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  } catch {
    res.writeHead(400)
    return res.end()
  }
  if (pathname === '/healthz') {
    res.writeHead(200, { 'Cache-Control': 'no-store', 'X-Zabeg': INSTANCE })
    return res.end('ok')
  }
  if (!DIST && process.env.RENDER) {
    // на Render только сервер игры, сам сайт открывается с Vercel
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
    return res.end('Сервер «Новогоднего забега» работает')
  }
  if (!DIST) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
    return res.end('Нет папки dist. Выполните npm run build')
  }
  let file = path.normalize(path.join(DIST, pathname))
  if (!file.startsWith(DIST + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(DIST, 'index.html') // SPA: /host/ABCD, /join/ABCD → index.html
  }
  const ext = path.extname(file)
  const size = fs.statSync(file).size
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
    'Accept-Ranges': 'bytes',
  }
  // видео браузеры (Safari обязательно) просят кусками
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '')
  const start = m ? Number(m[1]) : 0
  const end = m && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1
  if (m && start > end) {
    res.writeHead(416, { 'Content-Range': `bytes */${size}` })
    return res.end()
  }
  if (m) headers['Content-Range'] = `bytes ${start}-${end}/${size}`
  headers['Content-Length'] = end - start + 1
  res.writeHead(m ? 206 : 200, headers)
  if (req.method === 'HEAD') return res.end()
  const stream = fs.createReadStream(file, { start, end })
  stream.on('error', () => res.destroy())
  res.on('close', () => stream.destroy())
  stream.pipe(res)
})

// ---------- Игры ----------
const io = new Server(server, { cors: { origin: '*' }, maxHttpBufferSize: 1e5 })
const games = new Map() // code -> game

function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code
  do {
    code = Array.from({ length: 4 }, () => chars[crypto.randomInt(chars.length)]).join('')
  } while (games.has(code))
  return code
}

let publicUrl = null // текущая ссылка туннеля (меняется, если туннель пересоздан)

const publicGame = (g) => ({
  publicUrl,
  code: g.code,
  status: g.status,
  maxPlayers: g.maxPlayers,
  trackLength: g.trackLength,
  results: g.results,
  players: [...g.players.values()],
})
const phonesRoom = (code) => `phones:${code}`
const touch = (g) => (g.lastActivity = Date.now())

function sendPlayersToHost(g) {
  if (g.hostId) io.to(g.hostId).emit('players', [...g.players.values()])
}

io.on('connection', (socket) => {
  // ----- Большой экран -----
  socket.on('host:create', (_, cb) => {
    const g = {
      code: makeCode(),
      status: 'lobby',
      maxPlayers: MAX_PLAYERS,
      trackLength: CONFIG.trackLength,
      players: new Map(),
      results: null,
      hostId: socket.id,
      vols: {},
      sockets: new Map(), // playerId -> socket.id (куда слать «окно» гонки)
      lastActivity: Date.now(),
    }
    games.set(g.code, g)
    socket.data.hostOf = g.code
    cb?.({ game: publicGame(g) })
  })

  socket.on('host:resume', ({ code, racing } = {}, cb) => {
    const g = games.get(String(code || '').toUpperCase())
    if (!g) return cb?.({ error: 'GAME_NOT_FOUND' })
    g.hostId = socket.id
    socket.data.hostOf = g.code
    touch(g)
    // экран перезагрузили посреди гонки — позиции потеряны, возвращаемся в лобби
    if (g.status === 'racing' && !racing) {
      g.status = 'lobby'
      io.to(phonesRoom(g.code)).emit('lobby')
    }
    cb?.({ game: publicGame(g) })
  })

  const hostGame = () => {
    const g = games.get(socket.data.hostOf)
    return g && g.hostId === socket.id ? g : null
  }

  socket.on('host:start', ({ ms, trackLength } = {}, cb) => {
    const g = hostGame()
    if (!g) return cb?.({ error: 'NOT_HOST' })
    if (g.status !== 'lobby') return cb?.({ error: 'GAME_STARTED' })
    const distance = trackLength === undefined ? g.trackLength : trackLength
    if (!isTrackLength(distance)) return cb?.({ error: 'BAD_TRACK_LENGTH' })
    g.trackLength = distance
    g.status = 'racing'
    g.results = null
    g.vols = {}
    touch(g)
    io.to(phonesRoom(g.code)).emit('countdown', { ms, trackLength: g.trackLength })
    cb?.({ ok: true, trackLength: g.trackLength })
  })

  socket.on('host:finish', ({ ranking } = {}) => {
    const g = hostGame()
    if (!g || !Array.isArray(ranking)) return
    g.status = 'finished'
    g.results = ranking.filter((id) => g.players.has(id))
    touch(g)
    io.to(phonesRoom(g.code)).emit('finish', { ranking: g.results })
  })

  socket.on('host:lobby', () => {
    const g = hostGame()
    if (!g) return
    g.status = 'lobby'
    g.results = null
    touch(g)
    io.to(phonesRoom(g.code)).emit('lobby')
  })

  // Экран присылает порядок мест ~4 раза в секунду: { o: [id по местам], p: [метры], v: [м/с] }.
  // Каждому телефону шлём только его «окно» из 10 соседей (кто впереди и кто сзади).
  socket.on('host:standings', ({ o, p, v } = {}) => {
    const g = hostGame()
    if (!g || g.status !== 'racing' || !Array.isArray(o) || !Array.isArray(p)) return
    const n = o.length
    const W = Math.min(10, n)
    for (let i = 0; i < n; i++) {
      const sid = g.sockets.get(o[i])
      const ps = sid && io.sockets.sockets.get(sid)
      if (!ps) continue
      // я + 8 впереди + 1 сзади (у лидеров — первые 10)
      const from = Math.max(0, Math.min(i - 8, n - W))
      const known = ps.data.known || (ps.data.known = new Set())
      const w = []
      let fresh = false
      for (let j = from; j < from + W; j++) {
        const id = o[j]
        const e = [id, Math.round((Number(p[j]) || 0) * 10) / 10, Math.round((Number(v?.[j]) || 0) * 10) / 10]
        if (!known.has(id)) {
          const pl = g.players.get(id)
          if (pl) {
            e.push(pl.name, pl.car)
            known.add(id)
            fresh = true
          }
        }
        w.push(e)
      }
      // имя и машина приходят один раз, поэтому такое сообщение терять нельзя; обычные позиции — можно
      ;(fresh ? ps : ps.volatile).emit('standings', { place: i + 1, total: n, from: from + 1, w })
    }
  })

  // ----- Телефон -----
  socket.on('player:join', ({ code, playerId, name, car } = {}, cb) => {
    const g = games.get(String(code || '').toUpperCase())
    if (!g) return cb?.({ error: 'GAME_NOT_FOUND' })

    let player = playerId && g.players.get(playerId)
    if (!player) {
      if (playerId && !name) return cb?.({ error: 'PLAYER_NOT_FOUND' })
      if (g.status !== 'lobby') return cb?.({ error: 'GAME_STARTED' })
      if (g.players.size >= g.maxPlayers) return cb?.({ error: 'GAME_FULL' })
      const cleanName = String(name || '').trim().slice(0, 16)
      if (!cleanName) return cb?.({ error: 'BAD_NAME' })
      player = { id: crypto.randomUUID(), name: cleanName, car: sanitizeCar(car) }
      g.players.set(player.id, player)
      sendPlayersToHost(g)
    }
    socket.data.playerOf = g.code
    socket.data.playerId = player.id
    socket.data.known = new Set()
    g.sockets.set(player.id, socket.id)
    socket.join(phonesRoom(g.code))
    touch(g)
    cb?.({ player, status: g.status, results: g.results, trackLength: g.trackLength })
  })

  // громкость 0..100 — складываем, экран получает пачкой 10 раз в секунду
  socket.on('v', (v) => {
    const g = games.get(socket.data.playerOf)
    if (!g || g.status !== 'racing' || !socket.data.playerId) return
    g.vols[socket.data.playerId] = Math.max(0, Math.min(100, Number(v) || 0))
  })
})

const MODELS = ['sport', 'supercar', 'suv', 'beetle', 'classic', 'mini', 'cyber', 'muscle', 'formula', 'truck', 'van', 'sleigh']
function sanitizeCar(car = {}) {
  const color = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#ff3b3b')
  return {
    model: MODELS.includes(car.model) ? car.model : 'sport',
    color: color(car.color),
    accent: color(car.accent),
    pattern: ['none', 'snowflakes', 'stripe', 'racing', 'flames', 'dots'].includes(car.pattern) ? car.pattern : 'none',
    topper: ['santa', 'antlers', 'tree', 'gift', 'snow', 'none'].includes(car.topper) ? car.topper : 'none',
    number: Math.max(0, Math.min(99, parseInt(car.number, 10) || 0)),
  }
}

setInterval(() => {
  for (const g of games.values()) {
    if (g.hostId && Object.keys(g.vols).length) {
      io.to(g.hostId).emit('vols', g.vols)
      g.vols = {}
    }
  }
}, 100)

// старые игры удаляем через 6 часов без активности
setInterval(() => {
  const cutoff = Date.now() - 6 * 3600 * 1000
  for (const [code, g] of games) if (g.lastActivity < cutoff) games.delete(code)
}, 10 * 60 * 1000)

// ---------- Предохранитель: никакая неожиданная ошибка не должна останавливать игру ----------
process.on('uncaughtException', (e) => console.error('  [ошибка, игра продолжает работать]', e?.code || '', e?.message || e))
process.on('unhandledRejection', (e) => console.error('  [ошибка, игра продолжает работать]', e?.message || e))

// ---------- Не даём ноутбуку заснуть, пока работает игра ----------
// Если ноутбук заснёт, связь с Cloudflare рвётся и ссылка для игроков умирает.
function keepAwake() {
  try {
    if (process.platform === 'darwin') {
      // -d экран не гаснет, -i/-s система не засыпает; -w — пока жив этот процесс
      const p = spawn('caffeinate', ['-dis', '-w', String(process.pid)], { stdio: 'ignore' })
      p.on('error', () => {})
      return true
    }
    if (process.platform === 'win32') {
      const ps =
        'Add-Type -Namespace W -Name P -MemberDefinition \'[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);\';' +
        ' while ($true) { [W.P]::SetThreadExecutionState([uint32]2147483651) | Out-Null; Start-Sleep 30;' +
        ` if (-not (Get-Process -Id ${process.pid} -ErrorAction SilentlyContinue)) { break } }`
      // 2147483651 = 0x80000003; шестнадцатеричную запись PowerShell читает как отрицательное число и падает
      const encoded = Buffer.from(ps, 'utf16le').toString('base64')
      const p = spawn('powershell', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], { stdio: 'ignore', windowsHide: true })
      p.on('error', () => {})
      process.on('exit', () => p.kill())
      return true
    }
  } catch {}
  return false
}

// ---------- Запуск ----------
// С туннелем слушаем только сам ноутбук (127.0.0.1): брандмауэр Windows не спрашивает разрешение
server.on('error', async (e) => {
  if (e.code !== 'EADDRINUSE') return console.error('  Сервер не запустился:', e.message)
  const ours = await fetch(`http://127.0.0.1:${PORT}/healthz`).then((r) => r.headers.has('x-zabeg')).catch(() => false)
  if (ours) {
    console.log('\n  Игра уже запущена в другом окне — открываю её. Это окно можно закрыть.\n')
    if (USE_TUNNEL) openBrowser(`http://localhost:${PORT}/`)
  } else {
    console.error(`\n  Порт ${PORT} занят другой программой. Закройте её (или перезагрузите ноутбук) и запустите игру снова.\n`)
  }
  setTimeout(() => process.exit(1), 1500)
})

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`
  exec(cmd, () => {})
}

server.listen(PORT, USE_TUNNEL ? '127.0.0.1' : undefined, async () => {
  console.log(`\n  Сервер игры запущен: http://localhost:${PORT}`)
  if (USE_TUNNEL && keepAwake()) console.log('  Спящий режим отключён, пока открыто это окно. НЕ закрывайте крышку ноутбука!')
  keepAliveOnRender()
  if (!USE_TUNNEL) return
  superviseTunnel()
})

// Бесплатный Render усыпляет сервер через 15 минут без запросов. Раз в 10 минут стучимся сами
// к себе через публичный адрес: для Render это посетитель. Запрос лёгкий, игр не создаёт.
// RENDER_EXTERNAL_URL Render задаёт сам; на ноутбуке его нет, и пинг не запускается.
function keepAliveOnRender() {
  const url = process.env.RENDER_EXTERNAL_URL
  if (!url) return
  console.log(`  Keep-alive: раз в 10 минут ${url}/healthz`)
  setInterval(() => {
    fetch(`${url}/healthz`, { signal: AbortSignal.timeout(10000) }).catch(() => {})
  }, 10 * 60 * 1000).unref()
}

// ---------- Cloudflare Tunnel: бесплатная HTTPS-ссылка на этот ноутбук ----------
async function getCloudflared() {
  const binDir = path.join(BASE_DIR, 'bin')
  const exe = path.join(binDir, process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared')
  if (fs.existsSync(exe)) return exe // лежит в архиве (Windows) или уже скачан
  const which = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['cloudflared'])
  if (which.status === 0) return 'cloudflared'
  fs.mkdirSync(binDir, { recursive: true })

  const arch = process.arch === 'arm64' ? 'arm64' : 'amd64'
  const candidates =
    process.platform === 'win32'
      ? ['cloudflared-windows-amd64.exe']
      : process.platform === 'darwin'
        ? [`cloudflared-darwin-${arch}.tgz`, 'cloudflared-darwin-amd64.tgz']
        : [`cloudflared-linux-${arch}`]

  console.log('  Первый запуск: скачиваю cloudflared (один раз, ~20 МБ)…')
  for (const file of candidates) {
    const res = await fetch(`https://github.com/cloudflare/cloudflared/releases/latest/download/${file}`)
    if (!res.ok) continue
    const buf = Buffer.from(await res.arrayBuffer())
    if (file.endsWith('.tgz')) {
      const tgz = path.join(binDir, file)
      fs.writeFileSync(tgz, buf)
      spawnSync('tar', ['-xzf', tgz, '-C', binDir])
      fs.unlinkSync(tgz)
    } else {
      fs.writeFileSync(exe, buf)
    }
    if (fs.existsSync(exe)) {
      fs.chmodSync(exe, 0o755)
      return exe
    }
  }
  throw new Error('не получилось скачать cloudflared')
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Проверка ссылки БЕЗ DNS: стучимся прямо на IP Cloudflare и называем имя ссылки (SNI).
// Если спрашивать DNS сразу после создания ссылки, DNS-серверы (роутер, 1.1.1.1) запоминают
// «такого адреса нет» на несколько минут — и потом эту ошибку получают ноутбук и телефоны.
const CF_EDGE_IPS = ['104.16.230.132', '104.16.231.132']

function checkVia(ip, hostname) {
  return new Promise((resolve) => {
    const req = https.get(
      {
        host: hostname,
        path: '/healthz',
        timeout: 8000,
        lookup: (_h, opts, cb) => (opts?.all ? cb(null, [{ address: ip, family: 4 }]) : cb(null, ip, 4)),
      },
      (res) => {
        res.resume()
        const id = res.headers['x-zabeg']
        resolve(res.statusCode === 200 && id ? (id === INSTANCE ? 'ok' : 'other') : false)
      },
    )
    req.on('socket', (sock) => sock.on('error', () => resolve(false))) // нет сети — просто «недоступно»
    req.on('timeout', () => req.destroy())
    req.on('error', () => resolve(false))
  })
}

async function isReachable(url) {
  const { hostname } = new URL(url)
  for (const ip of CF_EDGE_IPS) {
    const r = await checkVia(ip, hostname)
    if (r === 'other') warnSecondComputer()
    if (r) return true
  }
  return false
}

let warnedAt = 0
function warnSecondComputer() {
  if (Date.now() - warnedAt < 60000) return
  warnedAt = Date.now()
  console.error('\n  !!! ВНИМАНИЕ: эта же игра запущена ещё на одном компьютере.')
  console.error('  !!! Гости будут попадать то туда, то сюда. Закройте игру на втором компьютере.\n')
}

// Один запуск cloudflared: возвращает { url, proc } или бросает ошибку
async function openTunnel(exe) {
  const args = NAMED
    ? ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${PORT}`, 'run']
    : ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${PORT}`]
  // ключ передаём через окружение, чтобы его не было видно в списке процессов
  const proc = spawn(exe, args, { windowsHide: true, env: NAMED ? { ...process.env, TUNNEL_TOKEN: NAMED.token } : process.env })
  // вывод обязательно вычитываем: иначе буфер заполнится и cloudflared зависнет посреди игры
  let log = ''
  const keep = (d) => (log = (log + d).slice(-4000))
  proc.stdout.on('data', keep)
  proc.stderr.on('data', keep)
  const url = NAMED
    ? await new Promise((resolve, reject) => {
        const timer = setTimeout(() => resolve(NAMED.url), 4000)
        proc.on('exit', (c) => {
          clearTimeout(timer)
          reject(new Error(`cloudflared завершился (код ${c})\n${log}`))
        })
        proc.on('error', (e) => {
          clearTimeout(timer)
          reject(new Error(`cloudflared не запустился: ${e.message}`))
        })
      })
    : await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('cloudflared не ответил за 60 секунд')), 60000)
    const onData = (d) => {
      const m = String(d).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)
      if (m) {
        clearTimeout(timer)
        resolve(m[0])
      }
    }
    proc.stdout.on('data', onData)
    proc.stderr.on('data', onData)
    proc.on('exit', (c) => {
      clearTimeout(timer)
      reject(new Error(`cloudflared завершился (код ${c})`))
    })
  })
  await sleep(NAMED ? 0 : 2000)
  let ok = false
  for (let i = 0; i < 30 && !(ok = await isReachable(url)); i++) await sleep(1000)
  if (!ok) {
    proc.kill()
    throw new Error(`адрес не отвечает\n${log.split('\n').filter((l) => / (ERR|WRN) /.test(l)).slice(-3).join('\n')}\n `)
  }
  if (!NAMED) await sleep(8000) // временной ссылке даём разойтись по DNS, прежде чем показать QR
  return { url, proc }
}

// Держим ссылку живой: проверяем каждые 15 сек, при сбое создаём новую.
// Экран ведущего открыт через localhost, поэтому он не теряет связь и сам показывает новый QR.
async function superviseTunnel() {
  let exe
  try {
    exe = await getCloudflared()
  } catch (e) {
    console.error('\n  Не удалось скачать cloudflared:', e.message, '\n  Проверьте интернет и запустите снова.\n')
    return
  }
  let current = null
  process.on('exit', () => current?.proc.kill())
  process.on('SIGINT', () => process.exit(0))
  process.on('SIGTERM', () => process.exit(0))

  const hostUrl = `http://localhost:${PORT}/`
  let first = true
  for (;;) {
    console.log(
      first
        ? NAMED ? `  Подключаю адрес ${NAMED.url}…` : '  Создаю временную публичную ссылку…'
        : NAMED ? '\n  Связь с Cloudflare пропала — переподключаюсь (адрес не меняется)…' : '\n  Ссылка перестала работать — создаю новую…',
    )
    try {
      current = await openTunnel(exe)
    } catch (e) {
      console.error('  Не получилось:', e.message, '— пробую ещё раз через 5 секунд')
      await sleep(5000)
      continue
    }
    publicUrl = current.url
    io.emit('public-url', publicUrl)
    console.log('\n  ==========================================================')
    console.log('   НОВОГОДНИЙ ЗАБЕГ ГОТОВ!')
    console.log(`   Экран ведущего (на этом ноутбуке): ${hostUrl}`)
    console.log(`   Ссылка для игроков (в QR-коде):    ${publicUrl}`)
    console.log('  ==========================================================')
    console.log('   Не закрывайте это окно, пока идёт игра.\n')
    if (first) {
      first = false
      openBrowser(hostUrl)
    }

    // следим за ссылкой
    let fails = 0
    let exited = false
    current.proc.once('exit', () => (exited = true))
    while (!exited && fails < 3) {
      await sleep(15000)
      fails = (await isReachable(publicUrl)) ? 0 : fails + 1
    }
    current.proc.kill()
    publicUrl = null
    io.emit('public-url', null)
  }
}
