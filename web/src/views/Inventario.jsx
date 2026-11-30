import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { pb } from '../lib/pocketbase';
import { existencia, fmtKg, vencimiento, vencido, fmtFecha } from '../lib/utils';
import StatusBadge from '../components/StatusBadge';

// Inventario FEFO: existencia por lote aceptado, ordenado por vencimiento.
export default function Inventario() {
  const [lotes, setLotes] = useState([]);
  const [despachos, setDespachos] = useState([]);
  const [productos, setProductos] = useState([]);
  const [puntos, setPuntos] = useState([]);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const form = useForm({ defaultValues: { lote_id: '', punto_venta_id: '', cantidad_kilos: '' } });

  const cargar = () => Promise.all([
    pb.collection('lotes').getFullList({ filter: 'estado = "aceptado"', expand: 'producto_id' }),
    pb.collection('despachos').getFullList(),
    pb.collection('productos').getFullList(),
    pb.collection('puntos_venta').getFullList(),
  ]).then(([l, d, pr, pv]) => { setLotes(l); setDespachos(d); setProductos(pr); setPuntos(pv); }).catch(() => {});

  useEffect(() => {
    cargar();
    const u1 = pb.collection('despachos').subscribe('*', cargar);
    const u2 = pb.collection('lotes').subscribe('*', cargar);
    return () => { u1.then((f) => f()); u2.then((f) => f()); };
  }, []);

  const prodMap = useMemo(() => Object.fromEntries(productos.map((p) => [p.id, p])), [productos]);

  // Orden FEFO: primero el que vence antes.
  const ordenados = [...lotes].sort((a, b) => {
    const va = vencimiento(a, a.expand?.producto_id || prodMap[a.producto_id]);
    const vb = vencimiento(b, b.expand?.producto_id || prodMap[b.producto_id]);
    return (va?.getTime() || Infinity) - (vb?.getTime() || Infinity);
  });

  async function despachar(e) {
    e.preventDefault(); setError(''); setOk('');
    try {
      const d = form.getValues();
      const kilos = Number(d.cantidad_kilos);
      if (kilos <= 0) throw new Error('REGLA: cantidad_kilos debe ser > 0.');
      // REGLA: el servidor valida existencia, vencimiento y FEFO.
      await pb.collection('despachos').create({ lote_id: d.lote_id, punto_venta_id: d.punto_venta_id, cantidad_kilos: kilos, fecha: new Date().toISOString() });
      setOk('Despacho registrado'); form.reset(); cargar();
    } catch (err) { setError(err.message || 'Error'); }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Inventario</h1>
      <p className="text-sm text-slate-500 mb-5">Existencia = peso neto − despachos · orden FEFO (primero en vencer, primero en salir).</p>
      {error && <p className="mb-4 rounded-2xl bg-rose-50 text-rose-700 px-4 py-3 text-sm">{error}</p>}
      {ok && <p className="mb-4 rounded-2xl bg-emerald-50 text-emerald-700 px-4 py-3 text-sm">{ok}</p>}

      <form onSubmit={despachar} className="card p-6 mb-6 grid sm:grid-cols-4 gap-4 items-end">
        <div>
          <label className="text-xs text-slate-500">Lote aceptado</label>
          <select className="input" {...form.register('lote_id', { required: true })}>
            <option value="">Seleccionar…</option>
            {ordenados.map((l) => <option key={l.id} value={l.id}>{l.codigo} · {l.expand?.producto_id?.nombre || prodMap[l.producto_id]?.nombre} · {fmtKg(existencia(l, despachos))} disp.</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-500">Punto de venta</label>
          <select className="input" {...form.register('punto_venta_id', { required: true })}>
            <option value="">Seleccionar…</option>
            {puntos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </div>
        <div><label className="text-xs text-slate-500">Kilos a despachar</label><input type="number" step="0.1" className="input" {...form.register('cantidad_kilos', { required: true })} /></div>
        <button className="btn-acento">Despachar</button>
      </form>

      {ordenados.map((l) => {
        const prod = l.expand?.producto_id || prodMap[l.producto_id];
        const ex = existencia(l, despachos);
        const v = vencimiento(l, prod);
        const esVenc = vencido(l, prod);
        const pct = l.peso_neto ? Math.max(0, Math.min(100, (ex / Number(l.peso_neto)) * 100)) : 0;
        return (
          <div key={l.id} className="card-row !items-start">
            <div className="min-w-[200px]">
              <p className="font-semibold">{prod?.nombre}</p>
              <p className="text-xs text-slate-500">{l.codigo} · Calidad {l.calidad}</p>
              <div className="mt-2"><StatusBadge estado={l.estado} /></div>
            </div>
            <div className="flex-1">
              <div className="flex justify-between text-sm mb-1">
                <span>Existencia: <b>{fmtKg(ex)}</b> / {fmtKg(l.peso_neto)}</span>
                <span className={esVenc ? 'text-rose-600 font-semibold' : 'text-slate-500'}>Vence {v ? fmtFecha(v.toISOString()) : '—'}{esVenc ? ' · VENCIDO' : ''}</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div className={`h-full rounded-full ${esVenc ? 'bg-rose-400' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          </div>
        );
      })}
      {ordenados.length === 0 && <p className="text-sm text-slate-400">Sin lotes aceptados todavía.</p>}
    </div>
  );
}
