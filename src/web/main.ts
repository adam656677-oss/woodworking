// The web version (phone, tablet and computer browsers): the same app, with the browser's storage and files.
import './install'
import '../ui/main'

// Works offline once loaded, and can be added to the home screen.
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !/^(localhost|127\.)/.test(location.hostname)) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('./sw.js').catch(() => {}) })
}
