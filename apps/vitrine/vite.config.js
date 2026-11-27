import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En développement, on relaie /api vers l'API de production (ou VITE_API_PROXY) pour
// que les formulaires fonctionnent en local. En production, le relais /api est assuré
// par Vercel (voir vercel.json), ce qui garde les requêtes « same-origin » (pas de CORS).
const API_PROXY = process.env.VITE_API_PROXY || 'https://garan-api.onrender.com';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: API_PROXY, changeOrigin: true, secure: true }
    }
  }
});
