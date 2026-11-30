# AgroAcopio

Sistema de acopio agrícola en un solo repositorio: **backend PocketBase** (Node.js),
**web React + Vite + TailwindCSS** y **móvil Flutter (Android)**.

> ⚠️ **Nota de seguridad:** NO hay autenticación real de usuarios. El "login" es
> ingresar el **código de productor** (ej. `P-AB12CD`), que funciona como una
> barrera mínima de identificación. Cualquiera que conozca un código puede ver
> y operar los datos de ese productor. Para producción real se recomienda
> agregar autenticación (colección `auth` de PocketBase o similar). Todas las
> reglas de negocio se hacen cumplir en el **servidor** (`pb_hooks`), no en el cliente.

## Estructura

```
/
├── backend/       PocketBase (pb_hooks, pb_data, pocketbase.exe, seed.js)
├── web/           React + Vite + TailwindCSS
├── mobile/        Flutter (Android)
└── README.md
```

## Requisitos (Windows 11)

- **PocketBase**: descargar `pocketbase.exe` desde github.com/pocketbase/pocketbase
  y colocarlo en `backend/`.
- **Node.js 18+** (para la web y el seed).
- **Flutter 3.x** + **JDK 17** (requerido por Gradle/Android) + Android Studio / SDK.
- **Visual Studio Code** (IDE recomendado).

## 1) Backend — PocketBase

```powershell
cd backend
# 1. Coloca pocketbase.exe en esta carpeta (descarga oficial).
# 2. Importa las colecciones: abre http://localhost:8090/_/ (crea el superusuario
#    la primera vez) -> Settings -> Import collections -> pega el contenido de
#    collections.json. (Alternativa: define PB_SUPERUSER_EMAIL/PASSWORD y el
#    seed las crea vía API.)
# 3. Arranca el servidor:
.\pocketbase.exe serve
```

En otra terminal, siembra los datos de prueba:

```powershell
cd backend
node seed.js
# Opcional: PB_URL=http://localhost:8090
```

El seed crea **4 productos, 6 productores** (1 sin lotes), **3 puntos de venta**,
**12 lotes** (todos los estados y calidades A/B/C, 2 lotes del mismo producto con
vencimientos distintos para FEFO, 1 lote vencido, 1 con despacho parcial) y pagos
que dejan a **1 productor en saldo 0** y a **otro con saldo pendiente**.
Las fechas se calculan desde `new Date()`.

### Reglas de negocio (en `backend/pb_hooks/main.pb.js`)

| Regla | Dónde se aplica |
|---|---|
| Ciclo de vida: `anunciado → recibido → en_control → aceptado/rechazado`, `anunciado → cancelado`. Un final no cambia. | Hook `lotes` update |
| Cada cambio de estado crea un `evento` automáticamente. Solo el servidor escribe `eventos`. | Hook `lotes` after-update + bloqueo API `eventos` |
| `peso_neto = bruto − recipiente`; recipiente ≤ bruto; neto > 0. Se congelan al pasar a `recibido`. | `validarPesos()` + hook update |
| Calidad (A/B/C) y precio se asignan al pasar a `aceptado`; el precio se copia del producto y se congela. Valor = neto × precio × factor (A=1.0, B=0.7, C=0.4). | Hook update + `recalcularSaldo()` |
| Existencia = neto − despachos. No despachar más de lo que hay, ni vencidos, ni saltándose el FEFO (otro lote del mismo producto que vence antes). | Hook `despachos` create |
| Un pago no puede superar el saldo pendiente (suma de aceptados − suma de pagos). | Hook `pagos` create |
| Teléfono único y de 8 dígitos exactos (regex `^\d{8}$`). | Hook `productores` |
| Prohibido borrar lotes/despachos/pagos/eventos con registros asociados. | Hooks `onBeforeDeleteRequest` |
| `codigo` autogenerado y único (productores `P-XXXXXX`, lotes `L-XXXXXX`). | Hook create |
| `saldo` calculado por el servidor (no editable por el cliente). | `recalcularSaldo()` tras aceptar lote / registrar pago |

## 2) Web — React + Vite + Tailwind

```powershell
cd web
copy .env.example .env   # ajusta VITE_POCKETBASE_URL si hace falta
npm install
npm run dev              # http://localhost:5173
```

Vistas: **Dashboard** (tarjetas + donut de distribución por estado, tiempo real),
**Lotes** (filtros tipo píldora, card-rows, modal de transición con validación
zod/react-hook-form, detalle con historial de eventos), **Productores**,
**Inventario** (existencia y orden FEFO, formulario de despacho) y **Pagos**.
Diseño: sidebar oscuro (`#1E293B`), fondo `#F3F4F6`, tarjetas blancas
`rounded-3xl` con sombra suave, acento mostaza `#D97706` y rosa `#F8BBD0`,
fuente Poppins. Tiempo real con `pb.collection('lotes').subscribe('*', ...)`.

## 3) Móvil — Flutter (Android)

```powershell
cd mobile
flutter pub get
flutter run              # en emulador/dispositivo Android
```

Login por código de productor (fondo blanco con círculo decorativo rosa/mostaza),
dashboard con tarjeta oscura + cuadrícula (Anunciados, En Proceso, Aceptados, Saldo),
lista de lotes con badge de color por estado, detalle con historial y formulario de
anuncio (hasta 3 fotos con `image_picker`). **Offline first**: guarda código,
lotes y saldo en `shared_preferences` y muestra banner *"Sin conexión"*.
Tiempo real con `pb.collection('lotes').subscribe('*', callback)`.
La URL del backend en el emulador es `http://10.0.2.2:8090` (ver
`lib/core/pocketbase_client.dart`); cámbiala por la IP de tu PC para un dispositivo físico.

Compilar APK:

```powershell
flutter build apk --release
```

## Variables de entorno

| Variable | Dónde | Defecto |
|---|---|---|
| `VITE_POCKETBASE_URL` | `web/.env` | `http://localhost:8090` |
| `PB_URL` | seed | `http://localhost:8090` |
| `PB_SUPERUSER_EMAIL` / `PB_SUPERUSER_PASSWORD` | seed (opcional, crea colecciones) | — |

## .gitignore

Ver `.gitignore` en la raíz (node_modules, build, .dart_tool, pb_data, etc.).
No subas `backend/pb_data/` ni los ejecutables locales.
