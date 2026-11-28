-- gaRAN — Contacts de sécurité du linkage + alerte « nouvelle SIM » fournie par l'opérateur.
--
-- Concept : l'usager renseigne, au moment de lier son appareil, un numéro et un e-mail
-- de sécurité. En cas de vol, dès qu'un nouveau numéro apparaît sur l'appareil — détecté
-- par l'app (sim_events) OU communiqué par l'opérateur sur la demande de blocage — gaRAN
-- alerte automatiquement ces contacts par SMS et e-mail.
ALTER TABLE device_registrations ADD COLUMN IF NOT EXISTS security_phone text;
ALTER TABLE device_registrations ADD COLUMN IF NOT EXISTS security_email text;

-- Numéro de la nouvelle SIM remonté par l'opérateur pour un IMEI volé, et suivi de l'alerte.
ALTER TABLE block_requests ADD COLUMN IF NOT EXISTS new_sim_msisdn text;
ALTER TABLE block_requests ADD COLUMN IF NOT EXISTS sim_alert_sent_at timestamptz;
ALTER TABLE block_requests ADD COLUMN IF NOT EXISTS sim_alert_status text;

-- Journal des alertes « nouvelle SIM » (SMS / e-mail), pour audit et suivi.
-- NB : nommé sim_alert_log pour ne PAS entrer en collision avec la table security_alerts
-- préexistante (001_init : tentatives sur appareil signalé / incohérence de propriété).
CREATE TABLE IF NOT EXISTS sim_alert_log (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id  uuid REFERENCES device_registrations(id) ON DELETE SET NULL,
  device_id        uuid REFERENCES devices(id) ON DELETE SET NULL,
  block_request_id uuid REFERENCES block_requests(id) ON DELETE SET NULL,
  imei             text,
  new_sim_msisdn   text,
  channel          text NOT NULL CHECK (channel IN ('sms', 'email')),
  target           text,
  status           text NOT NULL CHECK (status IN ('sent', 'failed', 'skipped')),
  detail           text,
  source           text,                                   -- 'app_sim_change' | 'operator'
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sim_alert_log_device_idx ON sim_alert_log (device_id, created_at DESC);
CREATE INDEX IF NOT EXISTS sim_alert_log_reg_idx ON sim_alert_log (registration_id, created_at DESC);
