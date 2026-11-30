-- gaRAN — Chaîne judiciaire complète (réquisition → localisation → restitution).
-- Matérialise « rien hors réquisition » : le nouveau numéro / la localisation d'un
-- appareil volé ne sont enregistrés qu'avec une référence de réquisition du Parquet.
ALTER TABLE block_requests ADD COLUMN IF NOT EXISTS requisition_ref text;
ALTER TABLE block_requests ADD COLUMN IF NOT EXISTS requisition_at timestamptz;
ALTER TABLE block_requests ADD COLUMN IF NOT EXISTS requisition_authority text;   -- 'parquet' | autre
ALTER TABLE block_requests ADD COLUMN IF NOT EXISTS new_sim_location text;         -- localisation communiquée par l'opérateur
ALTER TABLE block_requests ADD COLUMN IF NOT EXISTS recovered_at timestamptz;      -- appareil retrouvé
ALTER TABLE block_requests ADD COLUMN IF NOT EXISTS restituted_at timestamptz;     -- restitué au propriétaire certifié

-- Statuts étendus pour la fin de chaîne (récupération, restitution).
ALTER TABLE block_requests DROP CONSTRAINT IF EXISTS block_requests_status_check;
ALTER TABLE block_requests ADD CONSTRAINT block_requests_status_check
  CHECK (status IN ('requested', 'transmitted', 'blocked', 'rejected', 'recovered', 'restituted'));
