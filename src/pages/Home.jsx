import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Snowfall, Garland, Tree, SnowGround, Logo } from '../components/Decor.jsx'
import { carDataUrl } from '../lib/cars.js'
import Intro, { needIntro } from '../components/Intro.jsx'

const PARADE = [
  { model: 'sleigh', color: '#9e1b32', accent: '#ffd400', pattern: 'none', topper: 'santa', number: 1 },
  { model: 'suv', color: '#1f8a3b', accent: '#fff', pattern: 'snowflakes', topper: 'tree', number: 7 },
  { model: 'beetle', color: '#e3262f', accent: '#fff', pattern: 'dots', topper: 'antlers', number: 25 },
  { model: 'supercar', color: '#ffd400', accent: '#e3262f', pattern: 'racing', topper: 'gift', number: 12 },
]

export default function Home() {
  const nav = useNavigate()
  const [code, setCode] = useState('')
  const [showRules, setShowRules] = useState(false)
  const [intro, setIntro] = useState(needIntro)

  return (
    <div className="ny-page home-page">
      {intro && <Intro onDone={() => setIntro(false)} />}
      <Snowfall />
      <Garland />

      <main className="home-main">
        <Logo />
        <p className="home-sub">Кричи в телефон — разгоняй свою машину к финишу!</p>

        <div className="menu">
          <button className="btn btn-red big menu-btn" onClick={() => nav('/host')}>
            🎄 Создать игру
          </button>
          <button className="btn btn-glass menu-btn" onClick={() => setShowRules(true)}>
            ❄️ Как играть
          </button>
          <button className="btn btn-glass menu-btn" onClick={() => nav('/demo')}>
            🦌 Демо-заезд с ботами
          </button>
          <form
            className="code-form"
            onSubmit={(e) => {
              e.preventDefault()
              if (code.trim().length === 4) nav(`/join/${code.trim().toUpperCase()}`)
            }}
          >
            <input
              className="input code-input"
              placeholder="КОД ИГРЫ"
              maxLength={4}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
            <button className="btn btn-gold" type="submit" disabled={code.trim().length !== 4}>
              Войти
            </button>
          </form>
        </div>
      </main>

      <div className="home-scene" aria-hidden>
        <Tree size={150} className="tree-left" />
        <Tree size={110} className="tree-left2" />
        <Tree size={130} className="tree-right" />
        {PARADE.map((car, i) => (
          <img
            key={i}
            className="parade-car"
            src={carDataUrl(car)}
            alt=""
            style={{ animationDelay: `${i * 3.2}s` }}
          />
        ))}
        <SnowGround />
      </div>

      {showRules && (
        <div className="modal-bg" onClick={() => setShowRules(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Как играть</h2>
            <ol className="rules">
              <li><b>Ведущий</b> нажимает «Создать игру» и выводит экран на проектор.</li>
              <li><b>Игроки</b> сканируют QR-код, пишут имя и собирают свою новогоднюю машину.</li>
              <li>Перед стартом все <b>3 секунды молчат</b>: телефон слушает шум зала.</li>
              <li>По сигналу <b>кричите в телефон</b>! Чем громче — тем быстрее едет машина.</li>
              <li>Кто первым доедет до финиша — <b>победитель</b>. Лучшая тройка встаёт на пьедестал 🏆</li>
            </ol>
            <p className="muted small">Держите телефон у рта: крики соседей почти не засчитываются.</p>
            <button className="btn btn-red" onClick={() => setShowRules(false)}>Понятно!</button>
          </div>
        </div>
      )}
    </div>
  )
}
