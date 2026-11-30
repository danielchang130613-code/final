# Backend AgroAcopio (PocketBase)

1. Descarga `pocketbase.exe` (Windows) desde https://github.com/pocketbase/pocketbase y colócalo aquí.
2. Importa `collections.json` en el Admin UI (http://localhost:8090/_/ → Settings → Import collections).
3. `.\pocketbase.exe serve`
4. En otra terminal: `node seed.js` (Node 18+).

Las reglas de negocio viven en `pb_hooks/main.pb.js` (ver README raíz para la tabla completa).
Sin autenticación: las reglas de API de las colecciones son públicas (`""`) salvo `eventos`
(escritura solo servidor/superusuario). El código de productor es una barrera mínima, no seguridad real.
