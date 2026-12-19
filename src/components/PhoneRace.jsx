import { useEffect, useRef, useState } from 'react'
import { socket } from '../lib/net.js'
import { carDataUrl, CAR_ASPECT } from '../lib/cars.js'

// Мини-гонка на телефоне: ты и 9 соседей по месту (8 впереди, 1 сзади).
// Данные приходят от сервера ~4 раза в секунду, между ними машины плавно доезжают.
const TITLE_FONT = '"Russo One", "Nunito", system-ui, sans-serif'
const TEXT_FONT = '"Nunito", system-ui, sans-serif'

// имена и машины соперников приходят один раз — храним, пока открыта вкладка
const roster = new Map()
socket.on('connect', () => roster.clear()) // после переподключения сервер пришлёт всех заново

export default function PhoneRace({ myId, trackLength }) {
  const canvasRef = useRef(null)
  const dataRef = useRef(null)
  const [info, setInfo] = useState(null)

  useEffect(() => {
    const onStandings = (d) => {
      if (!d || !Array.isArray(d.w)) return
      for (const [id, , , name, car] of d.w) {
        if (name && !roster.has(id)) {
          const img = new Image()
          img.src = carDataUrl(car)
          roster.set(id, { name, car, img })
        }
      }
      dataRef.current = { ...d, t: performance.now() }
      const me = d.w.find((e) => e[0] === myId)
      setInfo({ place: d.place, total: d.total, position: me?.[1] ?? 0 })
    }
    socket.on('standings', onStandings)
    return () => socket.off('standings', onStandings)
  }, [myId])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const rows = new Map() // id -> { y, pos, alpha }
    let raf = 0
    let last = performance.now()
    let W = 0
    let H = 0

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      W = canvas.clientWidth
      H = canvas.clientHeight
      canvas.width = W * dpr
      canvas.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const loop = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      draw(ctx, W, H, dataRef.current, rows, myId, now, dt, trackLength)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [myId, trackLength])

  return (
    <div className="phone-race">
      <div className="pr-head">
        {info ? (
          <>
            <div className="pr-place">
              <span className="pr-num">{info.place}</span>
              <span className="pr-of">место из {info.total}</span>
            </div>
            <div className="pr-left">до финиша {Math.max(0, Math.ceil(trackLength - info.position))} м</div>
          </>
        ) : (
          <div className="pr-of">Поехали!</div>
        )}
      </div>
      <canvas ref={canvasRef} className="pr-canvas" />
    </div>
  )
}

function draw(ctx, W, H, data, rows, myId, now, dt, trackLength) {
  ctx.clearRect(0, 0, W, H)
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#0a1838')
  bg.addColorStop(1, '#173a6e')
  ctx.fillStyle = bg
  roundRect(ctx, 0, 0, W, H, 16)
  ctx.fill()
  if (!data) return

  const L = trackLength
  const lanes = Math.max(data.w.length, 5)
  const pad = 6
  const laneH = (H - pad * 2) / lanes
  const numW = 30
  const finishX = W - 12
  const carH = laneH * 0.95
  const carW = carH * CAR_ASPECT
  const startX = numW + 4
  const sinceUpd = (now - data.t) / 1000

  // финиш
  const sq = 6
  for (let y = pad, r = 0; y < H - pad; y += sq, r++)
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff'
      ctx.fillRect(finishX + c * sq - sq, y, sq, Math.min(sq, H - pad - y))
    }

  const seen = new Set()
  data.w.forEach(([id, pos, speed], i) => {
    seen.add(id)
    const targetY = pad + i * laneH
    let r = rows.get(id)
    if (!r) rows.set(id, (r = { y: targetY, pos, alpha: 0 }))
    r.y += (targetY - r.y) * Math.min(1, dt * 10)
    r.alpha = Math.min(1, r.alpha + dt * 4)
    // между обновлениями — доезжаем с той же скоростью
    const target = Math.min(L, pos + speed * Math.min(0.5, sinceUpd))
    r.pos += (target - r.pos) * Math.min(1, dt * 8)

    const p = roster.get(id)
    const mine = id === myId
    const color = visibleColor(p?.car?.color || '#ffffff')
    const frac = Math.min(1, Math.max(0, r.pos / L))
    const x = startX + frac * (finishX - sq - carW - startX)
    const cy = r.y + laneH * 0.72
    const th = Math.max(3, laneH * 0.18)
    const head = x + carW * 0.2

    ctx.globalAlpha = r.alpha
    if (mine) {
      ctx.fillStyle = 'rgba(255,212,0,0.18)'
      roundRect(ctx, 3, r.y, W - 6, laneH, 10)
      ctx.fill()
      ctx.strokeStyle = '#ffd400'
      ctx.lineWidth = 2
      ctx.stroke()
    }

    // место
    ctx.font = `${Math.round(laneH * 0.42)}px ${TITLE_FONT}`
    ctx.textAlign = 'center'
    ctx.fillStyle = mine ? '#ffd400' : '#b9c6e4'
    ctx.fillText(String(data.from + i), numW / 2 + 2, targetY + laneH * 0.64) // номер места стоит на месте, машины под ним меняются

    // след
    if (head - startX > 2) {
      const grad = ctx.createLinearGradient(head, 0, startX, 0)
      grad.addColorStop(0, hexA(color, 1))
      grad.addColorStop(1, hexA(color, 0.12))
      ctx.strokeStyle = grad
      ctx.lineWidth = th
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(startX, cy)
      ctx.lineTo(head, cy)
      ctx.stroke()
    }

    // машина
    const bob = Math.sin(now / 55 + i) * Math.min(1.2, (speed / 25) * 2)
    if (p?.img?.complete && p.img.naturalWidth) ctx.drawImage(p.img, x, r.y + laneH - carH + bob, carW, carH)

    // имя на следе
    const name = mine ? 'ТЫ' : p?.name || ''
    ctx.font = `${mine ? 900 : 700} ${Math.max(10, Math.round(laneH * 0.32))}px ${TEXT_FONT}`
    const lw = ctx.measureText(name).width
    // след длинный — имя на следе; короткий — справа от машины
    const onTrail = head - 6 - lw > startX + 2
    ctx.textAlign = onTrail ? 'right' : 'left'
    const lx = onTrail ? head - 6 : x + carW + 4
    ctx.lineWidth = 3
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(5,12,35,0.85)'
    ctx.strokeText(name, lx, cy - th / 2 - 3)
    ctx.fillStyle = mine ? '#ffd400' : '#fff'
    ctx.fillText(name, lx, cy - th / 2 - 3)
    ctx.globalAlpha = 1
  })
  for (const id of rows.keys()) if (!seen.has(id)) rows.delete(id)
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
