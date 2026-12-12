import { carDataUrl } from '../lib/cars.js'
import { Snowfall, Garland, Tree, SnowGround } from './Decor.jsx'

export default function Podium({ players, ranking, onAgain, onNew }) {
  const byId = new Map(players.map((p) => [p.id, p]))
  const top = ranking.map((id) => byId.get(id)).filter(Boolean)
  const [first, second, third] = top
  const rest = top.slice(3, 10)

  const Step = ({ p, place, h }) => (
    <div className="podium-col">
      {p ? (
        <>
          <img className={`podium-car place-${place}`} src={carDataUrl(p.car)} alt="" />
          <div className="podium-name">{p.name}</div>
        </>
      ) : (
        <div className="podium-name muted">—</div>
      )}
      <div className={`podium-step step-${place}`} style={{ height: h }}>
        <div className="step-snow" />
        {place}
      </div>
    </div>
  )

  return (
    <div className="ny-page podium-page">
      <Snowfall count={140} />
      <Garland bulbs={34} />
      <div className="confetti" aria-hidden>
        {Array.from({ length: 40 }, (_, i) => (
          <i
            key={i}
            style={{
              left: `${(i * 37) % 100}%`,
              animationDelay: `${(i % 10) * 0.4}s`,
              background: ['#ff3b3b', '#ffd400', '#3ddc4a', '#3db8ff', '#ff4fd8'][i % 5],
            }}
          />
        ))}
      </div>
      <h1 className="podium-title">
        <span className="ny-script">С Новым годом,</span> {first?.name}! 🏆
      </h1>
      <div className="podium-wrap">
        <Tree size={140} className="podium-tree" />
        <div className="podium">
          <Step p={second} place={2} h="20vh" />
          <Step p={first} place={1} h="30vh" />
          <Step p={third} place={3} h="13vh" />
        </div>
        <Tree size={140} className="podium-tree" />
      </div>
      {rest.length > 0 && (
        <ol className="rest-list" start={4}>
          {rest.map((p) => (
            <li key={p.id}>{p.name}</li>
          ))}
        </ol>
      )}
      <div className="row center podium-actions">
        <button className="btn btn-red big" onClick={onAgain}>🔁 Ещё заезд</button>
        <button className="btn btn-glass" onClick={onNew}>Новая игра</button>
      </div>
      <SnowGround />
    </div>
  )
}
