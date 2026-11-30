import './monitoring/start' // first, so errors while the app loads are reported
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './tailwind.css' // after index.css: same cascade order as the old Tailwind CDN
import App from './App.jsx'
import { rootErrorHandlers } from './monitoring/sentry'

// Ensure mock mode is disabled (use real Supabase)
localStorage.removeItem("use_mock_supabase")
localStorage.removeItem("mock_session")

// The Orbit space backdrop (body.orbit-app in index.css). On at startup so the
// loading and two-factor screens show it; once the router mounts, App.jsx keeps
// it only on Home and the sign-in pages (see spaceBackdrop.js).
document.body.classList.add("orbit-app")

createRoot(document.getElementById('root'), rootErrorHandlers).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
