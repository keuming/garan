import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { config } from '../config.js';
import { query, withTransaction } from '../db.js';
import { badRequest } from '../lib/errors.js';
import { maskPhone } from '../lib/phone.js';
import { storage } from '../lib/storage.js';
import { audit } from '../lib/audit.js';
import { imeiGaranLookup } from './imei-lookup.service.js';
import {
  validate,
  zDateRange,
  zDocNumber,
  zDocType,
  zImei,
  zOptionalEmail,
  zPagination,
  zPhone,
  zText,
  zUuid
} from '../lib/validate.js';
import { readScope, requireActiveSubscription, requireUser, resolveShopId } from '../middleware/auth.js';
import {
  checkDevice,
  getTransaction,
  listTransactions,
  purchase,
  sale,
  salesSummary,
  balanceSummary,
  stockIn
} from './registry.service.js';
import { pollSalePayment, startSalePayment } from './sale-payment.service.js';
import { ensureBlockRequest } from './block-request.service.js';

export const registryRouter = Router();
registryRouter.use(requireUser);

/* --------------------------- Schémas communs --------------------------- */

const zDevice = z
  .object({
    device_type: z.enum(['phone', 'computer', 'tablet', 'other']).default('phone'),
    imei1: zImei.optional().nullable(),
    imei2: zImei.optional().nullable(),
    serial_number: z.string().trim().min(3).max(64).optional().nullable(),
    brand_id: z.coerce.number().int().positive().optional(),
    brand_label: z.string().trim().max(60).optional().nullable(),
    model_id: z.coerce.number().int().positive().optional().nullable(),
    model_label: z.string().trim().max(80).optional().nullable(),
    color: z.string().trim().max(40).optional().nullable(),
    storage_gb: z.coerce.number().int().positive().max(4096).optional().nullable()
  })
  .refine((d) => !d.imei2 || d.imei2 !== d.imei1, { message: 'Les deux IMEI doivent être différents', path: ['imei2'] })
  .superRefine((d, ctx) => {
    // Téléphone → IMEI requis ; autre appareil → numéro de série requis.
    if (d.device_type === 'phone') {
      if (!d.imei1) ctx.addIssue({ code: 'custom', path: ['imei1'], message: 'L’IMEI est requis pour un téléphone' });
    } else if (!d.serial_number) {
      ctx.addIssue({ code: 'custom', path: ['serial_number'], message: 'Le numéro de série est requis' });
    }
  });

const zPerson = z
  .object({
    full_name: zText(120),
    phone1: zPhone,
    phone2: zPhone,
    email: zOptionalEmail,
    id_doc_type: zDocType,
    id_doc_number: zDocNumber,
    id_doc_front_key: z.string().max(200).optional().nullable(),
    id_doc_back_key: z.string().max(200).optional().nullable()
  })
  .refine((p) => p.phone1 !== p.phone2, { message: 'Les deux contacts doivent être différents', path: ['phone2'] });

const zMoney = z.coerce.number().int('Montant entier en FCFA').min(0).max(100_000_000);
const zCondition = z.enum(['new', 'like_new', 'used']);
const zNotes = z.string().trim().max(500).optional().nullable();

/* ------------------------------ Appareils ------------------------------ */

registryRouter.get(
  '/devices/check/:imei',
  requireActiveSubscription,
  validate({ params: z.object({ imei: zImei }) }),
  async (req, res) => {
    const base = await checkDevice(req.v.params.imei, req.auth);
    res.json({ ...base, garan: await imeiGaranLookup(req.v.params.imei) });
  }
);

// Vérification générique par identifiant : IMEI (téléphone) ou numéro de série (autre appareil).
registryRouter.get(
  '/devices/verify',
  requireActiveSubscription,
  validate({ query: z.object({ identifier: z.string().trim().min(3).max(64) }) }),
  async (req, res) => {
    const id = req.v.query.identifier;
    const base = await checkDevice(id, req.auth);
    // Le détail « acquéreur gaRAN » ne concerne que les téléphones (IMEI 15 chiffres).
    const garan = /^[0-9]{15}$/.test(id) ? await imeiGaranLookup(id) : null;
    res.json({ ...base, garan });
  }
);

/* ------------------------------ Personnes ------------------------------ */
// Préremplissage : ne renvoie que le nom (les contacts sont ressaisis à chaque opération).
registryRouter.get(
  '/persons/lookup',
  validate({ query: z.object({ id_doc_type: zDocType, id_doc_number: zDocNumber }) }),
  async (req, res) => {
    const { rows } = await query(
      `SELECT full_name, (id_doc_front_key IS NOT NULL AND id_doc_back_key IS NOT NULL) AS has_id_photos
       FROM persons WHERE id_doc_type = $1 AND upper(id_doc_number) = $2`,
      [req.v.query.id_doc_type, req.v.query.id_doc_number]
    );
    res.json({ found: Boolean(rows[0]), person: rows[0] ?? null });
  }
);

// Le marchand vérifie si le numéro de l'acheteur a déjà un compte usager gaRAN,
// afin de rattacher le téléphone vendu à ce compte (et non d'en créer un doublon).
registryRouter.get(
  '/consumers/lookup',
  validate({ query: z.object({ phone: zPhone }) }),
  async (req, res) => {
    const { rows } = await query(
      `SELECT c.full_name, c.phone,
              (SELECT count(*) FROM device_registrations dr
                 WHERE dr.consumer_id = c.id AND dr.status = 'active') AS devices
         FROM consumers c
        WHERE c.phone = $1 AND c.status = 'active'`,
      [req.v.query.phone]
    );
    const c = rows[0];
    res.json(
      c
        ? { found: true, consumer: { full_name: c.full_name, phone_masked: maskPhone(c.phone), devices: Number(c.devices) } }
        : { found: false, consumer: null }
    );
  }
);

/* -------------------- Téléversement des pièces d'identité -------------------- */

const ALLOWED_MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.UPLOAD_MAX_MB * 1024 * 1024, files: 1 }
});

function sniffImage(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

registryRouter.post('/uploads/id-document', requireActiveSubscription, upload.single('file'), async (req, res) => {
  const buffer = req.file?.buffer || (req.body?.data_base64 ? Buffer.from(String(req.body.data_base64), 'base64') : null);
  if (!buffer) throw badRequest('FILE_REQUIRED', 'Fichier manquant (champ « file »)');
  const mime = sniffImage(buffer);
  if (!mime || !ALLOWED_MIME[mime]) throw badRequest('INVALID_FILE_TYPE', 'Image JPEG, PNG ou WebP attendue');
  const now = new Date();
  const key = `id-docs/${req.auth.orgId}/${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ALLOWED_MIME[mime]}`;
  await storage.put(key, buffer, mime);
  res.status(201).json({ key });
});

/* ---------------------------- Transactions ---------------------------- */

registryRouter.post(
  '/transactions/stock-in',
  requireActiveSubscription,
  validate({
    body: z.object({
      shop_id: zUuid.optional(),
      device: zDevice,
      condition: zCondition.default('new'),
      price: zMoney,
      supplier_name: z.string().trim().max(120).optional().nullable(),
      notes: zNotes
    })
  }),
  async (req, res) => {
    const shopId = await resolveShopId(req, req.v.body.shop_id);
    const id = await stockIn(req, shopId, req.v.body);
    res.status(201).json(await getTransaction(id, { orgId: req.auth.orgId }));
  }
);

registryRouter.post(
  '/transactions/purchases',
  requireActiveSubscription,
  validate({
    body: z.object({
      shop_id: zUuid.optional(),
      device: zDevice,
      person: zPerson,
      condition: zCondition,
      price: zMoney,
      notes: zNotes
    })
  }),
  async (req, res) => {
    const shopId = await resolveShopId(req, req.v.body.shop_id);
    const id = await purchase(req, shopId, req.v.body);
    res.status(201).json(await getTransaction(id, { orgId: req.auth.orgId }));
  }
);

registryRouter.post(
  '/transactions/sales',
  requireActiveSubscription,
  validate({
    body: z.object({
      shop_id: zUuid.optional(),
      device: zDevice,
      person: zPerson,
      condition: zCondition,
      price: zMoney,
      payment_method: z.enum(['cash', 'orzayah']).default('cash'),
      listing_id: zUuid.optional().nullable(),
      notes: zNotes,
      // Option B : activer gaRAN pour l'acheteur (compte usager + appareil + 1re période).
      garan: z.object({ enabled: z.boolean().default(false), pin: z.string().regex(/^\d{4}$/, 'PIN à 4 chiffres').optional() }).optional()
    })
  }),
  async (req, res) => {
    const shopId = await resolveShopId(req, req.v.body.shop_id);
    if (req.v.body.payment_method === 'orzayah') {
      const org = (await query(`SELECT orzayah_api_key_enc FROM organizations WHERE id = $1`, [req.auth.orgId])).rows[0];
      if (!org?.orzayah_api_key_enc) {
        throw badRequest('ORZAYAH_NOT_LINKED', 'Reliez d’abord votre compte ORZAYAH (Mon compte) pour encaisser par ORZAYAH.');
      }
    }
    const r = await sale(req, shopId, req.v.body);
    res.status(201).json({ ...(await getTransaction(r.id, { orgId: req.auth.orgId })), garan: r.garan ?? null });
  }
);

// Déclaration de vol / perte par un marchand (confirmée si l'appareil est dans son stock).
registryRouter.post(
  '/report-theft',
  requireActiveSubscription,
  validate({
    body: z.object({
      imei: zImei,
      kind: z.enum(['stolen', 'lost']).default('stolen'),
      police_report_number: z.string().trim().max(60).optional().nullable(),
      description: z.string().trim().max(1000).optional().nullable()
    })
  }),
  async (req, res) => {
    const b = req.v.body;
    const result = await withTransaction(async (c) => {
      const { rows } = await c.query(
        `SELECT d.id, d.owner_type, s.organization_id AS owner_org
         FROM devices d LEFT JOIN shops s ON s.id = d.owner_shop_id
         WHERE d.imei1 = $1 OR d.imei2 = $1 FOR UPDATE OF d`,
        [b.imei]
      );
      const d = rows[0];
      const ownedByOrg = Boolean(d && d.owner_type === 'shop' && d.owner_org === req.auth.orgId);
      const org = (await c.query(`SELECT name, phone, rccm FROM organizations WHERE id = $1`, [req.auth.orgId])).rows[0];
      const rep = await c.query(
        `INSERT INTO theft_reports (device_id, imei, kind, reporter_name, reporter_phone, id_doc_type, id_doc_number,
                                    police_report_number, description, status, auto_confirmed)
         VALUES ($1,$2,$3,$4,$5,'MARCHAND',$6,$7,$8,$9,$10) RETURNING id`,
        [d?.id ?? null, b.imei, b.kind, org.name, org.phone, org.rccm ?? org.name, b.police_report_number ?? null, b.description ?? null, ownedByOrg ? 'confirmed' : 'pending', ownedByOrg]
      );
      if (ownedByOrg) {
        await c.query(`UPDATE devices SET status = $2 WHERE id = $1`, [d.id, b.kind]);
        // Vol confirmé → prépare la demande de blocage opérateur (suivie au back-office).
        await ensureBlockRequest(c, {
          deviceId: d.id,
          theftReportId: rep.rows[0].id,
          imei: b.imei,
          ownerName: org.name,
          ownerPhone: org.phone,
          policeReportNumber: b.police_report_number ?? null
        });
      }
      return { id: rep.rows[0].id, confirmed: ownedByOrg };
    });
    await audit(req, 'merchant.theft_reported', { entity: 'theft_report', entityId: result.id, meta: { kind: b.kind, confirmed: result.confirmed } });
    res.status(201).json({
      reference: result.id,
      status: result.confirmed ? 'confirmed' : 'pending',
      message: result.confirmed
        ? 'Téléphone de votre stock signalé dans tout le réseau gaRAN.'
        : 'Déclaration reçue. Elle sera vérifiée par l’équipe gaRAN avant le signalement réseau.'
    });
  }
);

registryRouter.get(
  '/transactions',
  validate({
    query: z.object({
      type: z.enum(['stock_in', 'purchase', 'sale']).optional(),
      shop_id: zUuid.optional(),
      q: z.string().trim().max(60).optional(),
      ...zDateRange,
      ...zPagination
    })
  }),
  async (req, res) => {
    const scope = await readScope(req, req.v.query.shop_id);
    res.json(await listTransactions(scope, req.v.query));
  }
);

registryRouter.get('/transactions/:id', validate({ params: z.object({ id: zUuid }) }), async (req, res) => {
  const scope = await readScope(req);
  res.json(await getTransaction(req.v.params.id, scope));
});

// Encaissement ORZAYAH d'une vente : émission du lien de paiement, puis suivi jusqu'à confirmation.
registryRouter.post(
  '/transactions/:id/payment',
  requireActiveSubscription,
  validate({ params: z.object({ id: zUuid }) }),
  async (req, res) => {
    const scope = await readScope(req);
    const tx = await getTransaction(req.v.params.id, scope);
    const payment = await startSalePayment(tx);
    await audit(req, 'transaction.payment_link', { entity: 'transaction', entityId: tx.id });
    res.status(201).json(payment);
  }
);

registryRouter.get('/transactions/:id/payment', validate({ params: z.object({ id: zUuid }) }), async (req, res) => {
  const scope = await readScope(req);
  const tx = await getTransaction(req.v.params.id, scope);
  res.json(await pollSalePayment(tx));
});

/* -------------------------------- États -------------------------------- */

registryRouter.get(
  '/stats/summary',
  validate({
    query: z.object({
      type: z.enum(['stock_in', 'purchase', 'sale']).default('sale'),
      shop_id: zUuid.optional(),
      ...zDateRange
    })
  }),
  async (req, res) => {
    const scope = await readScope(req, req.v.query.shop_id);
    res.json(await salesSummary(scope, req.v.query));
  }
);

registryRouter.get(
  '/stats/balance',
  validate({ query: z.object({ shop_id: zUuid.optional(), ...zDateRange }) }),
  async (req, res) => {
    const scope = await readScope(req, req.v.query.shop_id);
    res.json(await balanceSummary(scope, req.v.query));
  }
);
