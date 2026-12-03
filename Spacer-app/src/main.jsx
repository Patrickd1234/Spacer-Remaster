import './monitoring/start' // first, so errors while the app loads are reported
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './tailwind.css' // after index.css: same cascade order as the old Tailwind CDN
import App from './App.jsx'
import { rootErrorHandlers } from './monitoring/sentry'
import { showsFullSpace, SPACE_DIM_CLASS } from './spaceBackdrop'

// Ensure mock mode is disabled (use real Supabase)
localStorage.removeItem("use_mock_supabase")
localStorage.removeItem("mock_session")

// The Orbit space backdrop (body.orbit-app in index.css) behind every page.
// Dimmed to the moon alone on work pages, decided here too, before the router
// mounts, so the loading screen shown while the app starts on a work page (say
// /templates) doesn't flash the full stars first; SpaceDimSync in App.jsx keeps
// it in sync after that (see spaceBackdrop.js).
document.body.classList.add("orbit-app")
document.body.classList.toggle(SPACE_DIM_CLASS, !showsFullSpace(window.location.pathname))

createRoot(document.getElementById('root'), rootErrorHandlers).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
