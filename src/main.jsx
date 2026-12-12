import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home.jsx'
import Host from './pages/Host.jsx'
import Join from './pages/Join.jsx'
import Demo from './pages/Demo.jsx'
import './styles.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/host" element={<Host />} />
      <Route path="/host/:code" element={<Host />} />
      <Route path="/join/:code" element={<Join />} />
      <Route path="/demo" element={<Demo />} />
      <Route path="*" element={<Home />} />
    </Routes>
  </BrowserRouter>,
)
