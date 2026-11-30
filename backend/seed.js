// seed.js — Datos de prueba AgroAcopio (Node 18+, fetch global)
// Uso (Windows PowerShell):
//   1) pocketbase.exe serve            (en otra terminal)
//   2) node seed.js
// Variables opcionales:
//   PB_URL=http://localhost:8090
//   PB_SUPERUSER_EMAIL / PB_SUPERUSER_PASSWORD  -> si se dan, intenta crear
//   las colecciones vía API antes de sembrar (requiere superusuario).
//   Si las colecciones ya existen (importadas desde collections.json en el
//   Admin UI), el seed solo siembra datos.
//
// REGLA: los lotes se crean en `anunciado` y se TRANSICIONAN paso a paso
// (anunciado -> recibido -> en_control -> aceptado/rechazado) para respetar
// el ciclo de vida y generar los `eventos` automáticamente vía hooks.

const PB_URL = process.env.PB_URL || "http://localhost:8090";
const diasAtras = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); };
const diasAdelante = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString(); };

async function api(path, { method = "GET", body, token } = {}) {
  const res = await fetch(PB_URL + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text}`);
  return data;
}

async function crearColeccionesSiFaltan() {
  const email = process.env.PB_SUPERUSER_EMAIL, pass = process.env.PB_SUPERUSER_PASSWORD;
  if (!email || !pass) {
    console.log("ℹ️  Sin PB_SUPERUSER_*: se asume que las colecciones ya existen (importa collections.json en el Admin UI).");
    return;
  }
  const auth = await api("/api/collections/_superusers/auth-with-password", { method: "POST", body: { identity: email, password: pass } });
  const token = auth.token;
  const fs = await import("fs");
  const defs = JSON.parse(fs.readFileSync(new URL("./collections.json", import.meta.url), "utf8"));
  for (const c of defs.collections) {
    try { await api(`/api/collections/${c.name}`, { token }); console.log("  colección existe:", c.name); }
    catch {
      // Las relations necesitan collectionId reales: resolvemos por nombre.
      const fields = [];
      for (const f of c.fields) {
        if (f.type === "relation") {
          const target = await api(`/api/collections/${f.collectionId}`, { token });
          fields.push({ ...f, collectionId: target.id });
        } else fields.push(f);
      }
      await api("/api/collections", { method: "POST", token, body: { name: c.name, type: "base", listRule: c.listRule, viewRule: c.viewRule, createRule: c.createRule, updateRule: c.updateRule, deleteRule: c.deleteRule, fields, indexes: c.indexes || [] } });
      console.log("  colección creada:", c.name);
    }
  }
}

async function transicionar(loteId, estado, extra = {}) {
  return api(`/api/collections/lotes/records/${loteId}`, { method: "PATCH", body: { estado, ...extra } });
}

async function main() {
  console.log("🌱 AgroAcopio seed ->", PB_URL);
  await api("/api/health");
  await crearColeccionesSiFaltan();

  // --- 4 productos ---
  const productos = [];
  for (const p of [
    { nombre: "Papa", precio_kilo: 2.5, vida_util_dias: 30 },
    { nombre: "Tomate", precio_kilo: 4.0, vida_util_dias: 10 },
    { nombre: "Cebolla", precio_kilo: 1.8, vida_util_dias: 45 },
    { nombre: "Zanahoria", precio_kilo: 3.2, vida_util_dias: 20 },
  ]) productos.push(await api("/api/collections/productos/records", { method: "POST", body: p }));
  const [papa, tomate, cebolla, zanahoria] = productos;
  console.log("✔ 4 productos");

  // --- 6 productores (el último SIN lotes) ---
  const productores = [];
  const nombres = ["Ana Torres", "Bruno Díaz", "Carla Vega", "Diego Ríos", "Elena Paz", "Fabián Soto"];
  for (let i = 0; i < 6; i++) {
    productores.push(await api("/api/collections/productores/records", {
      method: "POST", body: { nombre: nombres[i], telefono: `9000000${i + 1}` },
    }));
  }
  const [ana, bruno, carla, diego, elena, fabian] = productores;
  console.log("✔ 6 productores (Fabián Soto sin lotes)");

  // --- 3 puntos de venta ---
  const puntos = [];
  for (const pv of [
    { nombre: "Mercado Central", direccion: "Av. Principal 123" },
    { nombre: "Minimarket La Vega", direccion: "Calle Comercio 45" },
    { nombre: "Supermercado Andina", direccion: "Jr. Los Pinos 78" },
  ]) puntos.push(await api("/api/collections/puntos_venta/records", { method: "POST", body: pv }));
  console.log("✔ 3 puntos de venta");

  // --- 12 lotes: todos los estados y calidades ---
  // Helper: crea anunciado y lo lleva hasta el estado destino.
  async function crearLote({ productor, producto, estimada, bruto, recipiente, calidad, motivo, recepcionDiasAtras }) {
    const lote = await api("/api/collections/lotes/records", {
      method: "POST",
      body: { productor_id: productor.id, producto_id: producto.id, cantidad_estimada: estimada, fecha_prevista: diasAdelante(3) },
    });
    return lote;
  }
  async function llevar(lote, destino, { bruto = 110, recipiente = 10, calidad = "A", motivo = "", recepcionDiasAtras = 2 } = {}) {
    let l = lote;
    if (destino === "anunciado") return l;
    l = await transicionar(l.id, "recibido", { peso_bruto: bruto, peso_recipiente: recipiente, fecha_recepcion: diasAtras(recepcionDiasAtras) });
    if (destino === "recibido") return l;
    l = await transicionar(l.id, "en_control");
    if (destino === "en_control") return l;
    if (destino === "aceptado") return transicionar(l.id, "aceptado", { calidad });
    if (destino === "rechazado") return transicionar(l.id, "rechazado", { motivo_rechazo: motivo || "Calidad insuficiente" });
    if (destino === "cancelado") return l; // cancelado solo desde anunciado (ver abajo)
    return l;
  }

  const lotes = [];
  // 1 anunciado
  lotes.push(await crearLote({ productor: ana, producto: papa, estimada: 100 }));
  // 2 recibido
  lotes.push(await llevar(await crearLote({ productor: ana, producto: tomate, estimada: 80 }), "recibido", { bruto: 85, recipiente: 5 }));
  // 3 en_control
  lotes.push(await llevar(await crearLote({ productor: bruno, producto: cebolla, estimada: 120 }), "en_control", { bruto: 125, recipiente: 5 }));
  // 4 aceptado calidad A (Ana)
  lotes.push(await llevar(await crearLote({ productor: ana, producto: papa, estimada: 100 }), "aceptado", { bruto: 110, recipiente: 10, calidad: "A" }));
  // 5 aceptado calidad B (Bruno)
  lotes.push(await llevar(await crearLote({ productor: bruno, producto: tomate, estimada: 90 }), "aceptado", { bruto: 95, recipiente: 5, calidad: "B" }));
  // 6 aceptado calidad C (Carla)
  lotes.push(await llevar(await crearLote({ productor: carla, producto: zanahoria, estimada: 70 }), "aceptado", { bruto: 75, recipiente: 5, calidad: "C" }));
  // 7 rechazado
  lotes.push(await llevar(await crearLote({ productor: diego, producto: papa, estimada: 60 }), "rechazado", { bruto: 65, recipiente: 5, motivo: "Exceso de humedad" }));
  // 8 cancelado (desde anunciado)
  const l8 = await crearLote({ productor: diego, producto: cebolla, estimada: 50 });
  lotes.push(await transicionar(l8.id, "cancelado"));
  // 9 y 10: MISMO producto (papa), vencimientos distintos -> FEFO
  //   Lote 9 recibido hace 25 días (vence en 5 días), Lote 10 recibido hace 2 días (vence en 28).
  lotes.push(await llevar(await crearLote({ productor: elena, producto: papa, estimada: 100 }), "aceptado", { bruto: 105, recipiente: 5, calidad: "A", recepcionDiasAtras: 25 }));
  lotes.push(await llevar(await crearLote({ productor: elena, producto: papa, estimada: 100 }), "aceptado", { bruto: 105, recipiente: 5, calidad: "B", recepcionDiasAtras: 2 }));
  // 11 VENCIDO: tomate (vida útil 10 días) recibido hace 20 días.
  lotes.push(await llevar(await crearLote({ productor: carla, producto: tomate, estimada: 40 }), "aceptado", { bruto: 45, recipiente: 5, calidad: "B", recepcionDiasAtras: 20 }));
  // 12 aceptado para despachos parciales + pago saldo 0 (Ana)
  lotes.push(await llevar(await crearLote({ productor: ana, producto: cebolla, estimada: 200 }), "aceptado", { bruto: 210, recipiente: 10, calidad: "A" }));
  console.log("✔ 12 lotes (todos los estados/calidades, FEFO, 1 vencido)");

  // --- Despacho parcial: lote 12 (Ana, cebolla, neto 200kg) -> 50kg ---
  // Ojo FEFO: cebolla solo tiene este lote aceptado, así que el despacho es válido.
  await api("/api/collections/despachos/records", {
    method: "POST", body: { lote_id: lotes[11].id, punto_venta_id: puntos[0].id, cantidad_kilos: 50, fecha: diasAtras(1) },
  });
  console.log("✔ despacho parcial (50/200 kg) en lote de Ana");

  // --- Pagos: Ana queda en saldo 0; Bruno con saldo pendiente ---
  // Valor lote 4 (Ana, papa A): neto 100 * 2.5 * 1.0 = 250
  // Valor lote 12 (Ana, cebolla A): neto 200 * 1.8 * 1.0 = 360 -> total Ana = 610
  await api("/api/collections/pagos/records", { method: "POST", body: { productor_id: ana.id, monto: 610, fecha: diasAtras(1) } });
  // Bruno: lote 5 (tomate B): neto 90 * 4.0 * 0.7 = 252 -> paga 100, quedan 152 pendientes.
  await api("/api/collections/pagos/records", { method: "POST", body: { productor_id: bruno.id, monto: 100, fecha: diasAtras(1) } });
  console.log("✔ pagos: Ana saldo 0, Bruno saldo pendiente (152)");

  const anaFinal = await api(`/api/collections/productores/records/${ana.id}`);
  const brunoFinal = await api(`/api/collections/productores/records/${bruno.id}`);
  console.log(`\n✅ Seed completo. Saldo Ana=${anaFinal.saldo} (esperado 0) · Saldo Bruno=${brunoFinal.saldo} (esperado 152)`);
  console.log("   Códigos de productor para el móvil/web:", productores.map(p => p.codigo).join(", "));
}

main().catch((e) => { console.error("❌", e.message); process.exit(1); });
