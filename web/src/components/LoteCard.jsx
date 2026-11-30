import StatusBadge from './StatusBadge';
import { fmtKg, fmtFecha, valorLote, fmtMoney, vencimiento, vencido } from '../lib/utils';

// Fila tipo "card row": tarjeta blanca flotante, logo a la izquierda,
// detalles al centro, acción a la derecha (como la referencia).
export default function LoteCard({ lote, producto, productor, onAccion, onVer }) {
  const v = vencimiento(lote, producto);
  const esVenc = vencido(lote, producto);
  return (
    <div className="card-row">
      <div className="flex items-center gap-4 min-w-[220px]">
        <div className="h-12 w-12 rounded-2xl bg-rosa/60 flex items-center justify-center text-xl">
          {producto?.nombre?.[0] || '🌾'}
        </div>
        <div>
          <p className="font-semibold text-slate-800">{producto?.nombre || 'Producto'}</p>
          <p className="text-xs text-slate-500">{lote.codigo} · {productor?.nombre || ''}</p>
        </div>
      </div>
      <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
        <div><p className="text-xs text-slate-400">Estimado</p><p className="font-medium">{fmtKg(lote.cantidad_estimada)}</p></div>
        <div><p className="text-xs text-slate-400">Neto</p><p className="font-medium">{lote.peso_neto ? fmtKg(lote.peso_neto) : '—'}</p></div>
        <div><p className="text-xs text-slate-400">Recepción</p><p className="font-medium">{fmtFecha(lote.fecha_recepcion)}</p></div>
        <div>
          <p className="text-xs text-slate-400">Vence</p>
          <p className={`font-medium ${esVenc ? 'text-rose-600' : ''}`}>{v ? fmtFecha(v.toISOString()) : '—'}{esVenc ? ' ⚠' : ''}</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        {lote.estado === 'aceptado' && <span className="text-sm font-semibold text-emerald-700">{fmtMoney(valorLote(lote))}</span>}
        <StatusBadge estado={lote.estado} />
        <button className="btn-acento !px-4 !py-2" onClick={() => onVer?.(lote)}>Ver detalle</button>
        {onAccion && (
          <button className="btn-ghost !px-4 !py-2"
            onClick={() => (typeof onAccion === 'function' ? onAccion(lote) : onAccion.fn?.())}>
            {typeof onAccion === 'function' ? 'Acción' : onAccion.label}
          </button>
        )}
      </div>
    </div>
  );
}
