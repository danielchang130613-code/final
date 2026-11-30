// Utilidades de negocio espejo (el servidor es la autoridad final).
export const FACTOR_CALIDAD = { A: 1.0, B: 0.7, C: 0.4 };
export const ESTADOS = ['anunciado', 'recibido', 'en_control', 'aceptado', 'rechazado', 'cancelado'];
export const ETIQUETA_ESTADO = {
  anunciado: 'Anunciado', recibido: 'Recibido', en_control: 'En control',
  aceptado: 'Aceptado', rechazado: 'Rechazado', cancelado: 'Cancelado',
};
// REGLA: siguiente acción permitida según el ciclo de vida.
export const SIGUIENTE = {
  anunciado: [{ estado: 'recibido', label: 'Recibir' }, { estado: 'cancelado', label: 'Cancelar' }],
  recibido: [{ estado: 'en_control', label: 'Pasar a control' }],
  en_control: [{ estado: 'aceptado', label: 'Aceptar' }, { estado: 'rechazado', label: 'Rechazar' }],
  aceptado: [], rechazado: [], cancelado: [],
};

export const fmtKg = (n) => `${Number(n || 0).toLocaleString('es', { maximumFractionDigits: 1 })} kg`;
export const fmtMoney = (n) => `S/ ${Number(n || 0).toLocaleString('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtFecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

// REGLA: Valor del lote = peso_neto * precio_kilo_congelado * factor(calidad)
export const valorLote = (l) => Number(l.peso_neto || 0) * Number(l.precio_kilo_congelado || 0) * (FACTOR_CALIDAD[l.calidad] || 0);

// REGLA: Existencia = peso_neto - sum(despachos)
export const existencia = (lote, despachos) =>
  Number(lote.peso_neto || 0) - despachos.filter((d) => d.lote_id === lote.id).reduce((s, d) => s + Number(d.cantidad_kilos || 0), 0);

// REGLA: Vencimiento = fecha_recepcion + vida_util_dias
export function vencimiento(lote, producto) {
  if (!lote.fecha_recepcion || !producto) return null;
  const f = new Date(lote.fecha_recepcion);
  f.setDate(f.getDate() + Number(producto.vida_util_dias || 0));
  return f;
}
export const vencido = (lote, producto) => { const v = vencimiento(lote, producto); return v ? v < new Date() : false; };
