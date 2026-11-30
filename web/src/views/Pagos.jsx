import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { pb } from '../lib/pocketbase';
import { fmtMoney, fmtFecha } from '../lib/utils';

export default function Pagos() {
  const [pagos, setPagos] = useState([]);
  const [productores, setProductores] = useState([]);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const form = useForm({ defaultValues: { productor_id: '', monto: '' } });

  const cargar = () => Promise.all([
    pb.collection('pagos').getFullList({ sort: '-fecha', expand: 'productor_id' }),
    pb.collection('productores').getFullList({ sort: 'nombre' }),
  ]).then(([pa, pr]) => { setPagos(pa); setProductores(pr); }).catch(() => {});

  useEffect(() => {
    cargar();
    const u = pb.collection('pagos').subscribe('*', cargar);
    return () => u.then((f) => f());
  }, []);

  async function pagar(e) {
    e.preventDefault(); setError(''); setOk('');
    try {
      const { productor_id, monto } = form.getValues();
      const m = Number(monto);
      if (m <= 0) throw new Error('REGLA: monto debe ser > 0.');
      const prod = productores.find((p) => p.id === productor_id);
      // REGLA: un pago no puede superar el saldo pendiente (el servidor lo rechaza si lo hace).
      if (prod && m > Number(prod.saldo || 0)) throw new Error(`REGLA: el pago supera el saldo pendiente (${fmtMoney(prod.saldo)}).`);
      await pb.collection('pagos').create({ productor_id, monto: m, fecha: new Date().toISOString() });
      setOk('Pago registrado'); form.reset(); cargar();
    } catch (err) { setError(err.message || 'Error'); }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Pagos</h1>
      <p className="text-sm text-slate-500 mb-5">Un pago no puede superar el saldo pendiente del productor.</p>
      {error && <p className="mb-4 rounded-2xl bg-rose-50 text-rose-700 px-4 py-3 text-sm">{error}</p>}
      {ok && <p className="mb-4 rounded-2xl bg-emerald-50 text-emerald-700 px-4 py-3 text-sm">{ok}</p>}

      <form onSubmit={pagar} className="card p-6 mb-6 grid sm:grid-cols-3 gap-4 items-end">
        <div>
          <label className="text-xs text-slate-500">Productor (con saldo)</label>
          <select className="input" {...form.register('productor_id', { required: true })}>
            <option value="">Seleccionar…</option>
            {productores.map((p) => <option key={p.id} value={p.id}>{p.nombre} · saldo {fmtMoney(p.saldo)}</option>)}
          </select>
        </div>
        <div><label className="text-xs text-slate-500">Monto (S/)</label><input type="number" step="0.01" className="input" {...form.register('monto', { required: true })} /></div>
        <button className="btn-acento">Registrar pago</button>
      </form>

      <div className="card p-6">
        <h2 className="font-semibold mb-4">Historial de pagos</h2>
        <div className="space-y-3">
          {pagos.map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-sm">
              <div className="h-9 w-9 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 font-bold">S/</div>
              <div>
                <p className="font-medium">{p.expand?.productor_id?.nombre || p.productor_id}</p>
                <p className="text-xs text-slate-400">{fmtFecha(p.fecha)}</p>
              </div>
              <span className="ml-auto font-bold text-emerald-700">{fmtMoney(p.monto)}</span>
            </div>
          ))}
          {pagos.length === 0 && <p className="text-sm text-slate-400">Sin pagos registrados.</p>}
        </div>
      </div>
    </div>
  );
}
