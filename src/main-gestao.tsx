import {initializeMonitoring} from './lib/monitoring'
import { createRoot } from 'react-dom/client'
import GestaoApp from './GestaoApp'
import './main.css'
import { registerServiceWorker } from './lib/pwa/registerServiceWorker'

registerServiceWorker()
void initializeMonitoring().catch(()=>{/* Optional monitoring must not block the application. */})
createRoot(document.getElementById('root')!).render(<GestaoApp />)
