import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Badge, ErrorBox, Pager } from '../components/ui.jsx';
import { dateTime, date, LABELS } from '../format.js';

const KIND_TABS = [
  { value: '', label: 'Toutes' },
  { value: 'subscription', label: 'Souscriptions' },
  { value: 'theft_loss', label: 'Perte / vol' },
  { value: 'fault', label: 'Pannes' }
];

const waLink = (phone) => {
  const d = String(phone || '').replace(/\D/g, '');
  if (!d) return null;
  return `https://wa.me/${d.length <= 10 ? '225' + d : d}`;
};

function DeviceCell({ r }) {
  const parts = [LABELS.deviceType[r.device_type] ?? r.device_type, [r.brand, r.model].filter(Boolean).join(' ')].filter(Boolean);
  return (
    <div className="small">
      {parts.length ? <div>{parts.join(' · ')}</div> : <span className="muted">—</span>}
      {r.imei ? <div className="muted mono">IMEI {r.imei}</div> : null}
      {r.serial_number ? <div className="muted mono">S/N {r.serial_number}</div> : null}
    </div>
  );
}

function DetailCell({ r }) {
  return (
    <div className="small">
      {r.kind === 'subscription' && r.profile ? <div>Profil : {LABELS.siteRequestProfile[r.profile] ?? r.profile}</div> : null}
      {r.kind === 'theft_loss' && r.incident ? <div>{LABELS.incidentKind[r.incident] ?? r.incident}</div> : null}
      {r.incident_at ? <div className="muted">Le {date(r.incident_at)}</div> : null}
      {r.city ? <div className="muted">{r.city}</div> : null}
      {r.message ? (
        <div className="muted" title={r.message} style={{ maxWidth: 260, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          “{r.message}”
        </div>
      ) : null}
    </div>
  );
}

export function SiteRequests() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('new');
  const [page, setPage] = useState(1);
  const { data, error, isLoading } = useQuery({
    queryKey: ['site-requests', kind, status, page],
    queryFn: () => api.get('/admin/site-requests', { kind, status, page, limit: 20 }),
    placeholderData: keepPreviousData
  });
  const update = useMutation({
    mutationFn: ({ id, ...body }) => api.patch(`/admin/site-requests/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-requests'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    }
  });
  const canHandle = can('superadmin', 'admin');

  function setStatusOf(r, s) {
    update.mutate({ id: r.id, status: s });
  }
  function note(r) {
    const n = window.prompt('Note interne :', r.admin_note ?? '');
    if (n === null) return;
    update.mutate({ id: r.id, admin_note: n });
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Demandes du site</h1>
          <p>Formulaires reçus depuis le site vitrine : souscriptions, déclarations de perte/vol et demandes de réparation.</p>
        </div>
        <select className="input" style={{ width: 'auto' }} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Statut">
          <option value="">Tous les statuts</option>
          {Object.entries(LABELS.siteRequestStatus).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <div className="toolbar" style={{ marginBottom: 14 }}>
        {KIND_TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            className={`btn small ${kind === t.value ? '' : 'secondary'}`}
            onClick={() => { setKind(t.value); setPage(1); }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ErrorBox error={error || update.error} />
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Reçue le</th><th>Type</th><th>Demandeur</th><th>Appareil</th><th>Détail</th><th>Statut</th>{canHandle ? <th /> : null}</tr>
          </thead>
          <tbody>
            {isLoading ? <tr><td colSpan={7} className="empty">Chargement…</td></tr> : null}
            {data?.items.map((r) => (
              <tr key={r.id}>
                <td>{dateTime(r.created_at)}</td>
                <td><Badge kind="siteRequestKind" value={r.kind} /></td>
                <td>
                  {r.full_name}
                  <div className="muted small">
                    <a href={`tel:${r.phone}`}>{r.phone}</a>
                    {waLink(r.phone) ? <> · <a href={waLink(r.phone)} target="_blank" rel="noreferrer">WhatsApp</a></> : null}
                  </div>
                  {r.email ? <div className="muted small"><a href={`mailto:${r.email}`}>{r.email}</a></div> : null}
                </td>
                <td>{r.kind === 'theft_loss' && r.imei ? <Link className="mono" to={`/imei/${r.imei}`}>{r.imei}</Link> : <DeviceCell r={r} />}</td>
                <td><DetailCell r={r} /></td>
                <td>
                  <Badge kind="siteRequestStatus" value={r.status} />
                  {r.admin_note ? <div className="muted small" title={r.admin_note} style={{ maxWidth: 200, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.admin_note}</div> : null}
                  {r.handled_by_name ? <div className="muted small">par {r.handled_by_name}</div> : null}
                </td>
                {canHandle ? (
                  <td>
                    <div className="toolbar">
                      {r.status === 'new' ? <button className="btn small" type="button" onClick={() => setStatusOf(r, 'in_progress')}>Prendre en charge</button> : null}
                      {r.status === 'in_progress' ? <button className="btn small" type="button" onClick={() => setStatusOf(r, 'resolved')}>Résolue</button> : null}
                      {r.status !== 'closed' && r.status !== 'resolved' ? <button className="btn secondary small" type="button" onClick={() => setStatusOf(r, 'closed')}>Classer</button> : null}
                      {r.status === 'resolved' || r.status === 'closed' ? <button className="btn secondary small" type="button" onClick={() => setStatusOf(r, 'new')}>Rouvrir</button> : null}
                      <button className="btn secondary small" type="button" onClick={() => note(r)}>Note</button>
                    </div>
                  </td>
                ) : null}
              </tr>
            ))}
            {data && !data.items.length ? <tr><td colSpan={7} className="empty">Aucune demande</td></tr> : null}
          </tbody>
        </table>
      </div>
      {data ? <Pager page={data.page} limit={data.limit} total={data.total} onPage={setPage} /> : null}
    </>
  );
}
