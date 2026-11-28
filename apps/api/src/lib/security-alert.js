import { query } from '../db.js';
import { logger } from '../logger.js';
import { sendSms } from './sms.js';
import { sendEmail, emailLayout } from './mailer.js';

/**
 * Alerte de sécurité « nouvelle SIM / appareil volé ».
 *
 * Les contacts de sécurité sont renseignés au linkage (device_registrations.security_phone /
 * security_email). À défaut, on retombe sur les contacts de secours du compte usager
 * (consumers.emergency_number / email). L'alerte part par SMS et e-mail, et chaque envoi est
 * journalisé dans security_alerts. Ne lève jamais : l'appelant peut l'« oublier ».
 */

/** Résout les contacts de sécurité et le libellé de l'appareil le plus récent lié à ce device. */
export async function securityContactsForDevice(deviceId) {
  if (!deviceId) return null;
  const { rows } = await query(
    `SELECT r.id AS registration_id, r.security_phone, r.security_email,
            c.full_name AS owner_name, c.emergency_number, c.email AS owner_email,
            d.imei1, d.serial_number,
            COALESCE(b.name, d.brand_label) AS brand, COALESCE(m.name, d.model_label) AS model
       FROM device_registrations r
       JOIN devices d ON d.id = r.device_id
       JOIN consumers c ON c.id = r.consumer_id
       LEFT JOIN brands b ON b.id = d.brand_id
       LEFT JOIN models m ON m.id = d.model_id
      WHERE r.device_id = $1
      ORDER BY (r.status = 'active') DESC, r.acquired_at DESC
      LIMIT 1`,
    [deviceId]
  );
  const r = rows[0];
  if (!r) return null;
  return {
    registrationId: r.registration_id,
    phone: r.security_phone || r.emergency_number || null,
    email: r.security_email || r.owner_email || null,
    ownerName: r.owner_name || '',
    imei: r.imei1 || r.serial_number || null,
    deviceLabel: [r.brand, r.model].filter(Boolean).join(' ') || null
  };
}

async function logAlert(row) {
  try {
    await query(
      `INSERT INTO security_alerts (registration_id, device_id, block_request_id, imei, new_sim_msisdn, channel, target, status, detail, source)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        row.registrationId ?? null,
        row.deviceId ?? null,
        row.blockRequestId ?? null,
        row.imei ?? null,
        row.newNumber ?? null,
        row.channel,
        row.target ?? null,
        row.status,
        row.detail ?? null,
        row.source ?? null
      ]
    );
  } catch (err) {
    logger.warn({ err: err.message }, 'security_alerts: journalisation impossible');
  }
}

/**
 * Notifie les contacts de sécurité d'un appareil.
 * @param {object} p
 * @param {object} p.contacts   résultat de securityContactsForDevice()
 * @param {string} [p.newNumber] nouveau numéro de SIM détecté / communiqué
 * @param {string} [p.operator]  opérateur de la nouvelle SIM
 * @param {string}  p.source     'app_sim_change' | 'operator'
 * @param {string} [p.deviceId]
 * @param {string} [p.blockRequestId]
 * @returns {Promise<{sms, email}>}
 */
export async function notifySecurityContacts({ contacts, newNumber = null, operator = null, source, deviceId = null, blockRequestId = null }) {
  if (!contacts) return { sms: { sent: false, reason: 'NO_CONTACTS' }, email: { sent: false, reason: 'NO_CONTACTS' } };
  const label = contacts.deviceLabel ? `votre appareil ${contacts.deviceLabel}` : 'votre appareil';
  const imeiTxt = contacts.imei ? ` (IMEI ${contacts.imei})` : '';
  const detail = [newNumber ? `nouveau numéro ${newNumber}` : null, operator ? `opérateur ${operator}` : null].filter(Boolean).join(', ');
  const base = { registrationId: contacts.registrationId, deviceId, blockRequestId, imei: contacts.imei, newNumber, source };

  // --- SMS ---
  let sms = { sent: false, reason: 'NO_TARGET' };
  if (contacts.phone) {
    const message = `[gaRAN] ALERTE: une nouvelle carte SIM a ete detectee sur ${label}${imeiTxt}.${newNumber ? ` Nouveau numero: ${newNumber}.` : ''} Si vous ne l'avez pas signale vole, faites-le vite et prevenez la police.`;
    sms = await sendSms({ to: contacts.phone, message }).catch((e) => ({ sent: false, reason: e.message }));
    await logAlert({ ...base, channel: 'sms', target: contacts.phone, status: sms.sent ? 'sent' : 'failed', detail: sms.reason ?? sms.id ?? detail });
  } else {
    await logAlert({ ...base, channel: 'sms', target: null, status: 'skipped', detail: 'aucun numéro de sécurité' });
  }

  // --- E-mail ---
  let email = { sent: false, reason: 'NO_TARGET' };
  if (contacts.email) {
    email = await sendEmail({
      to: contacts.email,
      subject: 'gaRAN — alerte : nouvelle carte SIM sur votre appareil',
      html: emailLayout({
        title: 'Nouvelle carte SIM détectée',
        bodyHtml: `<p>Bonjour ${contacts.ownerName || ''},</p>
          <p>Une <strong>nouvelle carte SIM</strong> vient d'être détectée sur ${label}${imeiTxt}${detail ? ` — ${detail}` : ''}.</p>
          <p>Si c'est vous (changement d'opérateur ou nouvelle SIM), ignorez ce message.</p>
          <p><strong>Si ce n'est pas vous</strong>, votre appareil a probablement été volé : signalez-le immédiatement dans l'app gaRAN, transmettez ce nouveau numéro à la police, et prévenez votre opérateur.</p>`
      }),
      text: `Nouvelle carte SIM détectée sur ${label}${imeiTxt}${detail ? ` (${detail})` : ''}. Si ce n'est pas vous, signalez un vol immédiatement et prévenez la police.`
    }).catch((e) => ({ sent: false, reason: e.message }));
    await logAlert({ ...base, channel: 'email', target: contacts.email, status: email.sent ? 'sent' : 'failed', detail: email.reason ?? email.id ?? detail });
  } else {
    await logAlert({ ...base, channel: 'email', target: null, status: 'skipped', detail: 'aucun e-mail de sécurité' });
  }

  return { sms, email };
}
