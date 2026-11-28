import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { z } from 'zod';
import { config } from '../config.js';
import { query, withTransaction } from '../db.js';
import { AppError, badRequest, conflict, notFound, unauthorized } from '../lib/errors.js';
import { maskImei } from '../lib/imei.js';
import {
  hashSecret,
  issueRefreshToken,
  revokeAllRefreshTokens,
  revokeRefreshToken,
  rotateRefreshToken,
  signAccessToken,
  verifySecret
} from '../lib/security.js';
import { storage } from '../lib/storage.js';
import { audit } from '../lib/audit.js';
import { sendEmail, emailLayout } from '../lib/mailer.js';
import { sendSms } from '../lib/sms.js';
import { securityContactsForDevice, notifySecurityContacts } from '../lib/security-alert.js';

/** E-mail de bienvenue (si une adresse est fournie à l'inscription). Ne bloque jamais. */
async function sendWelcome({ email, name }) {
  if (!email) return;
  const hello = name ? `Bonjour ${name},` : 'Bonjour,';
  await sendEmail({
    to: email,
    subject: 'Bienvenue sur gaRAN',
    html: emailLayout({ title: 'Bienvenue sur gaRAN', bodyHtml: `<p>${hello}</p><p>Votre compte gaRAN est créé. Protégez vos téléphones : liez leur IMEI et signalez un vol en un clic sur tout le réseau.</p>` }),
    text: `${hello}\nVotre compte gaRAN est créé. Liez l'IMEI de vos téléphones pour les protéger.`
  }).catch(() => {});
}

/** Notifie un changement d'adresse e-mail : à l'ANCIENNE (sécurité) et à la NOUVELLE (confirmation). Ne bloque jamais. */
async function notifyEmailChange({ oldEmail, newEmail, name }) {
  const hello = name ? `Bonjour ${name},` : 'Bonjour,';
  if (oldEmail) {
    await sendEmail({
      to: oldEmail,
      subject: 'Votre adresse e-mail gaRAN a été modifiée',
      html: emailLayout({
        title: 'Adresse e-mail modifiée',
        bodyHtml: `<p>${hello}</p><p>L'adresse e-mail de votre compte gaRAN vient d'être remplacée par <strong>${newEmail}</strong>.</p><p>Si vous êtes à l'origine de ce changement, aucune action n'est nécessaire.</p><p><strong>Si vous n'êtes pas à l'origine de ce changement</strong>, votre compte est peut-être compromis : modifiez votre code PIN immédiatement et contactez-nous.</p>`
      }),
      text: `${hello}\nL'adresse e-mail de votre compte gaRAN a été remplacée par ${newEmail}. Si vous n'êtes pas à l'origine de ce changement, modifiez votre code PIN et contactez-nous.`
    }).catch(() => {});
  }
  await sendEmail({
    to: newEmail,
    subject: 'Confirmation de votre nouvelle adresse e-mail gaRAN',
    html: emailLayout({ title: 'Nouvelle adresse e-mail confirmée', bodyHtml: `<p>${hello}</p><p>Cette adresse est désormais associée à votre compte gaRAN.</p>` }),
    text: `${hello}\nCette adresse est désormais associée à votre compte gaRAN.`
  }).catch(() => {});
}
import { initiateDeviceSubscription, deviceQuote, deviceSetupState, initiateDeviceSetup, pollSubscription, syncSubscriptions } from './subscription.service.js';
import { resolvePromoCode, bdSummary, bdDashboard, requestBecomeBD, requestBdPayout, setBdOrzayahAccount } from './bd.service.js';
import { imeiGaranLookup } from './imei-lookup.service.js';
import { validate, zEmail, zImei, zOptionalEmail, zPhone, zPin, zText, zUuid } from '../lib/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { verifyAccessToken } from '../lib/security.js';

/**
 * Espace « usager » : l'acheteur final enregistre lui-même le téléphone qu'il a
 * acquis et le relie à son compte (linkage), et le délie quand il le revend.
 * Connexion par téléphone + code PIN, comme les marchands.
 */
export const consumerRouter = Router();

const DUMMY_HASH = bcrypt.hashSync('garan-consumer-dummy', config.BCRYPT_ROUNDS);
const meta = (req) => ({ userAgent: req.get('user-agent')?.slice(0, 200), ip: req.ip });
const accessToken = (c) => signAccessToken({ sub: c.id, typ: 'consumer' });

async function loadConsumer(id) {
  const { rows } = await query(
    `SELECT c.id, c.full_name, c.phone, c.email, c.emergency_number, c.emergency_name, c.status, c.subscription_expires_at, c.created_at,
            (SELECT count(*) FROM device_registrations r WHERE r.consumer_id = c.id AND r.status = 'active')::int AS devices_count,
            (SELECT count(*) FROM device_registrations r WHERE r.consumer_id = c.id AND r.status = 'active'
               AND (r.subscription_expires_at IS NULL OR r.subscription_expires_at < now()))::int AS devices_unpaid
     FROM consumers c WHERE c.id = $1`,
    [id]
  );
  if (!rows[0]) throw notFound('Compte introuvable');
  return { ...rows[0], business_developer: await bdSummary(id) };
}

/** Middleware : authentifie un usager. */
async function requireConsumer(req, _res, next) {
  const h = req.headers.authorization ?? '';
  const [scheme, token] = h.split(' ');
  if (scheme !== 'Bearer' || !token) throw unauthorized();
  const claims = verifyAccessToken(token, 'consumer');
  const { rows } = await query(`SELECT id, status FROM consumers WHERE id = $1`, [claims.sub]);
  if (!rows[0] || rows[0].status !== 'active') throw unauthorized('Compte désactivé');
  req.auth = { typ: 'consumer', sub: rows[0].id };
  next();
}

/* ------------------------------- Auth ------------------------------- */

consumerRouter.post(
  '/auth/register',
  authLimiter,
  validate({ body: z.object({ full_name: zText(120), phone: zPhone, email: zOptionalEmail, pin: zPin, promo_code: z.string().trim().max(16).optional() }) }),
  async (req, res) => {
    const b = req.v.body;
    if ((await query(`SELECT 1 FROM consumers WHERE phone = $1`, [b.phone])).rowCount) {
      throw conflict('PHONE_TAKEN', 'Ce numéro a déjà un compte. Connectez-vous.');
    }
    const { rows } = await query(
      `INSERT INTO consumers (full_name, phone, email, pin_hash) VALUES ($1, $2, $3, $4) RETURNING id`,
      [b.full_name, b.phone, b.email, await hashSecret(b.pin)]
    );
    if (b.promo_code) {
      const bdId = await resolvePromoCode(b.promo_code);
      if (bdId) await query(`UPDATE consumers SET referred_by_bd_id = $2 WHERE id = $1`, [rows[0].id, bdId]);
    }
    req.auth = { typ: 'consumer', sub: rows[0].id };
    await audit(req, 'consumer.register', { entity: 'consumer', entityId: rows[0].id });
    await sendWelcome({ email: b.email, name: b.full_name });
    res.status(201).json({
      access_token: accessToken(rows[0]),
      refresh_token: await issueRefreshToken('consumer', rows[0].id, meta(req)),
      consumer: await loadConsumer(rows[0].id)
    });
  }
);

consumerRouter.post(
  '/auth/login',
  authLimiter,
  validate({ body: z.object({ phone: zPhone, pin: zPin }) }),
  async (req, res) => {
    const { phone, pin } = req.v.body;
    const { rows } = await query(
      `SELECT id, pin_hash, status, failed_attempts, locked_until FROM consumers WHERE phone = $1`,
      [phone]
    );
    const c = rows[0];
    if (!c) {
      await verifySecret(pin, DUMMY_HASH);
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Numéro ou code PIN incorrect');
    }
    if (c.locked_until && new Date(c.locked_until) > new Date()) {
      throw new AppError(423, 'ACCOUNT_LOCKED', 'Trop de tentatives. Réessayez plus tard.', { locked_until: c.locked_until });
    }
    if (!(await verifySecret(pin, c.pin_hash))) {
      const attempts = c.failed_attempts + 1;
      const lock = attempts >= config.PIN_MAX_ATTEMPTS;
      await query(
        `UPDATE consumers SET failed_attempts = $2,
           locked_until = CASE WHEN $3 THEN now() + make_interval(mins => $4) ELSE locked_until END WHERE id = $1`,
        [c.id, lock ? 0 : attempts, lock, config.PIN_LOCK_MINUTES]
      );
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Numéro ou code PIN incorrect', {
        remaining_attempts: lock ? 0 : config.PIN_MAX_ATTEMPTS - attempts
      });
    }
    if (c.status !== 'active') throw unauthorized('Compte désactivé');
    await query(`UPDATE consumers SET failed_attempts = 0, locked_until = NULL, last_login_at = now() WHERE id = $1`, [c.id]);
    req.auth = { typ: 'consumer', sub: c.id };
    await audit(req, 'consumer.login', { entity: 'consumer', entityId: c.id });
    res.json({
      access_token: accessToken(c),
      refresh_token: await issueRefreshToken('consumer', c.id, meta(req)),
      consumer: await loadConsumer(c.id)
    });
  }
);

consumerRouter.post(
  '/auth/refresh',
  validate({ body: z.object({ refresh_token: z.string().min(20).max(200) }) }),
  async (req, res) => {
    const { subjectType, subjectId, refreshToken } = await rotateRefreshToken(req.v.body.refresh_token, meta(req));
    if (subjectType !== 'consumer') throw unauthorized();
    const { rows } = await query(`SELECT id, status FROM consumers WHERE id = $1`, [subjectId]);
    if (!rows[0] || rows[0].status !== 'active') throw unauthorized('Compte désactivé');
    res.json({ access_token: accessToken(rows[0]), refresh_token: refreshToken });
  }
);

consumerRouter.post(
  '/auth/logout',
  validate({ body: z.object({ refresh_token: z.string().min(20).max(200) }) }),
  async (req, res) => {
    await revokeRefreshToken(req.v.body.refresh_token);
    res.status(204).end();
  }
);

consumerRouter.get('/me', requireConsumer, async (req, res) => {
  // Rattrape un abonnement payé alors que l'application avait été fermée (suivi perdu côté écran).
  const sync = await syncSubscriptions({ subjectType: 'consumer', subjectId: req.auth.sub, deadlineMs: 4000 }).catch(() => null);
  if (sync?.applied) await audit(req, 'consumer.subscription_activated', { entity: 'consumer', entityId: req.auth.sub });
  res.json({ consumer: await loadConsumer(req.auth.sub) });
});

consumerRouter.patch(
  '/me',
  requireConsumer,
  validate({
    body: z.object({
      full_name: zText(120).optional(),
      email: zOptionalEmail,
      emergency_number: z.string().trim().max(20).optional().nullable(),
      emergency_name: z.string().trim().max(120).optional().nullable()
    })
  }),
  async (req, res) => {
    const current = (await query(`SELECT full_name, email FROM consumers WHERE id = $1`, [req.auth.sub])).rows[0];
    const fields = Object.entries({
      full_name: req.v.body.full_name,
      email: req.v.body.email,
      emergency_number: req.v.body.emergency_number,
      emergency_name: req.v.body.emergency_name
    }).filter(([, v]) => v !== undefined);
    if (!fields.length) throw badRequest('NOTHING_TO_UPDATE', 'Aucune modification');
    await query(`UPDATE consumers SET ${fields.map(([k], i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1`, [req.auth.sub, ...fields.map(([, v]) => v)]);
    // Changement d'adresse e-mail → on prévient l'ancienne (anti-détournement) et on confirme la nouvelle.
    const newEmail = req.v.body.email;
    if (newEmail && (current?.email ?? null) !== newEmail) {
      await notifyEmailChange({ oldEmail: current?.email ?? null, newEmail, name: req.v.body.full_name ?? current?.full_name });
    }
    res.json({ consumer: await loadConsumer(req.auth.sub) });
  }
);

/** Alerte un changement de carte SIM : e-mail au propriétaire + SMS au numéro de secours. Ne bloque jamais. */
async function alertSimChange({ consumer, newNumber, operator }) {
  const name = consumer.full_name || 'un usager';
  const detail = [newNumber ? `nouveau numéro ${newNumber}` : null, operator ? `opérateur ${operator}` : null].filter(Boolean).join(', ');
  if (consumer.email) {
    await sendEmail({
      to: consumer.email,
      subject: 'gaRAN — changement de carte SIM détecté',
      html: emailLayout({
        title: 'Changement de carte SIM détecté',
        bodyHtml: `<p>Bonjour ${consumer.full_name || ''},</p><p>Une <strong>nouvelle carte SIM</strong> vient d'être détectée dans un téléphone enregistré sur votre compte gaRAN${detail ? ` (${detail})` : ''}.</p><p>Si c'est vous (changement d'opérateur ou nouvelle SIM), ignorez ce message.</p><p><strong>Si ce n'est pas vous</strong>, votre téléphone a peut-être été volé : ouvrez l'app et signalez-le immédiatement (Déclarer un vol), puis prévenez votre contact de secours.</p>`
      }),
      text: `Changement de carte SIM détecté sur un téléphone de votre compte gaRAN${detail ? ` (${detail})` : ''}. Si ce n'est pas vous, signalez un vol immédiatement.`
    }).catch(() => {});
  }
  if (consumer.emergency_number) {
    await sendSms({
      to: consumer.emergency_number,
      message: `[gaRAN] Alerte: changement de carte SIM sur le telephone de ${name}${newNumber ? `. Nouveau numero: ${newNumber}` : ''}. En cas de vol suspecte, agissez vite.`
    }).catch(() => {});
  }
}

/**
 * Signalement d'un changement de carte SIM par l'app.
 * L'app envoie l'identifiant de la SIM courante ; au premier appel on l'enregistre,
 * et si l'identifiant change ensuite, on déclenche les alertes.
 */
consumerRouter.post(
  '/security/sim-change',
  requireConsumer,
  validate({
    body: z.object({
      sim_id: z.string().trim().min(3).max(64),
      imei: zImei.optional().nullable(),
      new_number: z.string().trim().max(20).optional().nullable(),
      operator: z.string().trim().max(40).optional().nullable()
    })
  }),
  async (req, res) => {
    const c = (await query(`SELECT id, full_name, email, emergency_number, last_sim_id FROM consumers WHERE id = $1`, [req.auth.sub])).rows[0];
    if (!c) throw notFound('Compte introuvable');
    const prev = c.last_sim_id;
    const simId = req.v.body.sim_id;
    const changed = Boolean(prev) && prev !== simId;

    // Appareil concerné (si l'app fournit l'IMEI) + contexte « après vol »
    let device = null;
    if (req.v.body.imei) {
      device = (await query(`SELECT id, status FROM devices WHERE imei1 = $1 OR imei2 = $1`, [req.v.body.imei])).rows[0] ?? null;
    }
    let afterTheft = Boolean(device && REPORTED.has(device.status));
    if (!device) {
      const any = await query(
        `SELECT 1 FROM device_registrations r JOIN devices d ON d.id = r.device_id
         WHERE r.consumer_id = $1 AND r.status = 'active' AND d.status IN ('stolen', 'lost', 'blocked') LIMIT 1`,
        [req.auth.sub]
      );
      afterTheft = any.rowCount > 0;
    }

    await query(`UPDATE consumers SET last_sim_id = $2 WHERE id = $1`, [req.auth.sub, simId]);

    // On trace la SIM si elle change, ou dès qu'elle apparaît sur un appareil volé (traçabilité back-office).
    if (changed || afterTheft) {
      await query(
        `INSERT INTO sim_events (consumer_id, device_id, sim_id, phone_number, operator, ip, after_theft)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [req.auth.sub, device?.id ?? null, simId, req.v.body.new_number ?? null, req.v.body.operator ?? null, req.ip ?? null, afterTheft]
      );
    }
    if (changed) {
      await audit(req, 'consumer.sim_change', { entity: 'consumer', entityId: req.auth.sub, meta: { operator: req.v.body.operator ?? null, after_theft: afterTheft } });
      if (device) {
        // Appareil identifié : on alerte les contacts de sécurité du linkage
        // (repli automatique sur les contacts de secours du compte).
        const contacts = await securityContactsForDevice(device.id);
        await notifySecurityContacts({
          contacts,
          newNumber: req.v.body.new_number,
          operator: req.v.body.operator,
          source: 'app_sim_change',
          deviceId: device.id
        }).catch(() => {});
      } else {
        await alertSimChange({ consumer: c, newNumber: req.v.body.new_number, operator: req.v.body.operator });
      }
    }
    res.json({ changed, first_seen: !prev, after_theft: afterTheft });
  }
);

consumerRouter.post(
  '/me/pin',
  requireConsumer,
  validate({ body: z.object({ current_pin: zPin, new_pin: zPin }) }),
  async (req, res) => {
    const { rows } = await query(`SELECT pin_hash FROM consumers WHERE id = $1`, [req.auth.sub]);
    if (!(await verifySecret(req.v.body.current_pin, rows[0].pin_hash))) throw badRequest('INVALID_PIN', 'Code PIN actuel incorrect');
    await query(`UPDATE consumers SET pin_hash = $2 WHERE id = $1`, [req.auth.sub, await hashSecret(req.v.body.new_pin)]);
    await revokeAllRefreshTokens('consumer', req.auth.sub);
    res.status(204).end();
  }
);

/* ------------------------- Pièces justificatives ------------------------- */

const ALLOWED = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.UPLOAD_MAX_MB * 1024 * 1024, files: 1 } });

function sniff(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  if (buf.subarray(0, 5).toString() === '%PDF-') return 'application/pdf';
  return null;
}

consumerRouter.post('/uploads', requireConsumer, upload.single('file'), async (req, res) => {
  const buffer = req.file?.buffer || (req.body?.data_base64 ? Buffer.from(String(req.body.data_base64), 'base64') : null);
  if (!buffer) throw badRequest('FILE_REQUIRED', 'Fichier manquant (champ « file »)');
  const mime = sniff(buffer);
  if (!mime) throw badRequest('INVALID_FILE_TYPE', 'Image (JPEG, PNG, WebP) ou PDF attendu');
  const now = new Date();
  const key = `consumer-docs/${req.auth.sub}/${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ALLOWED[mime]}`;
  await storage.put(key, buffer, mime);
  res.status(201).json({ key });
});

/* ------------------------- Téléphones de l'usager ------------------------- */

const REPORTED = new Set(['stolen', 'lost', 'blocked']);

const DEVICE_TYPE = z.enum(['phone', 'computer', 'tablet', 'other']);

/**
 * État d'un appareil pour l'usager : téléphone identifié par IMEI, appareil
 * électronique (ordinateur, tablette, autre) par numéro de série. Indique s'il est
 * signalé, déjà à ce compte, détenu par un autre usager, ou disponible à la liaison.
 */
async function deviceAvailability({ deviceType = 'phone', value, consumerId }) {
  const isPhone = deviceType === 'phone';
  const { rows } = await query(
    `SELECT d.id, d.status, d.device_type, d.imei1, d.serial_number,
            COALESCE(b.name, d.brand_label) AS brand, COALESCE(m.name, d.model_label) AS model,
            d.owner_type, d.owner_consumer_id
     FROM devices d LEFT JOIN brands b ON b.id = d.brand_id LEFT JOIN models m ON m.id = d.model_id
     WHERE ${isPhone ? '(d.imei1 = $1 OR d.imei2 = $1)' : 'upper(d.serial_number) = upper($1)'}`,
    [value]
  );
  const d = rows[0];
  const reported = d ? REPORTED.has(d.status) : false;
  const mineAlready = d?.owner_type === 'consumer' && d.owner_consumer_id === consumerId;
  const heldByOther = d?.owner_type === 'consumer' && d.owner_consumer_id !== consumerId;
  const subject = isPhone ? 'Ce téléphone' : 'Cet appareil';
  return {
    identifier: value,
    imei: isPhone ? value : null,
    device_type: deviceType,
    known: Boolean(d),
    reported,
    brand: d?.brand ?? null,
    model: d?.model ?? null,
    can_register: !reported && !mineAlready && !heldByOther,
    mine_already: mineAlready,
    held_by_other: heldByOther,
    message: reported
      ? `${subject} est signalé volé ou perdu. Rapprochez-vous de la police.`
      : mineAlready
        ? `${subject} est déjà enregistré à votre compte.`
        : heldByOther
          ? `${subject} est déjà enregistré par un autre usager. S’il vous appartient, il doit d’abord être délié par l’ancien propriétaire.`
          : `${isPhone ? 'Téléphone' : 'Appareil'} disponible à l’enregistrement.`
  };
}

/** Avant de lier (téléphone) : état de l'IMEI et disponibilité. Compat historique. */
consumerRouter.get(
  '/devices/check/:imei',
  requireConsumer,
  validate({ params: z.object({ imei: zImei }) }),
  async (req, res) => {
    res.json(await deviceAvailability({ deviceType: 'phone', value: req.v.params.imei, consumerId: req.auth.sub }));
  }
);

/** Avant de lier (générique) : IMEI pour un téléphone, numéro de série pour un appareil électronique. */
consumerRouter.get(
  '/devices/check',
  requireConsumer,
  validate({ query: z.object({ identifier: z.string().trim().min(3).max(64), device_type: DEVICE_TYPE.default('phone') }) }),
  async (req, res) => {
    const { identifier, device_type } = req.v.query;
    if (device_type === 'phone' && !/^\d{15}$/.test(identifier)) throw badRequest('INVALID_IMEI', 'IMEI invalide (15 chiffres).');
    res.json(await deviceAvailability({ deviceType: device_type, value: identifier, consumerId: req.auth.sub }));
  }
);

consumerRouter.get('/devices', requireConsumer, async (req, res) => {
  const { rows } = await query(
    `SELECT r.id AS registration_id, r.status, r.acquired_at, r.released_at, r.purchase_place, r.merchant_name,
            r.receipt_number, r.receipt_key, r.box_photo_key, r.account_email, r.subscription_expires_at, r.setup_paid_at,
            COALESCE(r.setup_paid_fcfa, 0) AS setup_paid_fcfa, r.setup_first_payment_at, r.purchase_price,
            r.acquisition, r.holder_photo_key, r.security_phone, r.security_email,
            d.id AS device_id, d.device_type, d.imei1, d.imei2, d.serial_number, d.status AS device_status, d.color, d.storage_gb,
            COALESCE(b.name, d.brand_label) AS brand, COALESCE(m.name, d.model_label) AS model
     FROM device_registrations r
     JOIN devices d ON d.id = r.device_id
     LEFT JOIN brands b ON b.id = d.brand_id LEFT JOIN models m ON m.id = d.model_id
     WHERE r.consumer_id = $1 ORDER BY (r.status = 'active') DESC, r.acquired_at DESC`,
    [req.auth.sub]
  );
  res.json({ items: rows });
});

/** Linkage : enregistre un téléphone acquis et le relie au compte de l'usager. */
consumerRouter.post(
  '/devices/register',
  requireConsumer,
  validate({
    body: z
      .object({
        device_type: DEVICE_TYPE.default('phone'),
        imei1: zImei.optional().nullable(),
        imei2: zImei.optional().nullable(),
        serial_number: z.string().trim().min(3).max(64).optional().nullable(),
        brand_id: z.coerce.number().int().positive().optional(),
        brand_label: z.string().trim().max(60).optional().nullable(),
        model_id: z.coerce.number().int().positive().optional().nullable(),
        model_label: z.string().trim().max(80).optional().nullable(),
        purchase_place: z.string().trim().max(160).optional().nullable(),
        purchase_price: z.coerce.number().int().min(0).max(100000000).optional().nullable(),
        merchant_name: z.string().trim().max(120).optional().nullable(),
        receipt_number: z.string().trim().max(60).optional().nullable(),
        receipt_key: z.string().max(200).optional().nullable(),
        box_photo_key: z.string().max(200).optional().nullable(),
        account_email: zOptionalEmail,
        // Contacts de sécurité : alertés par SMS / e-mail en cas de nouvelle SIM après un vol.
        security_phone: z.string().trim().max(20).optional().nullable(),
        security_email: zOptionalEmail,
        // Statut d'acquisition : 'recent' (achat récent, reçu disponible) ou 'old'
        // (acquis il y a longtemps : on demande une photo du détenteur à la place).
        acquisition: z.enum(['recent', 'old']).default('recent'),
        holder_photo_key: z.string().max(200).optional().nullable()
      })
      .superRefine((v, ctx) => {
        if (v.device_type === 'phone') {
          if (!v.imei1) ctx.addIssue({ code: 'custom', path: ['imei1'], message: 'IMEI requis pour un téléphone' });
        } else if (!v.serial_number || !v.serial_number.trim()) {
          ctx.addIssue({ code: 'custom', path: ['serial_number'], message: 'Numéro de série requis pour cet appareil' });
        }
        // Appareil ancien : la photo du détenteur remplace le reçu comme preuve de possession.
        if (v.acquisition === 'old' && !v.holder_photo_key) {
          ctx.addIssue({ code: 'custom', path: ['holder_photo_key'], message: 'Photo du détenteur requise pour un appareil acquis il y a longtemps' });
        }
      })
  }),
  async (req, res) => {
    const b = req.v.body;
    const isPhone = b.device_type === 'phone';
    const serial = isPhone ? null : b.serial_number.trim();
    const subject = isPhone ? 'Ce téléphone' : 'Cet appareil';
    const prefix = `consumer-docs/${req.auth.sub}/`;
    for (const key of [b.receipt_key, b.box_photo_key, b.holder_photo_key]) {
      if (key && !key.startsWith(prefix)) throw badRequest('INVALID_DOCUMENT', 'Pièce jointe invalide');
    }
    const result = await withTransaction(async (c) => {
      const found = await c.query(
        isPhone
          ? `SELECT id, status, owner_type, owner_consumer_id FROM devices WHERE imei1 = $1 OR imei2 = $1 FOR UPDATE`
          : `SELECT id, status, owner_type, owner_consumer_id FROM devices WHERE upper(serial_number) = upper($1) FOR UPDATE`,
        [isPhone ? b.imei1 : serial]
      );
      let device = found.rows[0];
      if (device && REPORTED.has(device.status)) {
        throw conflict('DEVICE_REPORTED', `${subject} est signalé volé ou perdu : enregistrement impossible.`);
      }
      if (device && device.owner_type === 'consumer') {
        if (device.owner_consumer_id === req.auth.sub) throw conflict('ALREADY_MINE', `${subject} est déjà à votre compte.`);
        throw conflict('HELD_BY_OTHER', `${subject} est enregistré par un autre usager ; il doit d’abord être délié.`);
      }
      if (!device) {
        const brandLabel = b.brand_label && b.brand_label.trim() ? b.brand_label.trim() : null;
        if ((!b.brand_id && !brandLabel) || (!b.model_id && !b.model_label)) throw badRequest('DEVICE_DETAILS_REQUIRED', 'Marque et modèle requis pour un appareil inconnu');
        const freeBrand = !b.brand_id;
        const ins = await c.query(
          `INSERT INTO devices (device_type, imei1, imei2, serial_number, brand_id, brand_label, model_id, model_label, owner_type, owner_consumer_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'consumer', $9) RETURNING id`,
          [b.device_type, isPhone ? b.imei1 : null, isPhone ? (b.imei2 ?? null) : null, serial, freeBrand ? null : b.brand_id, freeBrand ? brandLabel : null, freeBrand ? null : (b.model_id ?? null), !freeBrand && b.model_id ? null : b.model_label, req.auth.sub]
        );
        device = { id: ins.rows[0].id };
      } else {
        await c.query(
          `UPDATE devices SET owner_type = 'consumer', owner_consumer_id = $2, owner_shop_id = NULL, owner_person_id = NULL WHERE id = $1`,
          [device.id, req.auth.sub]
        );
      }
      const reg = await c.query(
        `INSERT INTO device_registrations (device_id, consumer_id, purchase_place, purchase_price, merchant_name, receipt_number, receipt_key, box_photo_key, account_email, acquisition, holder_photo_key, security_phone, security_email)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING id`,
        [device.id, req.auth.sub, b.purchase_place ?? null, b.purchase_price ?? null, b.merchant_name ?? null, b.receipt_number ?? null, b.receipt_key ?? null, b.box_photo_key ?? null, b.account_email ?? null, b.acquisition, b.holder_photo_key ?? null, b.security_phone ?? null, b.security_email ?? null]
      );
      return reg.rows[0].id;
    });
    await audit(req, 'consumer.device_registered', { entity: 'device_registration', entityId: result });
    res.status(201).json({ registration_id: result });
  }
);

/** Délinkage : l'usager a revendu/cédé le téléphone ; il le détache de son compte. */
consumerRouter.post(
  '/devices/:registrationId/release',
  requireConsumer,
  validate({ params: z.object({ registrationId: zUuid }) }),
  async (req, res) => {
    await withTransaction(async (c) => {
      const { rows } = await c.query(
        `SELECT r.id, r.device_id FROM device_registrations r
         WHERE r.id = $1 AND r.consumer_id = $2 AND r.status = 'active' FOR UPDATE`,
        [req.v.params.registrationId, req.auth.sub]
      );
      if (!rows[0]) throw notFound('Enregistrement actif introuvable');
      await c.query(`UPDATE device_registrations SET status = 'released', released_at = now() WHERE id = $1`, [rows[0].id]);
      await c.query(
        `UPDATE devices SET owner_type = 'none', owner_consumer_id = NULL
         WHERE id = $1 AND owner_type = 'consumer' AND owner_consumer_id = $2`,
        [rows[0].device_id, req.auth.sub]
      );
    });
    await audit(req, 'consumer.device_released', { entity: 'device_registration', entityId: req.v.params.registrationId });
    res.status(204).end();
  }
);

/** Déclaration de vol / perte d'un téléphone lié : l'usager est le propriétaire, on confirme directement. */
consumerRouter.post(
  '/devices/:registrationId/report-theft',
  requireConsumer,
  validate({ params: z.object({ registrationId: zUuid }), body: z.object({ kind: z.enum(['stolen', 'lost']).default('stolen'), police_report_number: z.string().trim().max(60).optional().nullable(), description: z.string().trim().max(1000).optional().nullable() }) }),
  async (req, res) => {
    const me = (await query(`SELECT full_name, phone FROM consumers WHERE id = $1`, [req.auth.sub])).rows[0];
    const result = await withTransaction(async (c) => {
      const { rows } = await c.query(
        `SELECT r.device_id, d.imei1, d.serial_number, d.device_type FROM device_registrations r JOIN devices d ON d.id = r.device_id
         WHERE r.id = $1 AND r.consumer_id = $2 AND r.status = 'active' FOR UPDATE OF d`,
        [req.v.params.registrationId, req.auth.sub]
      );
      if (!rows[0]) throw notFound('Appareil lié introuvable');
      const { device_id: deviceId, imei1, serial_number, device_type } = rows[0];
      const rep = await c.query(
        `INSERT INTO theft_reports (device_id, imei, serial_number, device_type, kind, reporter_name, reporter_phone, id_doc_type, id_doc_number,
                                    police_report_number, description, status, auto_confirmed)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'COMPTE_USAGER',$8,$9,$10,'confirmed',true) RETURNING id`,
        [deviceId, imei1, serial_number, device_type, req.v.body.kind, me.full_name, me.phone, me.phone, req.v.body.police_report_number ?? null, req.v.body.description ?? null]
      );
      await c.query(`UPDATE devices SET status = $2 WHERE id = $1`, [deviceId, req.v.body.kind]);
      return rep.rows[0].id;
    });
    await audit(req, 'consumer.theft_reported', { entity: 'theft_report', entityId: result, meta: { kind: req.v.body.kind } });
    res.status(201).json({ reference: result, status: 'confirmed', message: 'Appareil signalé dans tout le réseau gaRAN. Rapprochez-vous de la police avec votre reçu.' });
  }
);

/* --------------- Abonnement d'un appareil (paiement ORZAYAH) --------------- */
/* La sécurisation est par appareil : chaque appareil paie sa mise en service (une
   fois) puis son abonnement mensuel, payable plusieurs mois d'avance. */

/** Devis d'abonnement d'un appareil (mise en service si 1re souscription + N mois). */
consumerRouter.get(
  '/devices/:reg/subscription/plan',
  requireConsumer,
  validate({ params: z.object({ reg: zUuid }) }),
  async (req, res) => {
    const months = Math.min(12, Math.max(1, parseInt(req.query.months, 10) || 1));
    const q = await deviceQuote({ registrationId: req.v.params.reg, consumerId: req.auth.sub, months });
    res.json({ ...q, price_fcfa: q.month_fcfa });
  }
);

/** Initie l'encaissement de l'abonnement d'un appareil (lien ORZAYAH), N mois d'avance. */
consumerRouter.post(
  '/devices/:reg/subscription/orzayah',
  requireConsumer,
  validate({ params: z.object({ reg: zUuid }), body: z.object({ months: z.coerce.number().int().min(1).max(12).default(1) }) }),
  async (req, res) => {
    const r = await initiateDeviceSubscription({ consumerId: req.auth.sub, registrationId: req.v.params.reg, months: req.v.body.months });
    await audit(req, 'consumer.subscription_initiated', { entity: 'orzayah_payment', entityId: r.payment_id, meta: { registration_id: req.v.params.reg, months: req.v.body.months } });
    res.status(201).json(r);
  }
);

/** Relit le statut d'un paiement d'abonnement d'appareil. */
consumerRouter.get(
  '/devices/:reg/subscription/orzayah/:id',
  requireConsumer,
  validate({ params: z.object({ reg: zUuid, id: zUuid }) }),
  async (req, res) => {
    const r = await pollSubscription(req.v.params.id, { subjectType: 'consumer', subjectId: req.auth.sub });
    res.json({ ...r, consumer: await loadConsumer(req.auth.sub) });
  }
);

/** Relit les paiements d'abonnement en attente (bouton « Vérifier » / retour dans l'appli). */
consumerRouter.post('/subscription/sync', requireConsumer, async (req, res) => {
  const r = await syncSubscriptions({ subjectType: 'consumer', subjectId: req.auth.sub, force: true });
  if (r.applied) await audit(req, 'consumer.subscription_activated', { entity: 'consumer', entityId: req.auth.sub });
  res.json({ ...r, consumer: await loadConsumer(req.auth.sub) });
});

/* ---- Mise en service d'un appareil, payable par versements (4 × 250 FCFA / 30 jours) ---- */

/** État de la mise en service d'un appareil (total, payé, reste, prochain versement, échéance). */
consumerRouter.get(
  '/devices/:reg/setup/plan',
  requireConsumer,
  validate({ params: z.object({ reg: zUuid }) }),
  async (req, res) => {
    res.json(await deviceSetupState({ registrationId: req.v.params.reg, consumerId: req.auth.sub }));
  }
);

/** Initie un versement de mise en service (lien ORZAYAH). La 1re tranche active le compte. */
consumerRouter.post(
  '/devices/:reg/setup/orzayah',
  requireConsumer,
  validate({ params: z.object({ reg: zUuid }), body: z.object({ amount_fcfa: z.coerce.number().int().positive().max(1000).optional() }) }),
  async (req, res) => {
    const r = await initiateDeviceSetup({ consumerId: req.auth.sub, registrationId: req.v.params.reg, requestedFcfa: req.v.body.amount_fcfa ?? null });
    await audit(req, 'consumer.setup_initiated', { entity: 'orzayah_payment', entityId: r.payment_id, meta: { registration_id: req.v.params.reg, amount_fcfa: r.amount_fcfa, full: r.full } });
    res.status(201).json(r);
  }
);

/** Relit le statut d'un versement de mise en service d'appareil. */
consumerRouter.get(
  '/devices/:reg/setup/orzayah/:id',
  requireConsumer,
  validate({ params: z.object({ reg: zUuid, id: zUuid }) }),
  async (req, res) => {
    const r = await pollSubscription(req.v.params.id, { subjectType: 'consumer', subjectId: req.auth.sub });
    res.json({ ...r, setup: await deviceSetupState({ registrationId: req.v.params.reg, consumerId: req.auth.sub }) });
  }
);

/** Synthèse des mises en service à finir (pour le rappel sur l'accueil). */
consumerRouter.get('/setup/pending', requireConsumer, async (req, res) => {
  const { rows } = await query(
    `SELECT r.id AS registration_id, r.setup_paid_fcfa, r.setup_first_payment_at,
            d.imei1, COALESCE(b.name, d.brand_label) AS brand, COALESCE(m.name, d.model_label) AS model
     FROM device_registrations r
     JOIN devices d ON d.id = r.device_id
     LEFT JOIN brands b ON b.id = d.brand_id LEFT JOIN models m ON m.id = d.model_id
     WHERE r.consumer_id = $1 AND r.status = 'active' AND COALESCE(r.setup_paid_fcfa, 0) < 1000
     ORDER BY r.setup_first_payment_at NULLS FIRST, r.created_at`,
    [req.auth.sub]
  );
  const items = rows.map((r) => ({
    registration_id: r.registration_id,
    device: { imei1: r.imei1, brand: r.brand, model: r.model },
    setup_paid_fcfa: r.setup_paid_fcfa ?? 0,
    remaining_fcfa: Math.max(0, 1000 - (r.setup_paid_fcfa ?? 0)),
    started: Boolean(r.setup_first_payment_at)
  }));
  res.json({
    count: items.length,
    remaining_total_fcfa: items.reduce((s, i) => s + i.remaining_fcfa, 0),
    items
  });
});

/* -------------------- Business Développeur (parrainage) -------------------- */

/** Destinataires des alertes internes : admins actifs, sinon OPS_EMAIL/MAIL_REPLY_TO. */
async function adminRecipients() {
  const { rows } = await query(`SELECT email FROM admins WHERE status = 'active' AND role IN ('superadmin','admin') AND email IS NOT NULL`);
  const list = rows.map((r) => r.email).filter(Boolean);
  if (list.length) return list;
  const fallback = config.OPS_EMAIL || config.MAIL_REPLY_TO;
  return fallback ? [fallback] : [];
}

/** Alerte e-mail au back-office à chaque nouvelle demande de reversement BD. Ne bloque jamais. */
async function notifyAdminsPayoutRequest(consumerId, request) {
  try {
    const to = await adminRecipients();
    if (!to.length) return;
    const bd = (await query(
      `SELECT c.full_name, c.phone, b.promo_code FROM consumers c
       LEFT JOIN business_developers b ON b.consumer_id = c.id WHERE c.id = $1`,
      [consumerId]
    )).rows[0] ?? {};
    const amount = new Intl.NumberFormat('fr-FR').format(Number(request.amount_fcfa) || 0);
    const dest = request.method === 'orzayah' ? 'son compte ORZAYAH' : `Mobile Money ${request.mobile_money_number ?? ''}`;
    await sendEmail({
      to,
      subject: `gaRAN — demande de reversement BD : ${amount} FCFA`,
      html: emailLayout({
        title: 'Nouvelle demande de reversement',
        bodyHtml: `<p>Le Business Développeur <strong>${bd.full_name ?? 'inconnu'}</strong>${bd.promo_code ? ` (code ${bd.promo_code})` : ''}${bd.phone ? ` · ${bd.phone}` : ''} demande le reversement de <strong>${amount} FCFA</strong> vers ${dest}.</p><p>Traitez-la dans le back-office : <em>Business Développeurs → Demandes de reversement en attente</em>.</p>`
      }),
      text: `Demande de reversement BD : ${bd.full_name ?? 'inconnu'} — ${amount} FCFA vers ${dest}. À traiter dans le back-office (Business Développeurs).`
    });
  } catch { /* alerte best-effort : n'interrompt jamais la demande */ }
}

/** Statut BD de l'usager (code promo + stats si actif). */
consumerRouter.get('/business-developer', requireConsumer, async (req, res) => {
  res.json(await bdSummary(req.auth.sub));
});

/** Demande à devenir Business Développeur (soumise à validation du back-office). */
consumerRouter.post('/business-developer/request', requireConsumer, async (req, res) => {
  const r = await requestBecomeBD(req.auth.sub);
  await audit(req, 'consumer.bd_request', { entity: 'consumer', entityId: req.auth.sub });
  res.status(201).json({ ...r, consumer: await loadConsumer(req.auth.sub) });
});

/** Tableau de bord BD : soldes ventilés, historique des gains, reversements. */
consumerRouter.get('/business-developer/dashboard', requireConsumer, async (req, res) => {
  res.json(await bdDashboard(req.auth.sub));
});

/** Rattache / met à jour le compte ORZAYAH du BD (gestion autonome des gains). */
consumerRouter.post(
  '/business-developer/orzayah-account',
  requireConsumer,
  validate({ body: z.object({ orzayah_account: z.string().trim().max(80).optional() }) }),
  async (req, res) => {
    const r = await setBdOrzayahAccount(req.auth.sub, req.v.body);
    await audit(req, 'consumer.bd_orzayah_account', { entity: 'consumer', entityId: req.auth.sub });
    res.json(r);
  }
);

/** Demande de reversement du dû (Mobile Money ou vers le compte ORZAYAH rattaché). */
consumerRouter.post(
  '/business-developer/payout-request',
  requireConsumer,
  validate({ body: z.object({ method: z.enum(['mobile_money', 'orzayah']).default('mobile_money'), mobile_money_number: z.string().trim().max(40).optional() }) }),
  async (req, res) => {
    const r = await requestBdPayout(req.auth.sub, req.v.body);
    await audit(req, 'consumer.bd_payout_request', { entity: 'business_developer', entityId: req.auth.sub, meta: { amount_fcfa: r.amount_fcfa, method: r.method } });
    notifyAdminsPayoutRequest(req.auth.sub, r).catch(() => {});
    res.status(201).json(r);
  }
);

/** Vérification publique simple d'un IMEI, utile avant un achat d'occasion. */
consumerRouter.get(
  '/public/imei/:imei',
  validate({ params: z.object({ imei: zImei }) }),
  async (req, res) => {
    const { rows } = await query(
      `SELECT d.status, COALESCE(b.name, d.brand_label) AS brand, COALESCE(m.name, d.model_label) AS model
       FROM devices d LEFT JOIN brands b ON b.id = d.brand_id LEFT JOIN models m ON m.id = d.model_id
       WHERE d.imei1 = $1 OR d.imei2 = $1`,
      [req.v.params.imei]
    );
    const d = rows[0];
    const result = !d ? 'unknown' : REPORTED.has(d.status) ? 'reported' : 'clean';
    res.json({ imei: maskImei(req.v.params.imei), result, brand: d?.brand ?? null, model: d?.model ?? null });
  }
);

/** Recherche IMEI détaillée (usager connecté) : acquéreur complet + statut certifié. */
consumerRouter.get(
  '/imei/:imei',
  requireConsumer,
  validate({ params: z.object({ imei: zImei }) }),
  async (req, res) => {
    const r = await imeiGaranLookup(req.v.params.imei);
    await audit(req, 'consumer.imei_lookup', { entity: 'device', entityId: null, meta: { imei: req.v.params.imei, status: r.status } });
    res.json(r);
  }
);
