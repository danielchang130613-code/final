import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { pb } from '../lib/pocketbase';
import { fmtMoney } from '../lib/utils';

export default function Productores() {
  const [lista, setLista] = useState([]);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const form = useForm({ defaultValues: { nombre: '', telefono: '' } });

  const cargar = () => pb.collection('productores').getFullList({ sort: 'nombre' }).then(setLista).catch(() => {});
  useEffect(() => { cargar(); }, []);

  async function crear(e) {
    e.preventDefault(); setError(''); setOk('');
    try {
      const { nombre, telefono } = form.getValues();
      // REGLA: teléfono único de 8 dígitos (el servidor lo valida con regex).
      if (!/^\d{8}$/.test(String(telefono))) throw new Error('REGLA: telefono debe tener exactamente 8 dígitos.');
      const p = await pb.collection('productores').create({ nombre, telefono });
      setOk(`Productor creado con código ${p.codigo}`); form.reset(); cargar();
    } catch (err) { setError(err.message || 'Error'); }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Productores</h1>
      <p className="text-sm text-slate-500 mb-5">El saldo es calculado por el servidor (lotes aceptados − pagos).</p>
      {error && <p className="mb-4 rounded-2xl bg-rose-50 text-rose-700 px-4 py-3 text-sm">{error}</p>}
      {ok && <p className="mb-4 rounded-2xl bg-emerald-50 text-emerald-700 px-4 py-3 text-sm">{ok}</p>}

      <form onSubmit={crear} className="card p-6 mb-6 grid sm:grid-cols-3 gap-4 items-end">
        <div><label className="text-xs text-slate-500">Nombre</label><input className="input" {...form.register('nombre', { required: true })} /></div>
        <div><label className="text-xs text-slate-500">Teléfono (8 dígitos)</label><input className="input" inputMode="numeric" {...form.register('telefono', { required: true })} /></div>
        <button className="btn-acento">+ Crear productor</button>
      </form>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {lista.map((p) => (
          <div key={p.id} className="card p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="h-11 w-11 rounded-full bg-rosa flex items-center justify-center font-bold text-vino">{p.nombre?.[0]}</div>
              <div>
                <p className="font-semibold">{p.nombre}</p>
                <p className="text-xs text-slate-500">{p.codigo} · {p.telefono}</p>
              </div>
            </div>
            <p className="text-xs text-slate-400">Saldo pendiente</p>
            <p className={`text-xl font-bold ${Number(p.saldo) > 0 ? 'text-emerald-700' : 'text-slate-500'}`}>{fmtMoney(p.saldo)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
