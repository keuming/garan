import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db.js';
import { notFound } from '../lib/errors.js';
import { maskImei } from '../lib/imei.js';
import { audit } from '../lib/audit.js';
import { storage } from '../lib/storage.js';
import { photoUrl } from './listings.routes.js';
import { validate, zDocNumber, zDocType, zImei, zOptionalEmail, zPhone, zText } from '../lib/validate.js';
import { publicLimiter, reportLimiter } from '../middleware/rateLimit.js';

/**
 * Endpoints publics (sans compte) :
 * - vérification du statut d'un IMEI avant un achat entre particuliers ;
 * - vérification d'un certificat de propriété (QR code du reçu) ;
 * - déclaration de vol ou de perte par le propriétaire.
 */
export const publicRouter = Router();

const maskName = (name) =>
  String(name)
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => `${w[0].toUpperCase()}${'•'.repeat(Math.max(2, Math.min(w.length - 1, 6)))}`)
    .join(' ');

publicRouter.get('/imei/:imei', publicLimiter, validate({ params: z.object({ imei: zImei }) }), async (req, res) => {
  const { rows } = await query(
    `SELECT d.status, COALESCE(b.name, d.brand_label) AS brand, COALESCE(m.name, d.model_label) AS model
     FROM devices d LEFT JOIN brands b ON b.id = d.brand_id LEFT JOIN models m ON m.id = d.model_id
     WHERE d.imei1 = $1 OR d.imei2 = $1`,
    [req.v.params.imei]
  );
  const d = rows[0];
  const result = !d ? 'unknown' : d.status === 'active' ? 'clean' : 'reported';
  res.json({
    imei: maskImei(req.v.params.imei),
    result,
    brand: d?.brand ?? null,
    model: d?.model ?? null,
    message:
      result === 'reported'
        ? 'Ce téléphone est signalé volé ou perdu. Ne l’achetez pas.'
        : result === 'clean'
          ? 'Ce téléphone est enregistré et n’est pas signalé.'
          : 'Ce téléphone n’est pas encore enregistré dans gaRAN.'
  });
});

// Vérification publique d'un appareil électronique (ordinateur, tablette, autre) par numéro de série.
publicRouter.get('/serial/:serial', publicLimiter, validate({ params: z.object({ serial: z.string().trim().min(3).max(64) }) }), async (req, res) => {
  const { rows } = await query(
    `SELECT d.status, d.device_type, COALESCE(b.name, d.brand_label) AS brand, COALESCE(m.name, d.model_label) AS model
     FROM devices d LEFT JOIN brands b ON b.id = d.brand_id LEFT JOIN models m ON m.id = d.model_id
     WHERE upper(d.serial_number) = upper($1)`,
    [req.v.params.serial]
  );
  const d = rows[0];
  const result = !d ? 'unknown' : d.status === 'active' ? 'clean' : 'reported';
  res.json({
    serial: req.v.params.serial,
    device_type: d?.device_type ?? null,
    result,
    brand: d?.brand ?? null,
    model: d?.model ?? null,
    message:
      result === 'reported'
        ? 'Cet appareil est signalé volé ou perdu. Ne l’achetez pas.'
        : result === 'clean'
          ? 'Cet appareil est enregistré et n’est pas signalé.'
          : 'Cet appareil n’est pas encore enregistré dans gaRAN.'
  });
});

publicRouter.get(
  '/certificates/:code',
  publicLimiter,
  validate({ params: z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{10}$/, 'Code invalide') }) }),
  async (req, res) => {
    const { rows } = await query(
      `SELECT t.receipt_number, t.type, t.condition, t.occurred_at, t.device_id, t.person_id,
              d.imei1, d.device_type, d.serial_number, d.status AS device_status, d.owner_type, d.owner_person_id,
              COALESCE(b.name, d.brand_label) AS brand, COALESCE(m.name, d.model_label) AS model,
              s.name AS shop_name, s.city AS shop_city, s.district AS shop_district,
              p.full_name
       FROM transactions t
       JOIN devices d ON d.id = t.device_id
       LEFT JOIN brands b ON b.id = d.brand_id
       LEFT JOIN models m ON m.id = d.model_id
       JOIN shops s ON s.id = t.shop_id
       LEFT JOIN persons p ON p.id = t.person_id
       WHERE t.verification_code = $1 AND t.type = 'sale'`,
      [req.v.params.code]
    );
    const t = rows[0];
    if (!t) throw notFound('Certificat introuvable');
    res.json({
      valid: true,
      receipt_number: t.receipt_number,
      sold_at: t.occurred_at,
      condition: t.condition,
      device: { brand: t.brand, model: t.model, device_type: t.device_type, imei: t.imei1 ? maskImei(t.imei1) : null, serial_number: t.serial_number ?? null, status: t.device_status },
      shop: { name: t.shop_name, city: t.shop_city, district: t.shop_district },
      buyer: maskName(t.full_name),
      is_current_owner: t.owner_type === 'person' && t.owner_person_id === t.person_id
    });
  }
);

/* ----------------------- Registre public des volés ---------------------- */

// Liste des téléphones signalés volés/perdus (visible par tous : alerte réseau gaRAN).
publicRouter.get(
  '/stolen-devices',
  publicLimiter,
  validate({ query: z.object({ q: z.string().trim().max(40).optional() }) }),
  async (req, res) => {
    const params = [];
    let where = "d.status IN ('stolen', 'lost')";
    if (req.v.query.q) {
      const digits = req.v.query.q.replace(/\D/g, '');
      if (digits) {
        params.push(digits);
        where += ` AND (d.imei1 LIKE $${params.length} || '%' OR d.imei2 LIKE $${params.length} || '%')`;
      }
    }
    const { rows } = await query(
      `SELECT d.imei1, d.imei2, d.status AS kind, COALESCE(b.name, d.brand_label) AS brand, COALESCE(m.name, d.model_label) AS model,
              (SELECT max(tr.created_at) FROM theft_reports tr WHERE tr.device_id = d.id AND tr.status = 'confirmed') AS reported_at
       FROM devices d LEFT JOIN brands b ON b.id = d.brand_id LEFT JOIN models m ON m.id = d.model_id
       WHERE ${where}
       ORDER BY reported_at DESC NULLS LAST
       LIMIT 200`,
      params
    );
    res.json({
      items: rows.map((r) => ({ imei1: r.imei1, imei2: r.imei2, brand: r.brand, model: r.model, kind: r.kind, reported_at: r.reported_at }))
    });
  }
);

/* ----------------------- Vitrine publique boutique ---------------------- */

// Photo d'un article de disponibilité (publique, mise en cache).
publicRouter.get(
  '/media',
  publicLimiter,
  validate({ query: z.object({ key: z.string().regex(/^listings\/[0-9a-f-]{36}\/\d{6}\/[0-9a-f-]{36}\.(jpg|png|webp)$/) }) }),
  async (req, res) => {
    const stream = await storage.getStream(req.v.query.key);
    const ext = path.extname(req.v.query.key).slice(1);
    const types = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
    res.set({ 'Content-Type': types[ext] ?? 'application/octet-stream', 'Cache-Control': 'public, max-age=86400', 'Content-Disposition': 'inline' });
    stream.pipe(res);
  }
);

// Vitrine d'une boutique : articles disponibles + contact (pour le partage sur les réseaux).
publicRouter.get(
  '/shops/:id',
  publicLimiter,
  validate({ params: z.object({ id: z.string().uuid() }) }),
  async (req, res) => {
    const shop = (
      await query(
        `SELECT s.id, s.name, s.phone, s.city, s.district, o.name AS org_name
         FROM shops s JOIN organizations o ON o.id = s.organization_id
         WHERE s.id = $1 AND s.status = 'active'`,
        [req.v.params.id]
      )
    ).rows[0];
    if (!shop) throw notFound('Boutique introuvable');
    const { rows } = await query(
      `SELECT l.id, l.title, l.description, l.price, l.quantity, l.photo_key,
              COALESCE(b.name, l.brand_label) AS brand, COALESCE(m.name, l.model_label) AS model
       FROM listings l LEFT JOIN brands b ON b.id = l.brand_id LEFT JOIN models m ON m.id = l.model_id
       WHERE l.shop_id = $1 AND l.status = 'active' AND l.quantity > 0
       ORDER BY l.created_at DESC`,
      [req.v.params.id]
    );
    res.json({
      shop: { id: shop.id, name: shop.name, phone: shop.phone, city: shop.city, district: shop.district, org_name: shop.org_name },
      items: rows.map((r) => ({
        id: r.id,
        title: r.title,
        brand: r.brand,
        model: r.model,
        description: r.description,
        price: Number(r.price),
        quantity: r.quantity,
        photo_url: photoUrl(r.photo_key, req)
      }))
    });
  }
);

publicRouter.post(
  '/theft-reports',
  reportLimiter,
  validate({
    body: z.object({
      imei: zImei,
      kind: z.enum(['stolen', 'lost']).default('stolen'),
      reporter_name: zText(120),
      reporter_phone: zPhone,
      id_doc_type: zDocType,
      id_doc_number: zDocNumber,
      police_report_number: z.string().trim().max(60).optional().nullable(),
      description: z.string().trim().max(1000).optional().nullable()
    })
  }),
  async (req, res) => {
    const b = req.v.body;
    const result = await withTransaction(async (c) => {
      const { rows } = await c.query(
        `SELECT d.id, d.owner_type, p.id_doc_type, upper(p.id_doc_number) AS id_doc_number
         FROM devices d LEFT JOIN persons p ON p.id = d.owner_person_id
         WHERE d.imei1 = $1 OR d.imei2 = $1
         FOR UPDATE OF d`,
        [b.imei]
      );
      const d = rows[0];
      // Confirmation automatique si le déclarant présente la pièce du propriétaire enregistré.
      const autoConfirm =
        d?.owner_type === 'person' && d.id_doc_type === b.id_doc_type && d.id_doc_number === b.id_doc_number;
      const { rows: rep } = await c.query(
        `INSERT INTO theft_reports (device_id, imei, kind, reporter_name, reporter_phone, id_doc_type, id_doc_number,
                                    police_report_number, description, status, auto_confirmed)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
        [
          d?.id ?? null,
          b.imei,
          b.kind,
          b.reporter_name,
          b.reporter_phone,
          b.id_doc_type,
          b.id_doc_number,
          b.police_report_number ?? null,
          b.description ?? null,
          autoConfirm ? 'confirmed' : 'pending',
          autoConfirm
        ]
      );
      if (autoConfirm) await c.query(`UPDATE devices SET status = $2 WHERE id = $1`, [d.id, b.kind]);
      return { id: rep[0].id, autoConfirm };
    });
    await audit(req, 'public.theft_report', { entity: 'theft_report', entityId: result.id, meta: { auto: result.autoConfirm } });
    res.status(201).json({
      reference: result.id,
      status: result.autoConfirm ? 'confirmed' : 'pending',
      message: result.autoConfirm
        ? 'Déclaration enregistrée : le téléphone est désormais signalé dans tout le réseau gaRAN.'
        : 'Déclaration reçue. Elle sera vérifiée par notre équipe avant signalement.'
    });
  }
);

/* ------------------ Demandes du site vitrine (garan.com) ----------------- */

/**
 * Formulaires publics du site vitrine : souscription, déclaration de perte/vol,
 * déclaration de panne. Chaque envoi crée une « demande » traitée dans le back-office.
 * Aucune action automatique sur le réseau : une déclaration de perte/vol passée ici
 * est un signalement entrant que l'équipe gaRAN vérifie avant tout blocage.
 */
publicRouter.post(
  '/site-requests',
  publicLimiter,
  validate({
    body: z
      .object({
        kind: z.enum(['subscription', 'theft_loss', 'fault']),
        profile: z.enum(['consumer', 'merchant']).optional().nullable(),
        incident: z.enum(['stolen', 'lost']).optional().nullable(),
        full_name: zText(120),
        phone: zPhone,
        email: zOptionalEmail,
        city: z.string().trim().max(120).optional().nullable(),
        device_type: z.enum(['phone', 'computer', 'tablet', 'other']).optional().nullable(),
        brand: z.string().trim().max(80).optional().nullable(),
        model: z.string().trim().max(80).optional().nullable(),
        imei: z.string().trim().max(20).optional().nullable(),
        serial_number: z.string().trim().max(64).optional().nullable(),
        incident_at: z
          .string()
          .trim()
          .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide')
          .optional()
          .nullable(),
        message: z.string().trim().max(2000).optional().nullable()
      })
      .superRefine((v, ctx) => {
        if (v.kind === 'subscription' && !v.profile)
          ctx.addIssue({ code: 'custom', path: ['profile'], message: 'Indiquez si vous êtes usager ou marchand' });
        if (v.kind === 'theft_loss' && !v.incident)
          ctx.addIssue({ code: 'custom', path: ['incident'], message: 'Précisez : vol ou perte' });
        if (v.kind === 'theft_loss' && !v.imei && !v.serial_number)
          ctx.addIssue({ code: 'custom', path: ['imei'], message: 'IMEI ou numéro de série requis pour une déclaration' });
        if (v.kind === 'fault' && !v.message)
          ctx.addIssue({ code: 'custom', path: ['message'], message: 'Décrivez la panne rencontrée' });
      })
  }),
  async (req, res) => {
    const b = req.v.body;
    const { rows } = await query(
      `INSERT INTO site_requests (kind, profile, incident, full_name, phone, email, city,
                                  device_type, brand, model, imei, serial_number, incident_at, message)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING id`,
      [
        b.kind,
        b.profile ?? null,
        b.incident ?? null,
        b.full_name,
        b.phone,
        b.email ?? null,
        b.city ?? null,
        b.device_type ?? null,
        b.brand ?? null,
        b.model ?? null,
        b.imei ?? null,
        b.serial_number ?? null,
        b.incident_at ?? null,
        b.message ?? null
      ]
    );
    await audit(req, 'public.site_request', { entity: 'site_request', entityId: rows[0].id, meta: { kind: b.kind } });
    const messages = {
      subscription: 'Votre demande de souscription est bien reçue. L’équipe gaRAN vous rappelle très vite pour l’activation.',
      theft_loss: 'Votre déclaration est enregistrée. Notre équipe la traite et vous recontacte dans les plus brefs délais.',
      fault: 'Votre demande de réparation est reçue. Nous vous orientons vers un réparateur partenaire et revenons vers vous.'
    };
    res.status(201).json({ reference: rows[0].id, status: 'new', message: messages[b.kind] });
  }
);

/* ------------------ Compteur de visites du site vitrine ------------------ */

/** Enregistre une visite (page vue) du site vitrine. Anonyme, limité en débit. */
publicRouter.post(
  '/site-visit',
  publicLimiter,
  validate({
    body: z.object({
      visitor_id: z.string().trim().max(60).optional().nullable(),
      path: z.string().trim().max(200).optional().nullable(),
      referrer: z.string().trim().max(300).optional().nullable()
    })
  }),
  async (req, res) => {
    const b = req.v.body;
    await query('INSERT INTO site_visits (visitor_id, path, referrer) VALUES ($1, $2, $3)', [b.visitor_id ?? null, b.path ?? null, b.referrer ?? null]);
    res.status(201).json({ ok: true });
  }
);
