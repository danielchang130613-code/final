import { ETIQUETA_ESTADO } from '../lib/utils';

// Badge con bordes redondeados completos y colores suaves (pastel).
const COLORES = {
  anunciado: 'bg-amber-100 text-amber-800',
  recibido: 'bg-sky-100 text-sky-800',
  en_control: 'bg-violet-100 text-violet-800',
  aceptado: 'bg-emerald-100 text-emerald-800',
  rechazado: 'bg-rose-100 text-rose-700',
  cancelado: 'bg-slate-200 text-slate-600',
};

export default function StatusBadge({ estado }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${COLORES[estado] || COLORES.cancelado}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {ETIQUETA_ESTADO[estado] || estado}
    </span>
  );
}
