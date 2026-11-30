import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Badge, ErrorBox } from '../components/ui.jsx';
import { certificateHtml, certifiedReceiptHtml } from '../certificate.js';
import { date, dateTime } from '../format.js';

/** Génère un document certifié gaRAN (certificat ou reçu) et ouvre la fenêtre d'impression / PDF. */
async function generateDoc(kind, owner, device) {
  const verifyUrl = `${window.location.origin}/verifier?imei=${encodeURIComponent(device.imei1)}`;
  const qrSvg = await QRCode.toString(verifyUrl, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }).catch(() => '');
  const dev = { ...device, acquired_at_fmt: date(device.acquired_at), acquired_at_dt: dateTime(device.acquired_at) };
  const html = kind === 'cert' ? certificateHtml({ owner, device: dev, qrSvg }) : certifiedReceiptHtml({ owner, device: dev, qrSvg });
  const w = window.open('', '_blank');
  if (w) { w.document.write(html); w.document.close(); w.focus(); setTimeout(() => w.print(), 400); }
}

/** Ouvre une pièce jointe (reçu, photo du carton) via l'API authentifiée. */
function DocButton({ docKey, label }) {
  const [url, setUrl] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);
  if (!docKey) return <span className="muted small">{label} : absent</span>;
  if (!url) {
    return (
      <button
        className="btn secondary small"
        type="button"
        onClick={async () => {
          try {
            setUrl(URL.createObjectURL(await api.blob('/admin/documents', { key: docKey })));
          } catch (e) {
            setError(e);
          }
        }}
      >
        Voir {label.toLowerCase()}
      </button>
    );
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className="btn secondary small">
      Ouvrir {label.toLowerCase()} ↗{error ? ` (${error.message})` : ''}
    </a>
  );
}

export function ConsumerDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { can } = useAuth();
  const { data: c, error, isLoading } = useQuery({ queryKey: ['consumer', id], queryFn: () => api.get(`/admin/consumers/${id}`) });
  const toggle = useMutation({
    mutationFn: (status) => api.patch(`/admin/consumers/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['consumer', id] })
  });
  const [attachImei, setAttachImei] = useState('');
  const attach = useMutation({
    mutationFn: (imei) => api.post(`/admin/consumers/${id}/devices`, { imei }),
    onSuccess: () => { setAttachImei(''); qc.invalidateQueries({ queryKey: ['consumer', id] }); }
  });

  if (isLoading) return <div className="empty">Chargement…</div>;
  if (error) return <ErrorBox error={error} />;

  return (
    <>
      <div className="page-head">
        <div>
          <Link to="/usagers" className="small">← Usagers</Link>
          <h1 style={{ marginTop: 6 }}>{c.full_name} <span className={`badge ${c.status === 'active' ? 'ok' : 'muted'}`}>{c.status === 'active' ? 'Actif' : 'Désactivé'}</span></h1>
          <p>{c.phone}{c.email ? ` · ${c.email}` : ''} · inscrit le {dateTime(c.created_at)}</p>
          {c.emergency_number ? <p className="small">Numéro de secours : <strong>{c.emergency_number}</strong>{c.emergency_name ? ` (${c.emergency_name})` : ''}</p> : null}
        </div>
        {can('superadmin', 'admin') ? (
          <button className="btn secondary" type="button" onClick={() => toggle.mutate(c.status === 'active' ? 'disabled' : 'active')} disabled={toggle.isPending}>
            {c.status === 'active' ? 'Désactiver le compte' : 'Réactiver le compte'}
          </button>
        ) : null}
      </div>
      <ErrorBox error={toggle.error} />

      <div className="card">
        <h2>Téléphones enregistrés ({c.devices.length})</h2>
        {can('superadmin', 'admin') ? (
          <div style={{ border: '1px dashed var(--line)', borderRadius: 10, padding: 12, marginBottom: 12 }}>
            <strong className="small">Rattacher un appareil à ce compte</strong>
            <p className="muted small" style={{ margin: '4px 0 8px' }}>
              Pour un téléphone déjà vendu mais non lié (ou lié à un mauvais compte). Saisissez l’IMEI : l’appareil est détaché de son détenteur actuel et rattaché à {c.full_name}.
            </p>
            <form
              style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
              onSubmit={(e) => { e.preventDefault(); if (/^\d{15}$/.test(attachImei)) attach.mutate(attachImei); }}
            >
              <input
                className="input mono"
                style={{ flex: '1 1 220px' }}
                inputMode="numeric"
                maxLength={15}
                placeholder="IMEI (15 chiffres)"
                value={attachImei}
                onChange={(e) => setAttachImei(e.target.value.replace(/\D/g, '').slice(0, 15))}
              />
              <button className="btn" type="submit" disabled={!/^\d{15}$/.test(attachImei) || attach.isPending}>
                {attach.isPending ? 'Rattachement…' : 'Rattacher'}
              </button>
            </form>
            <ErrorBox error={attach.error} />
          </div>
        ) : null}
        {c.devices.length === 0 ? <div className="empty">Aucun téléphone enregistré</div> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {c.devices.map((d) => (
              <div key={d.registration_id} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 14 }}>
                <div className="section-head" style={{ marginBottom: 6 }}>
                  <div>
                    <strong>{d.brand} {d.model}</strong>{' '}
                    <span className={`badge ${d.status === 'active' ? 'ok' : 'muted'}`}>{d.status === 'active' ? 'Lié' : 'Délié'}</span>
                    {d.device_status !== 'active' ? <Badge kind="deviceStatus" value={d.device_status} /> : null}
                    <div className="mono small"><Link to={`/imei/${d.imei1}`}>{d.imei1}</Link>{d.imei2 ? ` · ${d.imei2}` : ''}</div>
                  </div>
                  <div className="muted small" style={{ textAlign: 'right' }}>
                    Lié le {date(d.acquired_at)}{d.released_at ? ` · délié le ${date(d.released_at)}` : ''}
                  </div>
                </div>
                <dl className="dl">
                  <dt>E-mail de l’appareil</dt><dd>{d.account_email || '—'}</dd>
                  <dt>Lieu d’achat</dt><dd>{d.purchase_place || '—'}</dd>
                  <dt>Marchand déclaré</dt><dd>{d.merchant_name || '—'}</dd>
                  <dt>N° de reçu</dt><dd>{d.receipt_number || '—'}</dd>
                  <dt>Abonnement</dt><dd>{d.subscription_expires_at && new Date(d.subscription_expires_at) > new Date() ? `Actif jusqu’au ${date(d.subscription_expires_at)}` : 'À activer'}</dd>
                </dl>
                <div className="actions" style={{ justifyContent: 'flex-start', marginTop: 8, flexWrap: 'wrap' }}>
                  <DocButton docKey={d.receipt_key} label="Reçu" />
                  <DocButton docKey={d.box_photo_key} label="Photo du carton" />
                  <button className="btn small" type="button" onClick={() => generateDoc('cert', { full_name: c.full_name, phone: c.phone, email: c.email }, d)}>
                    Certificat gaRAN
                  </button>
                  <button className="btn secondary small" type="button" onClick={() => generateDoc('receipt', { full_name: c.full_name, phone: c.phone, email: c.email }, d)}>
                    Reçu certifié
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <h2>Cartes SIM vues ({c.sim_events?.length ?? 0})</h2>
        {!c.sim_events?.length ? <div className="empty">Aucune carte SIM signalée</div> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Numéro</th><th>Opérateur</th><th>Appareil</th><th>IP</th><th>Contexte</th></tr></thead>
              <tbody>
                {c.sim_events.map((s) => (
                  <tr key={s.id} style={s.after_theft ? { background: 'var(--danger-bg, #fde8e8)' } : undefined}>
                    <td className="small">{dateTime(s.created_at)}</td>
                    <td className="mono">{s.phone_number || '—'}<div className="muted small">{s.sim_id}</div></td>
                    <td className="small">{s.operator || '—'}</td>
                    <td className="small">{s.device_imei ? <Link className="mono" to={`/imei/${s.device_imei}`}>{s.device_imei}</Link> : '—'}</td>
                    <td className="mono small">{s.ip || '—'}</td>
                    <td>{s.after_theft ? <span className="badge danger">Après vol</span> : <span className="badge muted">Normal</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h2>Journal de connexion ({c.connections?.length ?? 0})</h2>
        {!c.connections?.length ? <div className="empty">Aucune connexion enregistrée</div> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Action</th><th>Adresse IP</th></tr></thead>
              <tbody>
                {c.connections.map((l, i) => (
                  <tr key={i}>
                    <td className="small">{dateTime(l.created_at)}</td>
                    <td className="mono small">{l.action}</td>
                    <td className="mono small">{l.ip || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
