-- gaRAN — Statut d'acquisition d'un appareil lié par l'usager.
-- Un appareil acquis « il y a longtemps » n'a souvent plus de reçu ni de nom de
-- marchand : on accepte à la place une photo du détenteur (selfie ou galerie)
-- comme preuve de possession. Les champs reçu/marchand restent facultatifs.
ALTER TABLE device_registrations ADD COLUMN IF NOT EXISTS acquisition text NOT NULL DEFAULT 'recent'
  CHECK (acquisition IN ('recent', 'old'));
ALTER TABLE device_registrations ADD COLUMN IF NOT EXISTS holder_photo_key text;
