import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { Snow } from './components/Snow'
import { UpdatePrompt } from './components/UpdatePrompt'
import { trackViewport } from './lib/viewport'

trackViewport()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Snow />
    <App />
    {/* Fuera de App: el service worker se registra aunque no haya sesión iniciada. */}
    <UpdatePrompt />
  </StrictMode>,
)
