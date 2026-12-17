import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import './styles.css'
import './console.css'
import './studio.css'
import './visual-refresh.css'
import './edition.css'
import './workbench.css'
import { Startup } from './splash/Startup'

try {document.documentElement.dataset.quiet=String(localStorage.getItem('physiclab:reduced-motion')==='true')} catch {/* optional preference */}
createRoot(document.getElementById('root')!).render(<StrictMode><Startup/></StrictMode>)
