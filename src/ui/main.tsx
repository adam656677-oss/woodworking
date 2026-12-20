import { createRoot } from 'react-dom/client'
import '@fontsource/rokkitt/600.css'
import '@fontsource/rokkitt/700.css'
import '@fontsource/baloo-2/500.css'
import '@fontsource/baloo-2/700.css'
import '@fontsource/baloo-2/800.css'
import './index.css'
import App from './App'
import { AppErrorBoundary } from './common/AppErrorBoundary'
import { installErrorForwarding } from './common/reportError'

installErrorForwarding()

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
)
