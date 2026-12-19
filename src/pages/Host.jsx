import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { socket, call } from '../lib/net.js'
import { CONFIG, isTrackLength } from '../lib/config.js'
import { carDataUrl } from '../lib/cars.js'
import RaceCanvas from '../components/RaceCanvas.jsx'
import Podium from '../components/Podium.jsx'
import { Snowfall, Garland, Logo, Tree, SnowGround } from '../components/Decor.jsx'

export default function Host() {
  const { code } = useParams()
  const nav = useNavigate()
  const [game, setGame] = useState(null)
  const [trackLengthInput, setTrackLengthInput] = useState(String(CONFIG.trackLength))
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState('')
  const [players, setPlayers] = useState([])
  const [phase, setPhase] = useState('lobby') // lobby | race | finished
  const [startAt, setStartAt] = useState(0)
  const [racePlayers, setRacePlayers] = useState([]) // снимок игроков на момент старта
  const [results, setResults] = useState(null)
  const [connected, setConnected] = useState(socket.connected)
  const [publicUrl, setPublicUrl] = useState(null) // ссылка туннеля от сервера (для QR)
  const volsRef = useRef(new Map()) // playerId -> { v: 0..100, t: Date.now() }
  const gameCodeRef = useRef(null)
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const trackLength = Number(trackLengthInput)
  const validTrackLength = isTrackLength(trackLength)

  // Создание игры или возврат к ней (после перезагрузки/обрыва связи)
  useEffect(() => {
    let cancelled = false
    const apply = (g) => {
      if (gameCodeRef.current !== g.code) {
        gameCodeRef.current = g.code
        setTrackLengthInput(String(g.trackLength ?? CONFIG.trackLength))
      }
      setGame(g)
      setPublicUrl(g.publicUrl || null)
      setPlayers(g.players)
      if (g.status === 'racing') return // связь моргнула посреди гонки — продолжаем
      if (g.status === 'finished' && g.results) {
        setResults(g.results)
        setPhase('finished')
      } else {
        setPhase((p) => (p === 'race' ? 'lobby' : p === 'finished' ? p : 'lobby'))
      }
    }
    const connect = async () => {
      const resumeCode = gameCodeRef.current || code
      if (resumeCode) {
        const res = await call('host:resume', { code: resumeCode, racing: phaseRef.current === 'race' })
        if (cancelled) return
        if (!res.error) return apply(res.game)
      }
      const res = await call('host:create')
      if (cancelled || res.error) return
      apply(res.game)
      nav(`/host/${res.game.code}`, { replace: true })
    }
    const onConnect = () => {
      setConnected(true)
      connect()
    }
    const onDisconnect = () => setConnected(false)
    const onPlayers = (ps) => setPlayers(ps)
    const onPublicUrl = (url) => setPublicUrl(url || null)
    const onVols = (vols) => {
      const t = Date.now()
      for (const id in vols) volsRef.current.set(id, { v: vols[id], t })
    }
    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('players', onPlayers)
    socket.on('vols', onVols)
    socket.on('public-url', onPublicUrl)
    if (socket.connected) connect()
    return () => {
      cancelled = true
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('players', onPlayers)
      socket.off('vols', onVols)
      socket.off('public-url', onPublicUrl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function startRace() {
    if (!players.length || !connected || !validTrackLength || starting) return
    setStarting(true)
    setStartError('')
    const res = await call('host:start', { ms: CONFIG.countdownMs, trackLength })
    setStarting(false)
    if (res.error) {
      setStartError('Не удалось запустить заезд. Попробуйте ещё раз.')
      return
    }
    setGame((g) => ({ ...g, trackLength: res.trackLength ?? trackLength }))
    volsRef.current.clear()
    setResults(null)
    setRacePlayers(players)
    setStartAt(performance.now() + CONFIG.countdownMs)
    setPhase('race')
  }

  const sendStandings = (st) => socket.volatile.emit('host:standings', st)

  function finishRace(ranking) {
    setResults(ranking)
    setPhase('finished')
    socket.emit('host:finish', { ranking })
  }

  function again() {
    socket.emit('host:lobby')
    setResults(null)
    setPhase('lobby')
  }

  function newGame() {
    nav('/host', { replace: true })
    window.location.reload()
  }

  if (!game)
    return (
      <div className="ny-page center-page">
        <Snowfall />
        <div className="card">
          <div className="spinner" />
          <p className="muted">{connected ? 'Создаём игру…' : 'Подключаемся к серверу…'}</p>
        </div>
      </div>
    )

  if (phase === 'race')
    return <RaceCanvas players={racePlayers} volsRef={volsRef} startAt={startAt} trackLength={game.trackLength} onFinish={finishRace} onStandings={sendStandings} />

  if (phase === 'finished')
    return <Podium players={players} ranking={results || []} onAgain={again} onNew={newGame} />

  // Экран открыт на ноутбуке через localhost; игрокам нужна публичная ссылка туннеля.
  const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname)
  const base = publicUrl || (isLocal ? null : window.location.origin)
  const joinUrl = base ? `${base}/join/${game.code}` : null

  return (
    <div className="ny-page lobby">
      <Snowfall count={90} />
      <Garland bulbs={34} />
      <div className="lobby-left">
        <Logo small />
        <div className="gift-card">
          <div className="ribbon-v" />
          <div className="ribbon-h" />
          <div className="bow">🎀</div>
          <div className="qr">
            {joinUrl ? (
              <QRCodeSVG value={joinUrl} size={300} marginSize={2} />
            ) : (
              <div className="qr-wait">
                <div className="spinner" />
                Создаём ссылку…
              </div>
            )}
          </div>
        </div>
        <div className="scan-hint">Сканируй и залетай в забег!</div>
        <div className="join-code-wrap">
          код игры <span className="join-code">{game.code}</span>
        </div>
        {joinUrl && <div className="muted small url">{joinUrl}</div>}
        {!joinUrl && (
          <div className="warn">
            Ссылка для телефонов создаётся (или пересоздаётся после сбоя сети). QR-код появится сам через несколько
            секунд. Если долго нет — проверьте интернет на ноутбуке.
          </div>
        )}
        {!connected && <div className="warn">Связь с сервером потеряна, переподключаемся…</div>}
      </div>
      <div className="lobby-right">
        <div className="lobby-head">
          <h2>
            🎅 Участники: <span className="gold">{players.length}</span>
            <span className="muted"> / {game.maxPlayers}</span>
          </h2>
          <div className="lobby-controls">
            <label className="track-length">
              Дистанция, м
              <input
                className="input"
                type="number"
                min={CONFIG.minTrackLength}
                max={CONFIG.maxTrackLength}
                step={1}
                value={trackLengthInput}
                onChange={(e) => setTrackLengthInput(e.target.value)}
                disabled={starting}
                aria-invalid={!validTrackLength}
                aria-describedby="track-length-range"
              />
              <span id="track-length-range" className="muted small">От {CONFIG.minTrackLength} до {CONFIG.maxTrackLength} м</span>
            </label>
            <button className="btn btn-red big start-btn" disabled={!players.length || !connected || !validTrackLength || starting} onClick={startRace}>
              СТАРТ 🏁
            </button>
          </div>
        </div>
        {startError && <p className="warn" role="alert">{startError}</p>}
        {!players.length && (
          <div className="empty-lobby">
            <Tree size={120} />
            <p>Ждём первых гонщиков…<br />Сканируйте QR-код телефоном</p>
          </div>
        )}
        <div className="player-grid">
          {players.map((p) => (
            <div key={p.id} className="player-chip">
              <img src={carDataUrl(p.car)} alt="" />
              <span>{p.name}</span>
            </div>
          ))}
        </div>
      </div>
      <SnowGround />
    </div>
  )
}
