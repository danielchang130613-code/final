import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { pb } from '../lib/pocketbase';
import { ESTADOS, ETIQUETA_ESTADO, valorLote, fmtMoney } from '../lib/utils';
import StatusBadge from '../components/StatusBadge';

const COLORES_DONUT = { anunciado: '#D97706', recibido: '#0EA5E9', en_control: '#8B5CF6', aceptado: '#10B981', rechazado: '#F43F5E', cancelado: '#94A3B8'};

export default function Dashboard() {
  const [lotes, setLotes] = useState([]);
  const [productores, setProductores] = useState([]);

  const cargar = () => Promise.all([
    pb.collection('lotes').getFullList({ sort: '-created' }),
    pb.collection('productores').getFullList(),
  ]).then(([l, p]) => { setLotes(l); setProductores(p); }).catch(() => {});

  useEffect(() => {
    cargar();
    // Tiempo real: cualquier cambio en lotes refresca el dashboard.
    const unsub = pb.collection('lotes').subscribe('*', cargar);
    return () => unsub.then((f) => f());
  }, []);

  const porEstado = useMemo(() => {
    const m = {}; ESTADOS.forEach((e) => (m[e] = 0));
    lotes.forEach((l) => (m[l.estado] = (m[l.estado] || 0) + 1));
    return m;
  }, [lotes]);

  const totalValor = lotes.filter((l) => l.estado === 'aceptado').reduce((s, l) => s + valorLote(l), 0);
  const saldoTotal = productores.reduce((s, p) => s + Number(p.saldo || 0), 0);
  const total = lotes.length || 1;

  // Donut SVG (distribución de lotes, como el mapa/gráfico de la referencia)
  let acc = 0;
  const segmentos = ESTADOS.filter((e) => porEstado[e] > 0).map((e) => {
    const frac = porEstado[e] / total;
    const seg = { estado: e, frac, inicio: acc };
    acc += frac;
    return seg;
  });
  const polar = (frac, r) => { const a = (frac * 360 - 90) * (Math.PI / 180); return [60 + r * Math.cos(a), 60 + r * Math.sin(a)]; };
  const arco = (seg) => {
    const [x1, y1] = polar(seg.inicio, 48), [x2, y2] = polar(seg.inicio + seg.frac, 48);
    return `M ${x1} ${y1} A 48 48 0 ${seg.frac > 0.5 ? 1 : 0} 1 ${x2} ${y2}`;
  };

  const tarjetas = [
    { label: 'Lotes totales', valor: lotes.length, color: 'bg-tinta' },
    { label: 'Lotes activos', valor: lotes.filter((l) => !['aceptado', 'rechazado', 'cancelado'].includes(l.estado)).length, color: 'bg-acento' },
    { label: 'Valor aceptado', valor: fmtMoney(totalValor), color: 'bg-emerald-600' },
    { label: 'Saldo pendiente', valor: fmtMoney(saldoTotal), color: 'bg-vino' },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">Resumen de acopio en tiempo real</p>
        </div>
        <Link to="/lotes" className="btn-acento">Ver lotes →</Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {tarjetas.map((t) => (
          <div key={t.label} className="card p-5">
            <div className={`h-2 w-10 rounded-full ${t.color} mb-3`} />
            <p className="text-2xl font-bold text-slate-900">{t.valor}</p>
            <p className="text-sm text-slate-500">{t.label}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="card p-6 lg:col-span-2">
          <h2 className="font-semibold mb-4">Distribución por estado</h2>
          <div className="flex items-center gap-6">
            <svg viewBox="0 0 120 120" className="h-36 w-36 shrink-0">
              {segmentos.map((s) => (
                <path key={s.estado} d={arco(s)} fill="none" stroke={COLORES_DONUT[s.estado]} strokeWidth="16" strokeLinecap="round" />
              ))}
              <text x="60" y="58" textAnchor="middle" className="fill-slate-800 font-bold" fontSize="18">{lotes.length}</text>
              <text x="60" y="72" textAnchor="middle" className="fill-slate-400" fontSize="9">lotes</text>
            </svg>
            <ul className="space-y-2 text-sm">
              {ESTADOS.map((e) => (
                <li key={e} className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORES_DONUT[e] }} />
                  <span className="text-slate-600">{ETIQUETA_ESTADO[e]}</span>
                  <span className="ml-auto font-semibold">{porEstado[e]}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="card p-6 lg:col-span-3">
          <h2 className="font-semibold mb-4">Últimos lotes</h2>
          <div className="space-y-3">
            {lotes.slice(0, 5).map((l) => (
              <div key={l.id} className="flex items-center gap-3 rounded-2xl bg-gray-50 px-4 py-3">
                <span className="font-medium text-sm">{l.codigo}</span>
                <span className="text-xs text-slate-400">{new Date(l.created).toLocaleDateString('es')}</span>
                <span className="ml-auto"><StatusBadge estado={l.estado} /></span>
              </div>
            ))}
            {lotes.length === 0 && <p className="text-sm text-slate-400">Sin lotes todavía. Ejecuta el seed del backend.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
