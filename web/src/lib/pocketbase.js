import PocketBase from 'pocketbase';

// Sin autenticación: el cliente se identifica por código de productor.
// La URL viene de .env (VITE_POCKETBASE_URL), por defecto localhost:8090.
export const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL || 'http://localhost:8090');
