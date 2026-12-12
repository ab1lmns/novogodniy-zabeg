// Микрофон: ловим именно крик игрока, а не шум зала.
//
// 1. autoGainControl: false — иначе телефон сам выравнивает громкость.
// 2. Фильтр 300–3000 Гц — частоты голоса. Отсекает гул, топот, дутьё в микрофон.
// 3. Калибровка: 3 сек тишины → уровень фона.
// 4. Плавающий фон: во время гонки зал шумит громче. Берём «тихие моменты»
//    (когда игрок вдыхает) за последние 4 сек — это и есть шум зала.
// 5. Засчитывается только то, что на THRESHOLD_DB громче фона — то есть голос
//    у самого телефона. Сосед в 1–2 метрах до порога не дотягивает.

const THRESHOLD_DB = 14  // насколько громче фона надо кричать, чтобы машина поехала
const RANGE_DB = 22      // от порога до «максимальной скорости»
const SAMPLE_MS = 33

export class Mic {
  constructor() {
    this.level = 0           // мгновенный уровень 0..1
    this.floorDb = -60
    this.calibratedDb = -60
    this.history = []        // последние ~4 сек замеров дБ
    this.sum = 0
    this.count = 0
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
    })
    const Ctx = window.AudioContext || window.webkitAudioContext
    this.ctx = new Ctx()
    await this.ctx.resume()

    const src = this.ctx.createMediaStreamSource(this.stream)
    const hp = this.ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 300
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 3000
    this.analyser = this.ctx.createAnalyser()
    this.analyser.fftSize = 1024
    src.connect(hp)
    hp.connect(lp)
    lp.connect(this.analyser)
    this.buf = new Float32Array(this.analyser.fftSize)

    this.timer = setInterval(() => this.tick(), SAMPLE_MS)
    this.requestWakeLock()
    document.addEventListener('visibilitychange', this.onVisible)
  }

  onVisible = () => {
    if (document.visibilityState === 'visible') {
      this.ctx?.resume()
      this.requestWakeLock()
    }
  }

  async requestWakeLock() {
    try {
      this.wakeLock = await navigator.wakeLock?.request('screen')
    } catch {
      /* не критично */
    }
  }

  readDb() {
    this.analyser.getFloatTimeDomainData(this.buf)
    let s = 0
    for (let i = 0; i < this.buf.length; i++) s += this.buf[i] * this.buf[i]
    const rms = Math.sqrt(s / this.buf.length)
    return 20 * Math.log10(rms + 1e-8)
  }

  tick() {
    const db = this.readDb()
    this.lastDb = db
    if (this.calibrating) {
      this.calibSamples.push(db)
      return
    }
    this.history.push(db)
    if (this.history.length > 4000 / SAMPLE_MS) this.history.shift()

    // шум зала = 15-й перцентиль за последние секунды, но не ниже калибровки
    if (this.history.length > 20) {
      const sorted = [...this.history].sort((a, b) => a - b)
      const p15 = sorted[Math.floor(sorted.length * 0.15)]
      this.floorDb = Math.max(this.calibratedDb, p15)
    }

    const above = db - (this.floorDb + THRESHOLD_DB)
    const lvl = Math.max(0, Math.min(1, above / RANGE_DB))
    this.level = lvl
    this.sum += lvl
    this.count++
  }

  calibrate(ms = 3000) {
    this.calibrating = true
    this.calibSamples = []
    return new Promise((resolve) => {
      setTimeout(() => {
        const s = this.calibSamples.sort((a, b) => a - b)
        // медиана тишины; не ниже -70 дБ, чтобы в идеальной тишине порог не был слишком чувствительным
        const median = s.length ? s[Math.floor(s.length / 2)] : -60
        this.calibratedDb = Math.max(-70, median)
        this.floorDb = this.calibratedDb
        this.history = []
        this.calibrating = false
        resolve(this.calibratedDb)
      }, ms)
    })
  }

  // Средний уровень с прошлого вызова — именно его и отправляем (0..100)
  takeAverage() {
    const avg = this.count ? this.sum / this.count : 0
    this.sum = 0
    this.count = 0
    return Math.round(avg * 100)
  }

  stop() {
    clearInterval(this.timer)
    document.removeEventListener('visibilitychange', this.onVisible)
    this.stream?.getTracks().forEach((t) => t.stop())
    this.ctx?.close()
    this.wakeLock?.release?.()
  }
}
