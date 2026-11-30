import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { pb } from '../lib/pocketbase';
import { ESTADOS, ETIQUETA_ESTADO, SIGUIENTE } from '../lib/utils';
import LoteCard from '../components/LoteCard';
import StatusBadge from '../components/StatusBadge';

// Validación con zod (espejo de las reglas del servidor).
const esquemaPeso = z.object({
  peso_bruto: z.coerce.number().positive('Debe ser > 0'),
  peso_recipiente: z.coerce.number().min(0),
}).refine((d) => d.peso_recipiente <= d.peso_bruto, { message: 'REGLA: recipiente no puede superar al bruto', path: ['peso_recipiente'] });

export default function Lotes() {
  const [lotes, setLotes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [productores, setProductores] = useState([]);
  const [filtro, setFiltro] = useState('todos');
  const [modal, setModal] = useState(null); // { lote, accion }
  const [detalle, setDetalle] = useState(null);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [mostrarForm, setMostrarForm] = useState(false);
  const form = useForm({ defaultValues: { peso_bruto: '', peso_recipiente: '', calidad: 'A', motivo_rechazo: '' } });
  const formNuevo = useForm({ defaultValues: { productor_id: '', producto_id: '', cantidad_estimada: '', fecha_prevista: '' } });

  const cargar = () => Promise.all([
    pb.collection('lotes').getFullList({ sort: '-created', expand: 'productor_id,producto_id' }),
    pb.collection('productos').getFullList(),
    pb.collection('productores').getFullList({ sort: 'nombre' }),
  ]).then(([l, pr, pd]) => { setLotes(l); setProductos(pr); setProductores(pd); }).catch(() => {});

  useEffect(() => {
    cargar();
    // Tiempo real: pb.collection('lotes').subscribe('*', ...)
    const unsub = pb.collection('lotes').subscribe('*', cargar);
    return () => unsub.then((f) => f());
  }, []);

  const prodMap = useMemo(() => Object.fromEntries(productos.map((p) => [p.id, p])), [productos]);
  const prodMap2 = useMemo(() => Object.fromEntries(productores.map((p) => [p.id, p])), [productores]);

  const filtrados = lotes.filter((l) => filtro === 'todos' || l.estado === filtro);

  async function ejecutarAccion() {
    setError(''); setOk('');
    const { lote, accion } = modal;
    try {
      const datos = form.getValues();
      if (accion.estado === 'recibido') {
        const r = esquemaPeso.safeParse(datos);
        if (!r.success) throw new Error(r.error.issues[0].message);
        // REGLA: al recibir se congelan pesos y fecha_recepcion (lo hace el servidor).
        await pb.collection('lotes').update(lote.id, { estado: 'recibido', peso_bruto: datos.peso_bruto, peso_recipiente: datos.peso_recipiente });
      } else if (accion.estado === 'aceptado') {
        // REGLA: calidad se asigna al aceptar; el precio lo congela el servidor.
        await pb.collection('lotes').update(lote.id, { estado: 'aceptado', calidad: datos.calidad });
      } else if (accion.estado === 'rechazado') {
        if (!String(datos.motivo_rechazo || '').trim()) throw new Error('REGLA: motivo_rechazo obligatorio.');
        await pb.collection('lotes').update(lote.id, { estado: 'rechazado', motivo_rechazo: datos.motivo_rechazo });
      } else {
        await pb.collection('lotes').update(lote.id, { estado: accion.estado });
      }
      setOk(`Lote ${lote.codigo} -> ${ETIQUETA_ESTADO[accion.estado]}`);
      setModal(null); cargar();
    } catch (e) { setError(e.message || 'Error al actualizar'); }
  }

  async function crearLote(e) {
    e.preventDefault(); setError(''); setOk('');
    try {
      const d = formNuevo.getValues();
      if (Number(d.cantidad_estimada) <= 0) throw new Error('REGLA: cantidad_estimada debe ser > 0.');
      // REGLA: el lote nace en `anunciado` (el servidor lo fuerza).
      await pb.collection('lotes').create({ productor_id: d.productor_id, producto_id: d.producto_id, cantidad_estimada: Number(d.cantidad_estimada), fecha_prevista: d.fecha_prevista || undefined });
      setOk('Lote anunciado correctamente'); setMostrarForm(false); formNuevo.reset(); cargar();
    } catch (err) { setError(err.message || 'Error al crear'); }
  }

  async function verDetalle(lote) {
    try {
      const eventos = await pb.collection('eventos').getFullList({ filter: `lote_id = "${lote.id}"`, sort: 'fecha' });
      setDetalle({ lote, eventos });
    } catch { setDetalle({ lote, eventos: [] }); }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Lotes</h1>
          <p className="text-sm text-slate-500">Actualización en tiempo real</p>
        </div>
        <button className="btn-acento" onClick={() => setMostrarForm(!mostrarForm)}>+ Anunciar lote</button>
      </div>

      {error && <p className="mb-4 rounded-2xl bg-rose-50 text-rose-700 px-4 py-3 text-sm">{error}</p>}
      {ok && <p className="mb-4 rounded-2xl bg-emerald-50 text-emerald-700 px-4 py-3 text-sm">{ok}</p>}

      {mostrarForm && (
        <form onSubmit={crearLote} className="card p-6 mb-6 grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-slate-500">Productor</label>
            <select className="input" {...formNuevo.register('productor_id', { required: true })}>
              <option value="">Seleccionar…</option>
              {productores.map((p) => <option key={p.id} value={p.id}>{p.nombre} ({p.codigo})</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Producto</label>
            <select className="input" {...formNuevo.register('producto_id', { required: true })}>
              <option value="">Seleccionar…</option>
              {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre} — S/ {p.precio_kilo}/kg</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Cantidad estimada (kg)</label>
            <input type="number" step="0.1" className="input" {...formNuevo.register('cantidad_estimada', { required: true })} />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Fecha prevista</label>
            <input type="date" className="input" {...formNuevo.register('fecha_prevista')} />
          </div>
          <div className="sm:col-span-2 flex gap-3">
            <button type="submit" className="btn-acento">Anunciar</button>
            <button type="button" className="btn-ghost" onClick={() => setMostrarForm(false)}>Cancelar</button>
          </div>
        </form>
      )}

      {/* Filtros tipo píldora (como "One Way / Round Trip" de la referencia) */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
        <button className={`pill ${filtro === 'todos' ? 'bg-tinta text-white border-tinta' : 'bg-white text-slate-600 border-slate-200'}`} onClick={() => setFiltro('todos')}>Todos</button>
        {ESTADOS.map((e) => (
          <button key={e} className={`pill ${filtro === e ? 'bg-tinta text-white border-tinta' : 'bg-white text-slate-600 border-slate-200'}`} onClick={() => setFiltro(e)}>{ETIQUETA_ESTADO[e]}</button>
        ))}
      </div>

      {filtrados.map((l) => {
        const siguiente = SIGUIENTE[l.estado]?.[0];
        return (
          <LoteCard key={l.id} lote={l} producto={l.expand?.producto_id || prodMap[l.producto_id]} productor={l.expand?.productor_id || prodMap2[l.productor_id]}
            onVer={verDetalle} onAccion={siguiente ? { label: siguiente.label, fn: () => setModal({ lote: l, accion: siguiente }) } : null} />
        );
      })}
      {filtrados.length === 0 && <p className="text-sm text-slate-400">No hay lotes con este filtro.</p>}

      {/* Modal de transición */}
      {modal && (
        <div className="fixed inset-0 bg-slate-900/40 flex items-end sm:items-center justify-center p-4 z-20">
          <div className="card p-6 w-full max-w-md">
            <h3 className="font-bold text-lg mb-1">{modal.accion.label} · {modal.lote.codigo}</h3>
            <p className="text-sm text-slate-500 mb-4">De <StatusBadge estado={modal.lote.estado} /> a <StatusBadge estado={modal.accion.estado} /></p>
            {modal.accion.estado === 'recibido' && (
              <div className="space-y-3">
                <div><label className="text-xs text-slate-500">Peso bruto (kg)</label><input type="number" step="0.1" className="input" {...form.register('peso_bruto')} /></div>
                <div><label className="text-xs text-slate-500">Peso recipiente (kg)</label><input type="number" step="0.1" className="input" {...form.register('peso_recipiente')} /></div>
                <p className="text-xs text-slate-400">REGLA: neto = bruto − recipiente &gt; 0. Se congela al recibir.</p>
              </div>
            )}
            {modal.accion.estado === 'aceptado' && (
              <div><label className="text-xs text-slate-500">Calidad (A=100% · B=70% · C=40%)</label>
                <select className="input" {...form.register('calidad')}><option>A</option><option>B</option><option>C</option></select></div>
            )}
            {modal.accion.estado === 'rechazado' && (
              <div><label className="text-xs text-slate-500">Motivo de rechazo</label><input className="input" {...form.register('motivo_rechazo')} /></div>
            )}
            <div className="flex gap-3 mt-5">
              <button className="btn-acento flex-1" onClick={ejecutarAccion}>Confirmar</button>
              <button className="btn-ghost" onClick={() => setModal(null)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {/* Detalle con historial de eventos */}
      {detalle && (
        <div className="fixed inset-0 bg-slate-900/40 flex items-end sm:items-center justify-center p-4 z-20">
          <div className="card p-6 w-full max-w-lg max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">Detalle · {detalle.lote.codigo}</h3>
              <button className="btn-ghost !px-3 !py-1" onClick={() => setDetalle(null)}>✕</button>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm mb-5">
              <div><dt className="text-slate-400 text-xs">Estado</dt><dd><StatusBadge estado={detalle.lote.estado} /></dd></div>
              <div><dt className="text-slate-400 text-xs">Neto</dt><dd>{detalle.lote.peso_neto || '—'} kg</dd></div>
              <div><dt className="text-slate-400 text-xs">Calidad</dt><dd>{detalle.lote.calidad || '—'}</dd></div>
              <div><dt className="text-slate-400 text-xs">Precio congelado</dt><dd>{detalle.lote.precio_kilo_congelado || '—'}</dd></div>
              {detalle.lote.motivo_rechazo && <div className="col-span-2"><dt className="text-slate-400 text-xs">Motivo rechazo</dt><dd>{detalle.lote.motivo_rechazo}</dd></div>}
            </dl>
            <h4 className="font-semibold text-sm mb-2">Historial (eventos)</h4>
            <ul className="space-y-2">
              {detalle.eventos.map((ev) => (
                <li key={ev.id} className="flex items-center gap-2 text-sm rounded-2xl bg-gray-50 px-3 py-2">
                  <span>{ev.estado_anterior || '—'} → <b>{ev.estado_nuevo}</b></span>
                  <span className="ml-auto text-xs text-slate-400">{new Date(ev.fecha).toLocaleString('es')}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
