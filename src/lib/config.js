// Свой сервер — лимитов на сообщения нет, поэтому шлём громкость 5 раз в секунду.
// Максимум игроков задаётся на сервере (MAX_PLAYERS, по умолчанию 150).
export const CONFIG = {
  sendHz: 5,
  maxVisible: 20,          // сколько машин видно на экране (остальные ниже — не показываются)
  trackLength: 300,        // дистанция по умолчанию, в метрах
  minTrackLength: 100,
  maxTrackLength: 1000,
  maxSpeed: 25,            // м/с при максимальной громкости
  countdownMs: 4000,
  staleMs: 1500,           // нет данных от игрока 1.5 сек — считаем, что молчит
}

export function isTrackLength(value) {
  return Number.isInteger(value) && value >= CONFIG.minTrackLength && value <= CONFIG.maxTrackLength
}
