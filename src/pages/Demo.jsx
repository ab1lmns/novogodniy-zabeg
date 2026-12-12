import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import RaceCanvas from '../components/RaceCanvas.jsx'
import Podium from '../components/Podium.jsx'
import { randomCar } from '../lib/cars.js'
import { CONFIG } from '../lib/config.js'

// Демо-заезд с ботами: /demo или /demo?n=50 — чтобы показать игру без телефонов
const NAMES = [
  'Снегурочка', 'Дед Мороз', 'Олень Рудольф', 'Снеговик', 'Мандаринка', 'Ёлочка', 'Гирлянда', 'Хлопушка',
  'Оливье', 'Сосулька', 'Метелица', 'Пингвин', 'Бенгальский', 'Морозко', 'Шампусик', 'Подарочек',
  'Снежок', 'Вьюга', 'Леденец', 'Санта', 'Эльф', 'Мишура', 'Конфетти', 'Курантик', 'Холодец', 'Звёздочка',
  'Пуховик', 'Валенок', 'Варежка', 'Салют', 'Колядка', 'Зимушка', 'Шишка', 'Иней', 'Пряник', 'Какао',
]

export default function Demo() {
  const nav = useNavigate()
  const n = Math.max(2, Math.min(150, Number(new URLSearchParams(location.search).get('n')) || 30))
  const players = useMemo(
    () => Array.from({ length: n }, (_, i) => ({ id: `bot${i}`, name: NAMES[i % NAMES.length] + (i >= NAMES.length ? ` ${Math.floor(i / NAMES.length) + 1}` : ''), car: randomCar() })),
    [n],
  )
  const volsRef = useRef(new Map())
  const [round, setRound] = useState(0)
  const skip = new URLSearchParams(location.search).has('skip')
  const [startAt, setStartAt] = useState(() => performance.now() + (skip ? 0 : CONFIG.countdownMs))
  const [ranking, setRanking] = useState(null)

  useEffect(() => {
    // каждый бот кричит «волнами» со своим характером
    const bots = players.map(() => ({ base: 0.35 + Math.random() * 0.5, period: 1500 + Math.random() * 3000, ph: Math.random() * 6 }))
    const t = setInterval(() => {
      const now = Date.now()
      players.forEach((p, i) => {
        const b = bots[i]
        const wave = 0.5 + 0.5 * Math.sin(now / b.period + b.ph)
        const v = Math.max(0, Math.min(1, b.base * (0.6 + wave * 0.6) + (Math.random() - 0.5) * 0.2))
        volsRef.current.set(p.id, { v: Math.round(v * 100), t: now })
      })
    }, 200)
    return () => clearInterval(t)
  }, [players, round])

  if (ranking)
    return (
      <Podium
        players={players}
        ranking={ranking}
        onAgain={() => {
          setRanking(null)
          setStartAt(performance.now() + CONFIG.countdownMs)
          setRound((r) => r + 1)
        }}
        onNew={() => nav('/')}
      />
    )

  return <RaceCanvas key={round} players={players} volsRef={volsRef} startAt={startAt} onFinish={setRanking} />
}
