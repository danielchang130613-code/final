import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './views/Dashboard';
import Lotes from './views/Lotes';
import Productores from './views/Productores';
import Inventario from './views/Inventario';
import Pagos from './views/Pagos';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="lotes" element={<Lotes />} />
          <Route path="productores" element={<Productores />} />
          <Route path="inventario" element={<Inventario />} />
          <Route path="pagos" element={<Pagos />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
