import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { LocalQwenProvider } from './lib/LocalQwenProvider'
import './index.css'

const basename = window.location.pathname.startsWith('/is-jesus-god/') ? '/is-jesus-god' : '/'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter basename={basename}>
      <LocalQwenProvider><App /></LocalQwenProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
