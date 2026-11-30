// main.pb.js — AgroAcopio · Hooks de negocio (PocketBase JSVM)
// ================================================================
// REGLA GENERAL: NO hay autenticación de usuarios. Todo se identifica
// por el código de productor. Por eso el SERVIDOR (estos hooks) es el
// único que hace cumplir las reglas: el cliente (web/móvil) puede
// intentar cualquier cosa, pero PocketBase rechaza lo inválido.
//
// Convención: cada bloque indica la REGLA que aplica.
// Sintaxis PocketBase JSVM: onBeforeCreateRequest(handler, "coleccion")
// onBeforeUpdateRequest / onBeforeDeleteRequest / onAfterCreateRequest /
// onAfterUpdateRequest. La escritura interna con $app.dao().saveRecord()
// NO pasa por estos hooks de request (por eso los `eventos` creados
// aquí abajo sí funcionan aunque la API pública de `eventos` esté bloqueada).

// ------------------------------------------------------------------
// Constantes de negocio
// ------------------------------------------------------------------
const TRANSICIONES = {
  // REGLA: Ciclo de vida permitido. Un lote final no cambia más.
  anunciado: ["recibido", "cancelado"],
  recibido: ["en_control"],
  en_control: ["aceptado", "rechazado"],
  aceptado: [],   // final
  rechazado: [],  // final
  cancelado: []   // final
};
const ESTADOS_FINALES = ["aceptado", "rechazado", "cancelado"];
const FACTOR_CALIDAD = { A: 1.0, B: 0.7, C: 0.4 }; // REGLA: Valor = neto * precio * factor

// ------------------------------------------------------------------
// Utilidades (solo servidor)
// ------------------------------------------------------------------
function generarCodigo(prefijo) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return prefijo + "-" + s;
}

function codigoUnico(coleccion, prefijo) {
  // REGLA: codigo autogenerado y único.
  for (let intento = 0; intento < 20; intento++) {
    const c = generarCodigo(prefijo);
    const existe = $app.dao().findRecordsByFilter(coleccion, "codigo = {:c}", "", 1, 0, { c: c });
    if (!existe || existe.length === 0) return c;
  }
  throw new Error("No se pudo generar un código único, intente de nuevo.");
}

function getRecord(coleccion, id) {
  if (!id) return null;
  try { return $app.dao().findRecordById(coleccion, id); } catch (e) { return null; }
}

function sumarDespachos(loteId) {
  // REGLA: Existencia = peso_neto - sum(despachos.cantidad_kilos)
  const ds = $app.dao().findRecordsByFilter("despachos", "lote_id = {:id}", "", 1000, 0, { id: loteId });
  let total = 0;
  (ds || []).forEach(function (d) { total += Number(d.get("cantidad_kilos") || 0); });
  return total;
}

function existenciaDe(lote) {
  return Number(lote.get("peso_neto") || 0) - sumarDespachos(lote.id);
}

function vencimientoDe(lote) {
  // REGLA: Vencimiento = fecha_recepcion + vida_util_dias del producto.
  const prod = getRecord("productos", lote.get("producto_id"));
  const fechaRecepcion = lote.get("fecha_recepcion");
  if (!prod || !fechaRecepcion) return null;
  const dias = Number(prod.get("vida_util_dias") || 0);
  const f = new Date(fechaRecepcion);
  f.setDate(f.getDate() + dias);
  return f;
}

function esVencido(lote) {
  const v = vencimientoDe(lote);
  return v ? (v.getTime() < Date.now()) : false;
}

function valorLote(lote) {
  // REGLA: Valor del lote = peso_neto * precio_kilo_congelado * factor(calidad)
  const neto = Number(lote.get("peso_neto") || 0);
  const precio = Number(lote.get("precio_kilo_congelado") || 0);
  const factor = FACTOR_CALIDAD[lote.get("calidad")] || 0;
  return neto * precio * factor;
}

function recalcularSaldo(productorId) {
  // REGLA: Saldo = sum(lotes aceptados: valor) - sum(pagos). Se recalcula
  // en el servidor cada vez que cambia un lote aceptado o se registra un pago.
  if (!productorId) return;
  const prod = getRecord("productores", productorId);
  if (!prod) return;
  const lotes = $app.dao().findRecordsByFilter(
    "lotes", "productor_id = {:id} && estado = 'aceptado'", "", 1000, 0, { id: productorId });
  let sumaLotes = 0;
  (lotes || []).forEach(function (l) { sumaLotes += valorLote(l); });
  const pagos = $app.dao().findRecordsByFilter(
    "pagos", "productor_id = {:id}", "", 1000, 0, { id: productorId });
  let sumaPagos = 0;
  (pagos || []).forEach(function (p) { sumaPagos += Number(p.get("monto") || 0); });
  prod.set("saldo", Math.round((sumaLotes - sumaPagos) * 100) / 100);
  $app.dao().saveRecord(prod);
}

function saldoPendiente(productorId) {
  const prod = getRecord("productores", productorId);
  return prod ? Number(prod.get("saldo") || 0) : 0;
}

function crearEvento(loteId, estadoAnterior, estadoNuevo) {
  // REGLA: Historial — cada cambio de estado crea un `evento` automáticamente.
  // Se escribe con dao() para saltar el bloqueo de la API pública de eventos.
  const ev = $app.dao().newRecord("eventos");
  ev.set("lote_id", loteId);
  ev.set("estado_anterior", estadoAnterior || "");
  ev.set("estado_nuevo", estadoNuevo);
  ev.set("fecha", new Date().toISOString());
  $app.dao().saveRecord(ev);
}

function validarPesos(record) {
  // REGLA: peso_neto = peso_bruto - peso_recipiente.
  // REGLA: El recipiente no puede ser mayor al bruto. Peso neto > 0.
  const bruto = record.get("peso_bruto");
  const recipiente = record.get("peso_recipiente");
  if (bruto !== null && bruto !== undefined && bruto !== "") {
    if (Number(bruto) <= 0) throw new Error("REGLA: peso_bruto debe ser mayor a 0.");
    if (recipiente !== null && recipiente !== undefined && recipiente !== "") {
      if (Number(recipiente) < 0) throw new Error("REGLA: peso_recipiente no puede ser negativo.");
      if (Number(recipiente) > Number(bruto))
        throw new Error("REGLA: peso_recipiente no puede ser mayor al peso_bruto.");
      const neto = Number(bruto) - Number(recipiente);
      if (neto <= 0) throw new Error("REGLA: peso_neto (bruto - recipiente) debe ser mayor a 0.");
      record.set("peso_neto", Math.round(neto * 100) / 100);
    }
  }
}

// ==================================================================
// PRODUCTORES
// ==================================================================
onBeforeCreateRequest((e) => {
  const r = e.record;
  // REGLA: codigo autogenerado y único.
  if (!r.get("codigo")) r.set("codigo", codigoUnico("productores", "P"));
  // REGLA: Teléfonos únicos y de 8 dígitos exactos (regex).
  const tel = String(r.get("telefono") || "");
  if (!/^\d{8}$/.test(tel)) throw new Error("REGLA: telefono debe tener exactamente 8 dígitos.");
  const dup = $app.dao().findRecordsByFilter("productores", "telefono = {:t}", "", 1, 0, { t: tel });
  if (dup && dup.length > 0) throw new Error("REGLA: telefono ya está registrado (único).");
  if (r.get("saldo") === null || r.get("saldo") === undefined || r.get("saldo") === "") r.set("saldo", 0);
}, "productores");

onBeforeUpdateRequest((e) => {
  const r = e.record;
  const tel = String(r.get("telefono") || "");
  if (!/^\d{8}$/.test(tel)) throw new Error("REGLA: telefono debe tener exactamente 8 dígitos.");
  const dup = $app.dao().findRecordsByFilter(
    "productores", "telefono = {:t} && id != {:id}", "", 1, 0, { t: tel, id: r.id });
  if (dup && dup.length > 0) throw new Error("REGLA: telefono ya está registrado (único).");
  // REGLA: el saldo es calculado por el servidor, no lo edita el cliente.
  const original = getRecord("productores", r.id);
  if (original) r.set("saldo", original.get("saldo"));
}, "productores");

onBeforeDeleteRequest((e) => {
  // REGLA: Borrado prohibido si tiene registros asociados.
  const lotes = $app.dao().findRecordsByFilter("lotes", "productor_id = {:id}", "", 1, 0, { id: e.record.id });
  const pagos = $app.dao().findRecordsByFilter("pagos", "productor_id = {:id}", "", 1, 0, { id: e.record.id });
  if ((lotes && lotes.length > 0) || (pagos && pagos.length > 0))
    throw new Error("REGLA: no se puede borrar un productor con lotes o pagos asociados.");
}, "productores");

// ==================================================================
// PRODUCTOS / PUNTOS DE VENTA (borrado protegido si están en uso)
// ==================================================================
onBeforeDeleteRequest((e) => {
  const lotes = $app.dao().findRecordsByFilter("lotes", "producto_id = {:id}", "", 1, 0, { id: e.record.id });
  if (lotes && lotes.length > 0) throw new Error("REGLA: no se puede borrar un producto con lotes asociados.");
}, "productos");

onBeforeDeleteRequest((e) => {
  const ds = $app.dao().findRecordsByFilter("despachos", "punto_venta_id = {:id}", "", 1, 0, { id: e.record.id });
  if (ds && ds.length > 0) throw new Error("REGLA: no se puede borrar un punto de venta con despachos asociados.");
}, "puntos_venta");

// ==================================================================
// LOTES
// ==================================================================
onBeforeCreateRequest((e) => {
  const r = e.record;
  // REGLA: codigo autogenerado y único.
  if (!r.get("codigo")) r.set("codigo", codigoUnico("lotes", "L"));
  // REGLA: un lote nuevo siempre nace en `anunciado`.
  r.set("estado", "anunciado");
  if (Number(r.get("cantidad_estimada") || 0) <= 0)
    throw new Error("REGLA: cantidad_estimada debe ser mayor a 0.");
  if (!getRecord("productores", r.get("productor_id")))
    throw new Error("REGLA: productor_id no existe.");
  if (!getRecord("productos", r.get("producto_id")))
    throw new Error("REGLA: producto_id no existe.");
  // REGLA: fotos máximo 3 (además del límite de la colección).
  const fotos = r.get("fotos") || [];
  if (fotos.length > 3) throw new Error("REGLA: fotos máximo 3 por lote.");
  validarPesos(r);
  // REGLA: calidad/precio solo se asignan al pasar a aceptado (no al crear).
  r.set("calidad", "");
  r.set("precio_kilo_congelado", 0);
}, "lotes");

onBeforeUpdateRequest((e) => {
  const r = e.record;
  const original = getRecord("lotes", r.id);
  if (!original) throw new Error("Lote no encontrado.");
  const anterior = original.get("estado");
  const nuevo = r.get("estado");

  // REGLA: Ciclo de vida — solo transiciones permitidas; un final no cambia.
  if (nuevo !== anterior) {
    const permitidas = TRANSICIONES[anterior] || [];
    if (!permitidas.includes(nuevo))
      throw new Error("REGLA: transición no permitida: " + anterior + " -> " + nuevo + ".");
  }

  // REGLA: Pesos se congelan al pasar a `recibido` (no se editan después).
  const yaRecibido = ["recibido", "en_control", "aceptado", "rechazado"].includes(anterior);
  if (yaRecibido) {
    r.set("peso_bruto", original.get("peso_bruto"));
    r.set("peso_recipiente", original.get("peso_recipiente"));
    r.set("peso_neto", original.get("peso_neto"));
    r.set("fecha_recepcion", original.get("fecha_recepcion"));
  }

  // REGLA: Al pasar a `recibido` se exigen bruto/recipiente, se calcula el
  // neto y se congela fecha_recepcion (base del vencimiento FEFO).
  if (anterior === "anunciado" && nuevo === "recibido") {
    if (Number(r.get("peso_bruto") || 0) <= 0 || Number(r.get("peso_recipiente") || 0) < 0)
      throw new Error("REGLA: para recibir se requieren peso_bruto y peso_recipiente.");
    validarPesos(r);
    if (!r.get("fecha_recepcion")) r.set("fecha_recepcion", new Date().toISOString());
  }

  // REGLA: Calidad y precio se asignan al pasar a `aceptado`; el precio se
  // copia del producto y se congela. Después no se pueden cambiar.
  if (anterior === "en_control" && nuevo === "aceptado") {
    const calidad = r.get("calidad");
    if (!["A", "B", "C"].includes(calidad))
      throw new Error("REGLA: calidad debe ser A, B o C al aceptar el lote.");
    const prod = getRecord("productos", r.get("producto_id"));
    if (!prod) throw new Error("REGLA: producto no encontrado.");
    r.set("precio_kilo_congelado", Number(prod.get("precio_kilo")));
  }
  if (anterior === "aceptado") {
    r.set("calidad", original.get("calidad"));
    r.set("precio_kilo_congelado", original.get("precio_kilo_congelado"));
  }

  // REGLA: Al rechazar se exige motivo_rechazo.
  if (nuevo === "rechazado" && !String(r.get("motivo_rechazo") || "").trim())
    throw new Error("REGLA: motivo_rechazo es obligatorio al rechazar.");

  const fotos = r.get("fotos") || [];
  if (fotos.length > 3) throw new Error("REGLA: fotos máximo 3 por lote.");
  if (nuevo === anterior) validarPesos(r);
}, "lotes");

// REGLA: Historial — cada cambio de estado crea un `evento` automáticamente.
onAfterUpdateRequest((e) => {
  const original = e.record; // estado ya actualizado; comparamos con el evento previo
  const eventos = $app.dao().findRecordsByFilter(
    "eventos", "lote_id = {:id}", "-fecha", 1, 0, { id: original.id });
  const ultimo = eventos && eventos.length > 0 ? eventos[0].get("estado_nuevo") : null;
  if (ultimo !== original.get("estado")) {
    crearEvento(original.id, ultimo || "", original.get("estado"));
  }
  // REGLA: si el lote quedó aceptado, el saldo del productor se recalcula.
  if (original.get("estado") === "aceptado") recalcularSaldo(original.get("productor_id"));
}, "lotes");

onAfterCreateRequest((e) => {
  // REGLA: el nacimiento en `anunciado` también queda en el historial.
  crearEvento(e.record.id, "", "anunciado");
}, "lotes");

onBeforeDeleteRequest((e) => {
  // REGLA: Borrado prohibido de lotes con registros asociados.
  const ds = $app.dao().findRecordsByFilter("despachos", "lote_id = {:id}", "", 1, 0, { id: e.record.id });
  const ev = $app.dao().findRecordsByFilter("eventos", "lote_id = {:id}", "", 1, 0, { id: e.record.id });
  if ((ds && ds.length > 0) || (ev && ev.length > 0))
    throw new Error("REGLA: no se puede borrar un lote con despachos o eventos asociados.");
}, "lotes");

// ==================================================================
// DESPACHOS (Inventario + FEFO)
// ==================================================================
onBeforeCreateRequest((e) => {
  const r = e.record;
  const lote = getRecord("lotes", r.get("lote_id"));
  if (!lote) throw new Error("REGLA: lote_id no existe.");
  if (!getRecord("puntos_venta", r.get("punto_venta_id")))
    throw new Error("REGLA: punto_venta_id no existe.");
  // REGLA: solo se despacha de lotes aceptados.
  if (lote.get("estado") !== "aceptado")
    throw new Error("REGLA: solo se puede despachar de un lote aceptado.");
  // REGLA: No despachar vencidos (vencimiento = fecha_recepcion + vida_util).
  if (esVencido(lote)) throw new Error("REGLA: no se puede despachar un lote vencido.");
  const kilos = Number(r.get("cantidad_kilos") || 0);
  if (kilos <= 0) throw new Error("REGLA: cantidad_kilos debe ser mayor a 0.");
  // REGLA: No despachar más de lo que hay (existencia = neto - despachos).
  const existencia = existenciaDe(lote);
  if (kilos > existencia)
    throw new Error("REGLA: cantidad_kilos supera la existencia (" + existencia + " kg).");
  // REGLA FEFO: No despachar si hay otro lote del mismo producto aceptado
  // con vencimiento anterior y existencia > 0 (primero en vencer, primero en salir).
  const otros = $app.dao().findRecordsByFilter(
    "lotes",
    "producto_id = {:p} && estado = 'aceptado' && id != {:id}",
    "", 1000, 0, { p: lote.get("producto_id"), id: lote.id });
  const miVenc = vencimientoDe(lote);
  (otros || []).forEach(function (otro) {
    const vOtro = vencimientoDe(otro);
    if (vOtro && miVenc && vOtro.getTime() < miVenc.getTime() && existenciaDe(otro) > 0) {
      throw new Error("REGLA FEFO: existe otro lote del mismo producto que vence antes (" +
        vOtro.toISOString().slice(0, 10) + "). Despache ese primero.");
    }
  });
}, "despachos");

onBeforeUpdateRequest((e) => {
  // REGLA: un despacho registrado no se edita (corrige con un nuevo despacho).
  throw new Error("REGLA: los despachos no se pueden editar.");
}, "despachos");

onBeforeDeleteRequest((e) => {
  // REGLA: Borrado prohibido de despachos.
  throw new Error("REGLA: no se pueden borrar despachos.");
}, "despachos");

// ==================================================================
// PAGOS
// ==================================================================
onBeforeCreateRequest((e) => {
  const r = e.record;
  if (!getRecord("productores", r.get("productor_id")))
    throw new Error("REGLA: productor_id no existe.");
  const monto = Number(r.get("monto") || 0);
  if (monto <= 0) throw new Error("REGLA: monto debe ser mayor a 0.");
  // REGLA: Un pago no puede superar el saldo pendiente
  // (suma de lotes aceptados - suma de pagos).
  const pendiente = saldoPendiente(r.get("productor_id"));
  if (monto > pendiente)
    throw new Error("REGLA: el pago (" + monto + ") supera el saldo pendiente (" + pendiente + ").");
  if (!r.get("fecha")) r.set("fecha", new Date().toISOString());
}, "pagos");

onAfterCreateRequest((e) => {
  // REGLA: tras cada pago el saldo se recalcula en el servidor.
  recalcularSaldo(e.record.get("productor_id"));
}, "pagos");

onBeforeUpdateRequest((e) => {
  throw new Error("REGLA: los pagos no se pueden editar.");
}, "pagos");

onBeforeDeleteRequest((e) => {
  // REGLA: Borrado prohibido de pagos.
  throw new Error("REGLA: no se pueden borrar pagos.");
}, "pagos");

// ==================================================================
// EVENTOS — SOLO el servidor puede escribirlos
// ==================================================================
onBeforeCreateRequest((e) => {
  // REGLA: la API pública no puede crear eventos; los crea el hook de lotes.
  // Excepción: el superusuario (seed/admin) sí puede, para datos de prueba.
  let esSuper = false;
  try { esSuper = e.authRecord && e.authRecord.collection().name === "_superusers"; } catch (err) {}
  if (!esSuper) throw new Error("REGLA: eventos solo los puede escribir el servidor.");
}, "eventos");

onBeforeUpdateRequest((e) => {
  throw new Error("REGLA: eventos solo los puede escribir el servidor.");
}, "eventos");

onBeforeDeleteRequest((e) => {
  // REGLA: Borrado prohibido de eventos (historial inmutable).
  throw new Error("REGLA: no se pueden borrar eventos.");
}, "eventos");
