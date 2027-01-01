import { createRoot } from 'react-dom/client'
import App from './page'
import './globals.css'
import './progress.css'
import './scan.css'
createRoot(document.querySelector('#app')).render(<App />)
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => console.warn('Offline cache unavailable'))
