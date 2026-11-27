-- gaRAN — Demandes entrantes du site vitrine (garan.com).
-- Formulaires publics : souscription, déclaration de perte/vol, déclaration de panne.
-- Elles atterrissent dans le back-office (boîte de réception) pour traitement par l'équipe gaRAN.
CREATE TABLE IF NOT EXISTS site_requests (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind          text NOT NULL CHECK (kind IN ('subscription', 'theft_loss', 'fault')),
  profile       text CHECK (profile IN ('consumer', 'merchant')),         -- pour une souscription
  incident      text CHECK (incident IN ('stolen', 'lost')),              -- pour une déclaration perte/vol
  full_name     text NOT NULL,
  phone         text NOT NULL,
  email         text,
  city          text,
  device_type   text,                                                     -- phone / computer / tablet / other
  brand         text,
  model         text,
  imei          text,
  serial_number text,
  incident_at   date,                                                     -- date du vol / de la perte / de la panne
  message       text,                                                     -- description libre du visiteur
  status        text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved', 'closed')),
  admin_note    text,
  handled_by    uuid REFERENCES admins(id) ON DELETE SET NULL,
  handled_at    timestamptz,
  source        text NOT NULL DEFAULT 'vitrine',
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS site_requests_status_idx ON site_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS site_requests_kind_idx ON site_requests (kind, created_at DESC);
