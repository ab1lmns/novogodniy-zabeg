import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { socket, call, errorText } from '../lib/net.js'
import { CONFIG } from '../lib/config.js'
import { Mic } from '../lib/mic.js'
import { MODELS, COLORS, PATTERNS, TOPPERS, randomCar, carDataUrl } from '../lib/cars.js'
import { Snowfall, Logo } from '../components/Decor.jsx'
import PhoneRace from '../components/PhoneRace.jsx'

// Экран телефона: loading → form → ready (вкл. микрофон, калибровка) → countdown → racing → finished
export default function Join() {
  const { code: rawCode } = useParams()
  const code = (rawCode || '').toUpperCase()
  const storeKey = `krikgonki:${code}`

  const [state, setState] = useState('loading')
  const [player, setPlayer] = useState(null)
  const [error, setError] = useState('')
  const [micReady, setMicReady] = useState(false)
  const [countEnd, setCountEnd] = useState(0)
  const [trackLength, setTrackLength] = useState(CONFIG.trackLength)
  const [place, setPlace] = useState(null)
  const [total, setTotal] = useState(0)
  const [connected, setConnected] = useState(socket.connected)
  const micRef = useRef(null)
  const playerRef = useRef(null)

  // Подключение к игре и команды от большого экрана
  useEffect(() => {
    let cancelled = false
    const applyFinish = (ranking = []) => {
      const id = playerRef.current?.id
      const idx = ranking.indexOf(id)
      setPlace(idx >= 0 ? idx + 1 : null)
      setTotal(ranking.length)
      setState('finished')
    }
    const applyStatus = (status, results) => {
      if (status === 'racing') setState((s) => (['countdown', 'racing', 'calibrating'].includes(s) ? s : 'racing'))
      else if (status === 'finished' && results) applyFinish(results)
      else setState((s) => (s === 'calibrating' ? s : 'ready'))
    }

    // Возвращаемся в игру (после перезагрузки страницы или обрыва связи)
    const rejoin = async () => {
      const playerId = playerRef.current?.id || localStorage.getItem(storeKey)
      if (!playerId) return setState((s) => (s === 'loading' ? 'form' : s))
      const res = await call('player:join', { code, playerId })
      if (cancelled) return
      if (res.error === 'PLAYER_NOT_FOUND') {
        localStorage.removeItem(storeKey)
        playerRef.current = null
        setPlayer(null)
        return setState('form')
      }
      if (res.error) {
        setError(errorText(res.error))
        return setState('error')
      }
      playerRef.current = res.player
      setPlayer(res.player)
      setTrackLength(res.trackLength ?? CONFIG.trackLength)
      applyStatus(res.status, res.results)
    }

    const onConnect = () => {
      setConnected(true)
      rejoin()
    }
    const onDisconnect = () => setConnected(false)
    const onCountdown = ({ ms, trackLength = CONFIG.trackLength } = {}) => {
      setTrackLength(trackLength)
      setCountEnd(Date.now() + (ms || CONFIG.countdownMs))
      setState('countdown')
    }
    const onFinish = ({ ranking } = {}) => applyFinish(ranking)
    const onLobby = () => setState((s) => (s === 'calibrating' ? s : 'ready'))

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('countdown', onCountdown)
    socket.on('finish', onFinish)
    socket.on('lobby', onLobby)
    if (socket.connected) rejoin()
    return () => {
      cancelled = true
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('countdown', onCountdown)
      socket.off('finish', onFinish)
      socket.off('lobby', onLobby)
    }
  }, [code, storeKey])

  // Обратный отсчёт → гонка
  useEffect(() => {
    if (state !== 'countdown') return
    const t = setTimeout(() => setState('racing'), Math.max(0, countEnd - Date.now()))
    return () => clearTimeout(t)
  }, [state, countEnd])

  // Отправка громкости во время гонки (5 раз в секунду, тишину не шлём)
  useEffect(() => {
    if (state !== 'racing' || !micReady || !player) return
    const mic = micRef.current
    mic.takeAverage() // сбрасываем накопленное до старта
    let lastSent = 0
    const timer = setInterval(() => {
      const v = mic.takeAverage()
      if (v > 0 || lastSent > 0) {
        socket.volatile.emit('v', v)
        lastSent = v
      }
    }, 1000 / CONFIG.sendHz)
    return () => {
      clearInterval(timer)
      if (lastSent > 0) socket.emit('v', 0)
    }
  }, [state, micReady, player])

  useEffect(() => () => micRef.current?.stop(), [])

  async function enableMic() {
    try {
      const raceOn = state === 'racing' || state === 'countdown'
      const mic = new Mic()
      await mic.start()
      micRef.current = mic
      setState('calibrating')
      await mic.calibrate(raceOn ? 1000 : 3000)
      setMicReady(true)
      setState((s) => (s === 'calibrating' ? (raceOn ? 'racing' : 'ready') : s))
    } catch (e) {
      console.error(e)
      setError('Нет доступа к микрофону. Разрешите его в настройках браузера и обновите страницу.')
      setState('error')
    }
  }

  async function join(name, car) {
    setState('joining')
    const res = await call('player:join', { code, name, car })
    if (res.error) {
      setError(errorText(res.error))
      return setState('error')
    }
    localStorage.setItem(storeKey, res.player.id)
    playerRef.current = res.player
    setPlayer(res.player)
    setTrackLength(res.trackLength ?? CONFIG.trackLength)
    setState(res.status === 'racing' ? 'racing' : 'ready')
  }

  if (state === 'loading' || state === 'joining')
    return <div className="ny-page center-page"><Snowfall count={40} /><div className="spinner" /></div>

  if (state === 'error')
    return (
      <div className="ny-page phone center-page">
        <Snowfall count={40} />
        <div className="card">
          <h2>☃️</h2>
          <p>{error}</p>
          <button className="btn btn-red" onClick={() => location.reload()}>Обновить</button>
        </div>
      </div>
    )

  if (state === 'form') return <CarForm onJoin={join} />

  // Гонка уже началась/скоро начнётся, а микрофон не включён — главное включить его
  const needMic = !micReady && state !== 'calibrating'

  return (
    <div className={`ny-page phone phone-${state}`}>
      {state !== 'racing' && <Snowfall count={40} />}
      {!connected && <div className="warn">Нет связи, переподключаемся…</div>}
      {!(state === 'racing' && micReady) && (
        <div className="phone-top">
          <img className="phone-car" src={carDataUrl(player.car)} alt="" />
          <div className="phone-name">{player.name}</div>
        </div>
      )}

      {needMic && state !== 'finished' && (
        <div className="phone-body">
          <p>Нужен микрофон: им ты будешь разгонять машину.</p>
          <button className="btn btn-red big" onClick={enableMic}>🎤 Включить микрофон</button>
        </div>
      )}

      {state === 'calibrating' && (
        <div className="phone-body">
          <h2>Тишина! 🤫</h2>
          <p>Слушаем шум вокруг, 3 секунды…</p>
          <div className="spinner" />
        </div>
      )}

      {state === 'ready' && micReady && (
        <div className="phone-body">
          <h2>Ты в забеге! 🎄</h2>
          <p>Ждём старта. Проверь: покричи — полоска заполняется?</p>
          <Meter mic={micRef.current} />
          <p className="muted small">Держи телефон у рта. Соседей микрофон почти не слышит.</p>
        </div>
      )}

      {state === 'countdown' && !needMic && (
        <div className="phone-body">
          <Countdown end={countEnd} />
          <p>Приготовься кричать!</p>
        </div>
      )}

      {state === 'racing' && micReady && (
        <div className="phone-body racing-body">
          <PhoneRace myId={player.id} trackLength={trackLength} />
          <h1 className="shout small-shout">КРИЧИ!</h1>
          <Meter mic={micRef.current} big />
        </div>
      )}

      {state === 'finished' && (
        <div className="phone-body">
          {place === 1 && <h1 className="shout">🥇 ПОБЕДА!</h1>}
          {place && place <= 3 && <p className="gold">С Новым годом, чемпион!</p>}
          {place === 2 && <h1 className="shout">🥈 2 место!</h1>}
          {place === 3 && <h1 className="shout">🥉 3 место!</h1>}
          {place > 3 && (
            <h1>
              {place} место из {total}
            </h1>
          )}
          {!place && <h2>Гонка окончена</h2>}
          <p className="muted">Смотри на большой экран. Ведущий может запустить ещё заезд.</p>
        </div>
      )}
    </div>
  )
}

function Meter({ mic, big }) {
  const barRef = useRef(null)
  useEffect(() => {
    let raf
    const loop = () => {
      const lvl = mic?.level || 0
      if (barRef.current) {
        barRef.current.style.width = `${Math.round(lvl * 100)}%`
        barRef.current.style.background = lvl > 0.7 ? '#ff3b3b' : lvl > 0.35 ? '#ffcc00' : '#3ddc4a'
      }
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [mic])
  return (
    <div className={`meter ${big ? 'big' : ''}`}>
      <div className="meter-bar" ref={barRef} />
    </div>
  )
}

function Countdown({ end }) {
  const [n, setN] = useState(Math.ceil((end - Date.now()) / 1000))
  useEffect(() => {
    const t = setInterval(() => setN(Math.ceil((end - Date.now()) / 1000)), 100)
    return () => clearInterval(t)
  }, [end])
  return <div className="countdown">{n > 0 ? n : '🔥'}</div>
}

function CarForm({ onJoin }) {
  const [name, setName] = useState('')
  const [car, setCar] = useState(randomCar)
  const set = (k, v) => setCar((c) => ({ ...c, [k]: v }))

  return (
    <div className="ny-page phone form">
      <Snowfall count={40} />
      <Logo small />
      <div className="preview-stage">
        <img className="preview" src={carDataUrl(car)} alt="" />
      </div>

      <label>Твоё имя</label>
      <input
        className="input"
        maxLength={16}
        placeholder="Например, Снегурочка-турбо"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />

      <label>Машина</label>
      <div className="choice-grid">
        {MODELS.map((m) => (
          <button
            key={m.id}
            className={`choice ${car.model === m.id ? 'active' : ''}`}
            onClick={() => set('model', m.id)}
          >
            <img src={carDataUrl({ ...car, model: m.id })} alt="" />
            <span>{m.name}</span>
          </button>
        ))}
      </div>

      <label>Цвет кузова</label>
      <Swatches value={car.color} onChange={(v) => set('color', v)} />

      <label>Узор</label>
      <div className="pill-row">
        {PATTERNS.map((p) => (
          <button
            key={p.id}
            className={`pill ${car.pattern === p.id ? 'active' : ''}`}
            onClick={() => set('pattern', p.id)}
          >
            {p.name}
          </button>
        ))}
      </div>

      {car.pattern !== 'none' && (
        <>
          <label>Цвет узора</label>
          <Swatches value={car.accent} onChange={(v) => set('accent', v)} />
        </>
      )}

      <label>Новогоднее украшение</label>
      <div className="pill-row">
        {TOPPERS.map((t) => (
          <button
            key={t.id}
            className={`pill ${car.topper === t.id ? 'active' : ''}`}
            onClick={() => set('topper', t.id)}
          >
            {t.name}
          </button>
        ))}
      </div>

      <label>Номер</label>
      <input
        className="input"
        type="number"
        inputMode="numeric"
        min={0}
        max={99}
        value={car.number}
        onChange={(e) => set('number', Math.max(0, Math.min(99, parseInt(e.target.value || '0', 10))))}
      />

      <div className="form-actions">
        <button className="btn btn-glass" onClick={() => setCar(randomCar())}>🎲</button>
        <button className="btn btn-red big" disabled={!name.trim()} onClick={() => onJoin(name.trim(), car)}>
          В забег! 🏁
        </button>
      </div>
    </div>
  )
}

function Swatches({ value, onChange }) {
  return (
    <div className="swatches">
      {COLORS.map((c) => (
        <button
          key={c}
          className={`swatch ${value === c ? 'active' : ''}`}
          style={{ background: c }}
          onClick={() => onChange(c)}
          aria-label={c}
        />
      ))}
    </div>
  )
}
