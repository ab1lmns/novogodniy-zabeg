import { useEffect, useRef } from 'react'
import { CONFIG } from '../lib/config.js'
import { carDataUrl, CAR_ASPECT } from '../lib/cars.js'

// Большой экран гонки. Зимняя ночь, машины едут слева направо к финишу.
// Видны первые CONFIG.maxVisible. Строки отсортированы по месту: кого обогнали — плавно уезжает вниз.
// За каждой машиной светящийся след: его длина = сколько машина проехала.
const TITLE_FONT = '"Russo One", "Nunito", system-ui, sans-serif'
const TEXT_FONT = '"Nunito", system-ui, sans-serif'
const OVERTAKE_M = 3
const BULBS = ['#ff3b3b', '#ffd400', '#3ddc4a', '#3db8ff', '#ff4fd8']

export default function RaceCanvas({ players, volsRef, startAt, trackLength = CONFIG.trackLength, onFinish, onStandings }) {
  const canvasRef = useRef(null)
  const onFinishRef = useRef(onFinish)
  onFinishRef.current = onFinish
  const onStandingsRef = useRef(onStandings)
  onStandingsRef.current = onStandings

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const imgs = new Map()
    players.forEach((p) => {
      const im = new Image()
      im.src = carDataUrl(p.car)
      imgs.set(p.id, im)
    })
    const state = players.map((p, i) => ({ p, pos: 0, speed: 0, y: null, alpha: 0, phase: i * 1.7 }))
    const order = [...state]
    const maxSpeed = CONFIG.maxSpeed
    const scene = { W: 0, H: 0, bg: null, snow: [], sparks: [], fireworks: [] }
    let raf = 0
    let last = performance.now()
    let finishedAt = 0
    let finalRanking = null
    let lastStandings = 0

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      scene.W = window.innerWidth
      scene.H = window.innerHeight
      canvas.width = scene.W * dpr
      canvas.height = scene.H * dpr
      canvas.style.width = scene.W + 'px'
      canvas.style.height = scene.H + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      scene.bg = renderBackground(scene.W, scene.H, dpr)
      scene.snow = Array.from({ length: Math.round((scene.W * scene.H) / 9000) }, () => ({
        x: Math.random() * scene.W,
        y: Math.random() * scene.H,
        r: 0.8 + Math.random() * 2.4,
        s: 20 + Math.random() * 50,
        p: Math.random() * 6,
      }))
    }
    resize()
    window.addEventListener('resize', resize)
    document.fonts?.load(`40px ${TITLE_FONT}`).catch(() => {})

    const loop = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now

      if (now >= startAt && !finishedAt) {
        const t = Date.now()
        for (const s of state) {
          const rec = volsRef.current.get(s.p.id)
          const v = rec && t - rec.t < CONFIG.staleMs ? rec.v / 100 : 0
          s.speed += (v * maxSpeed - s.speed) * Math.min(1, dt * 2.5)
          s.pos += s.speed * dt
        }
      }

      // порядок мест с «порогом»: обгон засчитывается, только если вырвался вперёд на OVERTAKE_M метров
      // (иначе на старте машины дёргаются вверх-вниз из-за разницы в сантиметры)
      for (let pass = 0; pass < 3; pass++)
        for (let i = 1; i < order.length; i++)
          if (order[i].pos > order[i - 1].pos + OVERTAKE_M) [order[i - 1], order[i]] = [order[i], order[i - 1]]
      const ranked = order
      if (!finishedAt && ranked.some((s) => s.pos >= trackLength)) {
        finishedAt = now
        ranked.sort((a, b) => b.pos - a.pos) // итог — точно по дистанции
        finalRanking = ranked.map((s) => s.p.id)
      }

      // телефонам — порядок мест, чтобы у каждого была своя мини-гонка с соседями
      if (now >= startAt && !finishedAt && now - lastStandings >= 250) {
        lastStandings = now
        onStandingsRef.current?.({
          o: ranked.map((s) => s.p.id),
          p: ranked.map((s) => Math.round(s.pos * 10) / 10),
          v: ranked.map((s) => Math.round(s.speed * 10) / 10),
        })
      }

      draw(ctx, scene, ranked, imgs, now, dt, maxSpeed, startAt, finishedAt, players.length, trackLength)

      if (finishedAt && now - finishedAt > 4000) {
        onFinishRef.current(finalRanking)
        return
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [players, startAt, trackLength, volsRef])

  return <canvas ref={canvasRef} className="race-canvas" />
}

// ---------- Статичный фон: небо, звёзды, луна, холмы, ёлки ----------
function renderBackground(W, H, dpr) {
  const c = document.createElement('canvas')
  c.width = W * dpr
  c.height = H * dpr
  const g = c.getContext('2d')
  g.setTransform(dpr, 0, 0, dpr, 0, 0)

  const sky = g.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#060d24')
  sky.addColorStop(0.55, '#0f2452')
  sky.addColorStop(1, '#1f4a86')
  g.fillStyle = sky
  g.fillRect(0, 0, W, H)

  // звёзды
  for (let i = 0; i < (W * H) / 6000; i++) {
    g.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.6})`
    g.fillRect(Math.random() * W, Math.random() * H * 0.7, 1.5, 1.5)
  }
  // луна
  const mx = W * 0.5
  const my = H * 0.22
  const glow = g.createRadialGradient(mx, my, 10, mx, my, 160)
  glow.addColorStop(0, 'rgba(255,248,220,0.35)')
  glow.addColorStop(1, 'rgba(255,248,220,0)')
  g.fillStyle = glow
  g.fillRect(mx - 160, my - 160, 320, 320)
  g.fillStyle = '#fff8dc'
  g.beginPath()
  g.arc(mx, my, 38, 0, Math.PI * 2)
  g.fill()

  // дальние холмы
  const hill = (y, amp, color, seed) => {
    g.fillStyle = color
    g.beginPath()
    g.moveTo(0, H)
    for (let x = 0; x <= W; x += 20) g.lineTo(x, y + Math.sin(x / 180 + seed) * amp + Math.sin(x / 67 + seed * 2) * amp * 0.3)
    g.lineTo(W, H)
    g.fill()
  }
  hill(H * 0.8, 18, '#2a5793', 1)
  // ёлки-силуэты
  for (let x = 20; x < W; x += 34 + Math.random() * 40) {
    const h = 30 + Math.random() * 50
    const base = H * 0.83 + Math.random() * 10
    g.fillStyle = '#123a2a'
    g.beginPath()
    g.moveTo(x, base - h)
    g.lineTo(x - h * 0.33, base)
    g.lineTo(x + h * 0.33, base)
    g.fill()
  }
  hill(H * 0.9, 10, '#cfe2f7', 3)
  hill(H * 0.94, 8, '#ffffff', 5)
  return c
}

function draw(ctx, scene, ranked, imgs, now, dt, maxSpeed, startAt, finishedAt, total, trackLength) {
  const { W, H } = scene
  const HEADER = 96
  const visible = ranked.slice(0, CONFIG.maxVisible)
  const lanes = Math.max(visible.length, 5)
  const top = HEADER + 10
  const avail = H * 0.92 - top
  const laneH = Math.min(100, avail / lanes)
  const areaY = top + (avail - laneH * lanes) / 2
  const carH = laneH * 1.05
  const carW = carH * CAR_ASPECT
  // Едут СЛЕВА НАПРАВО: слева таблица мест и старт, справа финиш
  const panelW = Math.max(170, Math.min(260, W * 0.17))
  const panelX = 12
  const finishX = W - 150 // сюда доезжает нос машины
  const startX = panelX + panelW + 24 // левый край (зад) машины на старте
  const L = trackLength
  const trailStart = startX + carW * 0.15

  ctx.drawImage(scene.bg, 0, 0, W, H)

  // подложка колонки с местами
  ctx.fillStyle = 'rgba(5,12,35,0.45)'
  roundRect(ctx, panelX, areaY - 8, panelW, laneH * lanes + 16, 14)
  ctx.fill()

  // линия старта (пунктир)
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.setLineDash([6, 8])
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(trailStart, areaY)
  ctx.lineTo(trailStart, areaY + laneH * lanes)
  ctx.stroke()
  ctx.setLineDash([])

  // финиш: шахматная лента со снежной шапкой
  const fh = laneH * lanes + 30
  const fy = areaY - 15
  const sq = 12
  for (let y = 0, r = 0; y < fh; y += sq, r++)
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff'
      ctx.fillRect(finishX + c * sq, fy + y, sq, Math.min(sq, fh - y))
    }
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.ellipse(finishX + sq, fy, sq * 1.6, 7, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.save()
  ctx.translate(finishX + sq * 3 + 14, fy + fh / 2)
  ctx.rotate(Math.PI / 2)
  ctx.font = `28px ${TITLE_FONT}`
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffd400'
  ctx.shadowColor = '#ffd400'
  ctx.shadowBlur = 12
  ctx.fillText('ФИНИШ', 0, 10)
  ctx.restore()

  // ----- строки с машинами -----
  const fontSize = Math.max(11, Math.min(20, laneH * 0.3))
  visible.forEach((s, i) => {
    const targetY = areaY + i * laneH
    if (s.y === null) s.y = targetY
    s.y += (targetY - s.y) * Math.min(1, dt * 5)
    s.alpha = Math.min(1, s.alpha + dt * 3)
    const frac = Math.min(1, s.pos / L)
    const x = startX + frac * (finishX - carW - startX) // левый край машины
    const sp = s.speed / maxSpeed
    const color = visibleColor(s.p.car?.color || '#ffffff')
    const cy = s.y + laneH * 0.72 // уровень следа (на высоте колёс)
    const th = Math.max(4, laneH * 0.2)
    const head = x + carW * 0.2 // зад машины — сюда тянется след

    ctx.globalAlpha = s.alpha

    // след: от старта до машины, ярче возле машины
    if (head - trailStart > 2) {
      const grad = ctx.createLinearGradient(head, 0, trailStart, 0)
      grad.addColorStop(0, hexA(color, 1))
      grad.addColorStop(1, hexA(color, 0.15))
      ctx.strokeStyle = grad
      ctx.lineWidth = th
      ctx.lineCap = 'round'
      if (i < 3) {
        ctx.shadowColor = color
        ctx.shadowBlur = 14
      }
      ctx.beginPath()
      ctx.moveTo(trailStart, cy)
      ctx.lineTo(head, cy)
      ctx.stroke()
      ctx.shadowBlur = 0
      // блестящая серединка
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'
      ctx.lineWidth = Math.max(1, th * 0.25)
      ctx.beginPath()
      ctx.moveTo(Math.max(trailStart, head - 60), cy - th * 0.15)
      ctx.lineTo(head, cy - th * 0.15)
      ctx.stroke()
    }

    // искры из-под машины при быстрой езде
    if (sp > 0.35 && Math.random() < sp * 0.6) {
      scene.sparks.push({ x: head, y: cy + (Math.random() - 0.5) * th, vx: -(60 + Math.random() * 120), vy: (Math.random() - 0.5) * 40, life: 0.5, c: Math.random() < 0.5 ? '#fff' : color })
    }

    // машина
    const bob = Math.sin(now / 55 + s.phase) * Math.min(1.5, sp * 2.5)
    const img = imgs.get(s.p.id)
    if (img?.complete && img.naturalWidth) ctx.drawImage(img, x, s.y + laneH - carH + bob, carW, carH)

    // имя на следе за машиной — когда след уже достаточно длинный
    ctx.font = `800 ${fontSize}px ${TEXT_FONT}`
    ctx.textAlign = 'right'
    const label = s.p.name
    const lw = ctx.measureText(label).width
    if (head - trailStart > lw + 40) {
      ctx.lineWidth = 4
      ctx.lineJoin = 'round'
      ctx.strokeStyle = 'rgba(5,12,35,0.85)'
      const lx = head - 14
      const ly = cy - th / 2 - 5
      ctx.strokeText(label, lx, ly)
      ctx.fillStyle = '#fff'
      ctx.fillText(label, lx, ly)
    }

    // колонка слева: место + имя
    const rowY = s.y + laneH / 2
    const medal = ['#ffd400', '#dfe6ee', '#e09a5b'][i]
    const rr = Math.max(9, Math.min(18, laneH * 0.32))
    const rx = panelX + 12 + rr
    ctx.beginPath()
    ctx.arc(rx, rowY, rr, 0, Math.PI * 2)
    ctx.fillStyle = medal || 'rgba(255,255,255,0.14)'
    ctx.fill()
    ctx.fillStyle = medal ? '#1a1a1a' : '#fff'
    ctx.font = `${Math.round(rr * 1.05)}px ${TITLE_FONT}`
    ctx.textAlign = 'center'
    ctx.fillText(String(i + 1), rx, rowY + rr * 0.38)
    // цветная метка машины и имя
    ctx.fillStyle = color
    ctx.fillRect(rx + rr + 8, rowY - fontSize * 0.45, 4, fontSize * 0.9)
    ctx.font = `${i < 3 ? 900 : 700} ${fontSize}px ${TEXT_FONT}`
    ctx.textAlign = 'left'
    ctx.fillStyle = i < 3 ? '#fff' : '#d5def3'
    ctx.fillText(fitText(ctx, label, panelW - (rr * 2 + 50)), rx + rr + 18, rowY + fontSize * 0.36)
    ctx.globalAlpha = 1
  })
  // те, кто выпал из топа, начнут проявляться заново, когда вернутся
  for (const s of ranked.slice(CONFIG.maxVisible)) {
    s.alpha = 0
    s.y = null
  }

  // искры
  for (let i = scene.sparks.length - 1; i >= 0; i--) {
    const p = scene.sparks[i]
    p.life -= dt
    if (p.life <= 0) {
      scene.sparks.splice(i, 1)
      continue
    }
    p.x += p.vx * dt
    p.y += p.vy * dt
    ctx.globalAlpha = p.life * 2
    ctx.fillStyle = p.c
    ctx.fillRect(p.x, p.y, 2.5, 2.5)
  }
  ctx.globalAlpha = 1

  // падающий снег
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  for (const f of scene.snow) {
    f.y += f.s * dt
    f.x += Math.sin(now / 1500 + f.p) * 0.3
    if (f.y > H) {
      f.y = -4
      f.x = Math.random() * W
    }
    ctx.beginPath()
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
    ctx.fill()
  }

  // ----- шапка: гирлянда, название, лидер -----
  const hg = ctx.createLinearGradient(0, 0, 0, HEADER)
  hg.addColorStop(0, 'rgba(6,13,36,0.95)')
  hg.addColorStop(1, 'rgba(6,13,36,0.55)')
  ctx.fillStyle = hg
  ctx.fillRect(0, 0, W, HEADER)
  const n = Math.ceil(W / 46)
  ctx.strokeStyle = '#2d3b2d'
  ctx.lineWidth = 2
  ctx.beginPath()
  for (let i = 0; i <= n; i++) {
    const x0 = (i * W) / n
    const x1 = ((i + 1) * W) / n
    if (i === 0) ctx.moveTo(0, 4)
    ctx.quadraticCurveTo((x0 + x1) / 2, 22, x1, 4)
  }
  ctx.stroke()
  for (let i = 0; i < n; i++) {
    const bx = ((i + 0.5) * W) / n
    const on = Math.floor(now / 450 + i) % 3 !== 0
    const c = BULBS[i % BULBS.length]
    ctx.fillStyle = on ? c : 'rgba(255,255,255,0.15)'
    if (on) {
      ctx.shadowColor = c
      ctx.shadowBlur = 12
    }
    ctx.beginPath()
    ctx.ellipse(bx, 18, 4.5, 6.5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0
  }

  ctx.textAlign = 'left'
  ctx.font = `30px Lobster, ${TEXT_FONT}`
  ctx.fillStyle = '#ffd400'
  ctx.fillText('Новогодний', 24, 62)
  const tw = ctx.measureText('Новогодний ').width
  ctx.font = `30px ${TITLE_FONT}`
  ctx.fillStyle = '#fff'
  ctx.fillText('ЗАБЕГ', 24 + tw, 62)

  const leader = ranked[0]
  if (leader && now >= startAt) {
    const left = Math.max(0, Math.ceil(L - leader.pos))
    ctx.textAlign = 'center'
    ctx.font = `800 22px ${TEXT_FONT}`
    ctx.fillStyle = '#fff'
    ctx.fillText(`🏁 Лидер: ${leader.p.name} · до финиша ${left} м`, W / 2, 64)
  }
  ctx.textAlign = 'right'
  ctx.font = `700 16px ${TEXT_FONT}`
  ctx.fillStyle = '#b9c6e4'
  const elapsed = Math.max(0, (Math.min(now, finishedAt || now) - startAt) / 1000)
  const shown = total > CONFIG.maxVisible ? `Показаны первые ${CONFIG.maxVisible} из ${total}` : `Игроков: ${total}`
  ctx.fillText(`${shown} · ⏱ ${elapsed.toFixed(1)} с`, W - 24, 62)

  // ----- обратный отсчёт -----
  if (now < startAt + 900) {
    const k = Math.min(3, Math.ceil((startAt - now) / 1000))
    ctx.fillStyle = 'rgba(3,8,25,0.55)'
    ctx.fillRect(0, 0, W, H)
    ctx.textAlign = 'center'
    const big = Math.min(W, H)
    if (k > 0) {
      const t = 1 - ((startAt - now) % 1000) / 1000
      ctx.font = `${big * (0.3 + t * 0.05)}px ${TITLE_FONT}`
      ctx.fillStyle = '#fff'
      ctx.shadowColor = '#3db8ff'
      ctx.shadowBlur = 40
      ctx.fillText(String(k), W / 2, H / 2 + big * 0.1)
      ctx.shadowBlur = 0
      ctx.font = `800 ${big * 0.045}px ${TEXT_FONT}`
      ctx.fillText(k === 3 ? 'Приготовились… тишина!' : k === 2 ? 'Набираем воздух…' : 'Внимание…', W / 2, H / 2 + big * 0.22)
    } else {
      ctx.font = `${big * 0.18}px ${TITLE_FONT}`
      ctx.fillStyle = '#ffd400'
      ctx.shadowColor = '#ff3b3b'
      ctx.shadowBlur = 40
      ctx.fillText('КРИЧИ!', W / 2, H / 2 + big * 0.06)
      ctx.shadowBlur = 0
    }
  }

  // ----- финиш: салют -----
  if (finishedAt) {
    if (Math.random() < 0.12) {
      const fx = W * (0.15 + Math.random() * 0.7)
      const fy = H * (0.15 + Math.random() * 0.35)
      const c = BULBS[Math.floor(Math.random() * BULBS.length)]
      for (let k = 0; k < 60; k++) {
        const a = (k / 60) * Math.PI * 2
        const v = 80 + Math.random() * 160
        scene.fireworks.push({ x: fx, y: fy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.4, c })
      }
    }
    ctx.fillStyle = 'rgba(3,8,25,0.5)'
    ctx.fillRect(0, 0, W, H)
    for (let i = scene.fireworks.length - 1; i >= 0; i--) {
      const p = scene.fireworks[i]
      p.life -= dt
      if (p.life <= 0) {
        scene.fireworks.splice(i, 1)
        continue
      }
      p.vy += 90 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      ctx.globalAlpha = Math.min(1, p.life)
      ctx.fillStyle = p.c
      ctx.beginPath()
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    const big = Math.min(W, H)
    ctx.textAlign = 'center'
    ctx.font = `${big * 0.15}px ${TITLE_FONT}`
    ctx.fillStyle = '#ffd400'
    ctx.shadowColor = '#ff3b3b'
    ctx.shadowBlur = 30
    ctx.fillText('ФИНИШ!', W / 2, H / 2)
    ctx.shadowBlur = 0
    ctx.font = `900 ${big * 0.055}px ${TEXT_FONT}`
    ctx.fillStyle = '#fff'
    ctx.fillText(`🏆 ${ranked[0].p.name}`, W / 2, H / 2 + big * 0.1)
  }
}

function fitText(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text
  let t = text
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1)
  return t + '…'
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

// тёмные цвета на ночном фоне не видно — для следа осветляем
function visibleColor(hex) {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  if (0.299 * r + 0.587 * g + 0.114 * b > 90) return hex
  const mix = (c) => Math.round(c + (200 - c) * 0.6)
  return '#' + [mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, '0')).join('')
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}
