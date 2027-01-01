import { createRoot } from 'react-dom/client'
import App from './page'
import { watchUpdates } from './update'
import './globals.css'
import './progress.css'
import './scan.css'
createRoot(document.querySelector('#app')).render(<App />)
watchUpdates()
