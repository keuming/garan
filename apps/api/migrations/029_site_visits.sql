-- gaRAN — Compteur de visites du site vitrine (garan.com).
-- Une ligne par visite (page vue). visitor_id est un identifiant anonyme généré côté
-- navigateur (localStorage) pour estimer les visiteurs uniques, sans donnée personnelle.
CREATE TABLE IF NOT EXISTS site_visits (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day         date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  visitor_id  text,
  path        text,
  referrer    text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS site_visits_day_idx ON site_visits (day);
CREATE INDEX IF NOT EXISTS site_visits_visitor_idx ON site_visits (visitor_id);
