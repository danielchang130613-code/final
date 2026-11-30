import { NavLink, Outlet } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { pb } from '../lib/pocketbase';

// Layout estilo "dashboard de vuelos": sidebar oscuro + header blanco + fondo gris claro.
const MENU = [
  { to: '/', label: 'Dashboard', icon: '▦' },
  { to: '/lotes', label: 'Lotes', icon: '▤' },
  { to: '/productores', label: 'Productores', icon: '◉' },
  { to: '/inventario', label: 'Inventario', icon: '▣' },
  { to: '/pagos', label: 'Pagos', icon: '◈' },
];

export default function Layout() {
  const [busqueda, setBusqueda] = useState('');
  const [lotesActivos, setLotesActivos] = useState(0);

  useEffect(() => {
    // Indicador "Lotes Activos" (equivalente a "Usuarios Activos" de la referencia).
    pb.collection('lotes').getList(1, 1, { filter: 'estado != "aceptado" && estado != "rechazado" && estado != "cancelado"' })
      .then((r) => setLotesActivos(r.totalItems)).catch(() => {});
    const unsub = pb.collection('lotes').subscribe('*', () => {
      pb.collection('lotes').getList(1, 1, { filter: 'estado != "aceptado" && estado != "rechazado" && estado != "cancelado"' })
        .then((r) => setLotesActivos(r.totalItems)).catch(() => {});
    });
    return () => unsub.then((f) => f());
  }, []);

  return (
    <div className="flex min-h-screen">
      {/* Sidebar oscuro */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col bg-tinta text-slate-200 p-6 sticky top-0 h-screen">
        <div className="flex items-center gap-3 mb-8">
          <div className="h-11 w-11 rounded-2xl bg-acento flex items-center justify-center text-xl font-bold text-white">A</div>
          <div>
            <p className="font-semibold text-white leading-tight">AgroAcopio</p>
            <p className="text-xs text-slate-400">Acopio agrícola</p>
          </div>
        </div>
        <nav className="space-y-1">
          {MENU.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.to === '/'}
              className={({ isActive }) => `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition ${isActive ? 'bg-white/10 text-white font-semibold' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
              <span className="w-5 text-center">{m.icon}</span>{m.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto card !bg-white/5 !shadow-none p-4">
          <p className="text-xs text-slate-400">Lotes Activos</p>
          <p className="text-2xl font-bold text-white">{lotesActivos}</p>
          <div className="mt-2 h-2 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full bg-acento rounded-full" style={{ width: `${Math.min(100, lotesActivos * 10)}%` }} />
          </div>
        </div>
        <p className="mt-4 text-[11px] text-slate-500">Sin autenticación · acceso por código de productor</p>
      </aside>

      {/* Columna principal */}
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-slate-100 px-6 py-4 flex items-center gap-4">
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar lote, productor o producto…"
            className="input !rounded-full max-w-md" />
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden sm:block text-sm text-slate-500">Panel de acopio</span>
            <div className="h-10 w-10 rounded-full bg-rosa flex items-center justify-center font-semibold text-vino">A</div>
          </div>
        </header>
        {/* Menú móvil */}
        <nav className="md:hidden flex gap-2 overflow-x-auto p-3">
          {MENU.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.to === '/'}
              className={({ isActive }) => `pill shrink-0 ${isActive ? 'bg-tinta text-white border-tinta' : 'bg-white text-slate-600 border-slate-200'}`}>{m.label}</NavLink>
          ))}
        </nav>
        <main className="p-6 max-w-6xl mx-auto">
          <Outlet context={{ busqueda }} />
        </main>
      </div>
    </div>
  );
}
