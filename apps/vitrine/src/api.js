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

// Enregistre une visite (une fois par session). visitor_id anonyme et persistant
// (localStorage) pour estimer les visiteurs uniques. Échec silencieux : jamais bloquant.
export function recordVisit() {
  try {
    if (sessionStorage.getItem('garan.visit.sent')) return;
    sessionStorage.setItem('garan.visit.sent', '1');
  } catch {
    /* stockage indisponible : on tente quand même l'envoi */
  }
  let vid = null;
  try {
    vid = localStorage.getItem('garan.vid');
    if (!vid) {
      vid = (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`);
      localStorage.setItem('garan.vid', vid);
    }
  } catch {
    /* ignore */
  }
  fetch(`${BASE}/public/site-visit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ visitor_id: vid, path: location.pathname, referrer: document.referrer || undefined }),
    keepalive: true
  }).catch(() => {});
}
