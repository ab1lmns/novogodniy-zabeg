import { io } from 'socket.io-client'

// Обычно сайт и сервер живут на одном адресе (ноутбук ведущего или туннель).
// Если сайт на Vercel, а сервер на Render, адрес сервера задаётся при сборке: VITE_SERVER_URL.
const SERVER_URL = import.meta.env.VITE_SERVER_URL
export const socket = SERVER_URL
  ? io(SERVER_URL, { transports: ['websocket'] })
  : io({ transports: ['websocket'] })

// Запрос с ответом: call('player:join', {...}) → { ... } или { error }
export function call(event, data = {}) {
  return new Promise((resolve) => {
    socket.timeout(10000).emit(event, data, (err, res) => resolve(err ? { error: 'TIMEOUT' } : res || {}))
  })
}

export function errorText(code) {
  switch (code) {
    case 'GAME_FULL': return 'Игра заполнена — мест больше нет'
    case 'GAME_STARTED': return 'Гонка уже идёт. Дождитесь следующей!'
    case 'GAME_NOT_FOUND': return 'Игра не найдена. Проверьте код или отсканируйте QR ещё раз'
    case 'BAD_NAME': return 'Введите имя'
    default: return 'Нет связи с игрой. Проверьте интернет и попробуйте ещё раз'
  }
}
