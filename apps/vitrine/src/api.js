// Client public du site vitrine. Les requêtes passent par /api (même origine) :
// - en production, Vercel relaie /api vers l'API Render (voir vercel.json) ;
// - en développement, Vite relaie /api (voir vite.config.js).
// Aucune authentification : seuls les endpoints publics sont appelés.
const BASE = '/api/v1';

export async function submitSiteRequest(body) {
  const res = await fetch(`${BASE}/public/site-requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Une erreur est survenue (${res.status}).`);
    err.code = data?.error?.code;
    err.details = data?.error?.details;
    throw err;
  }
  return data;
}
