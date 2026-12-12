import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Для разработки: vite (5180) + сервер игры (3000), socket.io проксируется
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5180,
    strictPort: true,
    proxy: { '/socket.io': { target: 'http://localhost:3000', ws: true } },
  },
})
