import './assets/main.css'
import 'streamdown/styles.css'
import './plugins'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { label } from '../../shared/labels'
import App from './App'

document.title = label('app.name')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
