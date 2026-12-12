import { useEffect, useRef } from 'react'

// Падающий снег на весь экран
export function Snowfall({ count = 120 }) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    let W, H, raf
    const flakes = []
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      W = window.innerWidth
      H = window.innerHeight
      canvas.width = W * dpr
      canvas.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)
    for (let i = 0; i < count; i++)
      flakes.push({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 3, s: 0.4 + Math.random() * 1.2, p: Math.random() * 6 })
    const loop = (t) => {
      ctx.clearRect(0, 0, W, H)
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      for (const f of flakes) {
        f.y += f.s
        f.x += Math.sin(t / 1500 + f.p) * 0.4
        if (f.y > H + 5) {
          f.y = -5
          f.x = Math.random() * W
        }
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [count])
  return <canvas ref={ref} className="snowfall" aria-hidden />
}

// Гирлянда с мигающими лампочками
const BULB_COLORS = ['#ff3b3b', '#ffd400', '#3ddc4a', '#3db8ff', '#ff4fd8']
export function Garland({ bulbs = 28 }) {
  return (
    <div className="garland" aria-hidden>
      <svg className="garland-wire" viewBox="0 0 1000 40" preserveAspectRatio="none">
        <path d={Array.from({ length: bulbs }, (_, i) => {
          const x0 = (i * 1000) / bulbs
          const x1 = ((i + 1) * 1000) / bulbs
          return `${i === 0 ? 'M0 4' : ''} Q${(x0 + x1) / 2} 34 ${x1} 4`
        }).join(' ')} />
      </svg>
      {Array.from({ length: bulbs }, (_, i) => (
        <span
          key={i}
          className="bulb"
          style={{
            left: `${((i + 0.5) * 100) / bulbs}%`,
            '--c': BULB_COLORS[i % BULB_COLORS.length],
            animationDelay: `${(i % 4) * 0.35}s`,
          }}
        />
      ))}
    </div>
  )
}

// Ёлка
export function Tree({ size = 160, className = '' }) {
  return (
    <svg className={`tree ${className}`} width={size} height={size * 1.25} viewBox="0 0 100 125" aria-hidden>
      <rect x="44" y="104" width="12" height="16" fill="#6b3e1f" />
      <path d="M50 14 L22 54 L34 54 L14 82 L30 82 L8 108 L92 108 L70 82 L86 82 L66 54 L78 54 Z" fill="#1f8a3b" stroke="#0d4d20" strokeWidth="2" />
      <path d="M22 54 Q50 64 78 54 M14 82 Q50 94 86 82" stroke="#ffd400" strokeWidth="2" fill="none" strokeDasharray="3 4" />
      {[[40, 44, '#e3262f'], [60, 50, '#3db8ff'], [32, 72, '#ffd400'], [55, 76, '#ff4fd8'], [70, 70, '#e3262f'], [26, 98, '#3db8ff'], [48, 100, '#e3262f'], [74, 98, '#ffd400']].map(
        ([x, y, c], i) => <circle key={i} cx={x} cy={y} r="4" fill={c} className="ornament" style={{ animationDelay: `${i * 0.3}s` }} />,
      )}
      <path d="M50 2 L53.5 10 L62 10.5 L55.5 16 L57.5 24 L50 19.5 L42.5 24 L44.5 16 L38 10.5 L46.5 10 Z" fill="#ffd400" className="star" />
    </svg>
  )
}

// Сугробы снизу экрана
export function SnowGround() {
  return (
    <svg className="snow-ground" viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden>
      <path d="M0 40 Q80 10 180 34 T380 30 T600 36 T820 26 T1000 34 L1000 80 L0 80 Z" fill="#dfeeff" />
      <path d="M0 56 Q120 34 260 52 T540 50 T800 54 T1000 48 L1000 80 L0 80 Z" fill="#fff" />
    </svg>
  )
}

// Новогодний логотип
export function Logo({ small = false }) {
  return (
    <div className={`ny-logo ${small ? 'small' : ''}`}>
      <span className="ny-logo-top">Новогодний</span>
      <span className="ny-logo-main">ЗАБЕГ</span>
    </div>
  )
}
