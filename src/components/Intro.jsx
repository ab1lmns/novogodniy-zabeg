import { useEffect, useRef, useState } from 'react'
import introUrl from '../assets/intro.mp4'

// Интро на весь экран перед меню. Только на компьютере ведущего: телефонам гостей видео не грузим.
// Браузер не даёт включить звук и полный экран без клика, поэтому сначала кнопка «Поехали».
let shown = false // один раз за открытие страницы: при возврате в меню не повторяем
export const needIntro = () => !shown && window.matchMedia('(pointer: fine)').matches

export default function Intro({ onDone }) {
  const videoRef = useRef(null)
  const doneRef = useRef(false)
  const [phase, setPhase] = useState('gate') // gate | play | out

  const finish = () => {
    if (doneRef.current) return
    doneRef.current = true
    shown = true
    setPhase('out')
    setTimeout(onDone, 600)
  }

  const start = () => {
    document.documentElement.requestFullscreen?.()?.catch(() => {})
    setPhase('play')
    videoRef.current.play().catch(finish)
  }

  const act = phase === 'gate' ? start : finish
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || !['Enter', ' '].includes(e.key)) return
      e.preventDefault()
      act()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className={`intro intro-${phase}`} onClick={act}>
      <video ref={videoRef} src={introUrl} preload="auto" playsInline onEnded={finish} onError={finish} />
      {phase === 'gate' && <button className="btn btn-red big intro-start">▶ Поехали!</button>}
      {phase === 'play' && <div className="intro-skip">Клик — пропустить</div>}
    </div>
  )
}
