import '@fontsource/atkinson-hyperlegible-next/400.css'
import '@fontsource/atkinson-hyperlegible-next/700.css'
import '@fontsource/kalam/700.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { createApi } from './api'
import App from './App'
import './styles.css'
import { ApiContext } from './ui'

createApi().then(api => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ApiContext.Provider value={api}><BrowserRouter><App /></BrowserRouter></ApiContext.Provider>
  </StrictMode>,
))
