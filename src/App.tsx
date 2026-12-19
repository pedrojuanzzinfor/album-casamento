import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Guest } from './pages/Guest'
import { Host } from './pages/Host'
import { Slideshow } from './pages/Slideshow'

// HashRouter: funciona no GitHub Pages sem truques de 404 e com o QR apontando para a raiz.
export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Guest />} />
          <Route path="anfitriao" element={<Host />} />
          <Route path="telao" element={<Slideshow />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
