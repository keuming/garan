import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { api } from '../api.js';
import { ErrorBox } from '../components/ui.jsx';
import { dateTime, date } from '../format.js';

const CSS = `
.dossier { max-width: 800px; margin: 0 auto; padding: 24px; color: #1b2430; font-size: 13px; line-height: 1.5; }
.dossier .bar { height: 6px; background: linear-gradient(90deg,#3D1A78,#24104A); border-radius: 3px; }
.dossier .head { display:flex; justify-content:space-between; align-items:flex-start; margin: 10px 0 6px; }
.dossier .org { font-weight: 800; color:#24104A; }
.dossier .org small { display:block; font-weight:600; color:#6B6880; }
.dossier h1 { font-size: 18px; color:#24104A; margin: 10px 0 2px; }
.dossier .ref { color:#6B6880; font-size: 12px; }
.dossier h2 { font-size: 13px; color:#3D1A78; border-bottom:1px solid #e6e0f2; padding-bottom:3px; margin: 16px 0 6px; }
.dossier table { width:100%; border-collapse:collapse; }
.dossier td { padding: 3px 0; vertical-align: top; }
.dossier td.k { color:#6B6880; width: 230px; }
.dossier td.v { font-weight: 600; }
.dossier .mono { font-family: ui-monospace, Menlo, monospace; }
.dossier .foot { margin-top: 18px; border-top:1px solid #e6e0f2; padding-top: 8px; color:#6B6880; font-size: 11px; }
.dossier .toolbar { text-align:right; margin-bottom: 8px; }
.dossier .warn { color:#A47E22; }
@media print { .dossier .toolbar { display:none; } .dossier { max-width: none; padding: 0; } body { background:#fff; } }
`;

function Row({ k, v, mono }) {
  return <tr><td className="k">{k}</td><td className={`v ${mono ? 'mono' : ''}`}>{v || '—'}</td></tr>;
}

export function DossierRequisition() {
  const { id } = useParams();
  const { data: d, error } = useQuery({ queryKey: ['dossier', id], queryFn: () => api.get(`/admin/block-requests/${id}/dossier`) });
  if (error) return <div className="dossier"><ErrorBox error={error} /></div>;
  if (!d) return <div className="dossier"><div className="empty">Chargement…</div></div>;
  const br = d.block;
  const o = d.owner || {};
  const tr = d.theft || {};
  const appareil = [o.brand, o.model].filter(Boolean).join(' ') || [br.brand_label, br.model_label].filter(Boolean).join(' ') || '—';

  return (
    <div className="dossier">
      <style>{CSS}</style>
      <div className="toolbar">
        <button className="btn" type="button" onClick={() => window.print()}>Imprimer / PDF</button>
      </div>
      <div className="bar" />
      <div className="head">
        <div className="org">COMPAGNIE DES SERVICES NUMÉRIQUES (CSN-SOLUTIONS)<small>Solution gaRAN — registre de propriété et de sécurité des appareils mobiles</small></div>
        <div className="org" style={{ textAlign: 'right' }}>ga<span style={{ color: '#00C271' }}>RAN</span></div>
      </div>
      <h1>Dossier de réquisition — appareil mobile volé</h1>
      <div className="ref">Référence gaRAN : <span className="mono">{br.id}</span> · Édité le {date(new Date().toISOString())}</div>

      <h2>Appareil</h2>
      <table><tbody>
        <Row k="IMEI 1" v={br.imei} mono />
        <Row k="IMEI 2" v={br.imei2} mono />
        <Row k="Marque / Modèle" v={appareil} />
      </tbody></table>

      <h2>Propriétaire certifié (registre gaRAN)</h2>
      <table><tbody>
        <Row k="Nom et prénoms" v={o.full_name || br.owner_name} />
        <Row k="Téléphone" v={o.phone || br.owner_phone} />
        <Row k="E-mail" v={o.email} />
        <Row k="Certificat de propriété n°" v={o.registration_id} mono />
        <Row k="Appareil lié depuis le" v={o.acquired_at ? date(o.acquired_at) : null} />
      </tbody></table>

      <h2>Déclaration de vol / perte</h2>
      <table><tbody>
        <Row k="Type" v={tr.kind === 'lost' ? 'Perte' : 'Vol'} />
        <Row k="N° de plainte police" v={tr.police_report_number || br.police_report_number} />
        <Row k="Déclarant" v={tr.reporter_name} />
        <Row k="Pièce d'identité" v={tr.id_doc_type ? `${tr.id_doc_type} ${tr.id_doc_number || ''}` : null} />
        <Row k="Circonstances" v={tr.description} />
      </tbody></table>

      <h2>Réquisition</h2>
      <table><tbody>
        <Row k="Référence de réquisition" v={br.requisition_ref || <span className="warn">EN ATTENTE</span>} />
        <Row k="Autorité" v={br.requisition_authority} />
        <Row k="Date" v={br.requisition_at ? dateTime(br.requisition_at) : null} />
      </tbody></table>

      <h2>Donnée opérateur (communiquée sous réquisition)</h2>
      <table><tbody>
        <Row k="Nouveau numéro (SIM)" v={br.new_sim_msisdn} mono />
        <Row k="Localisation" v={br.new_sim_location} />
        <Row k="Opérateur" v={br.operator} />
      </tbody></table>

      <h2>Chronologie</h2>
      <table><tbody>
        <Row k="Demande créée" v={br.created_at ? dateTime(br.created_at) : null} />
        <Row k="Transmise aux opérateurs" v={br.transmitted_at ? dateTime(br.transmitted_at) : null} />
        <Row k="Réquisition enregistrée" v={br.requisition_at ? dateTime(br.requisition_at) : null} />
        <Row k="Alerte nouvelle SIM" v={br.sim_alert_sent_at ? dateTime(br.sim_alert_sent_at) : null} />
        <Row k="Appareil récupéré" v={br.recovered_at ? dateTime(br.recovered_at) : null} />
        <Row k="Restitué au propriétaire" v={br.restituted_at ? dateTime(br.restituted_at) : null} />
      </tbody></table>

      <div className="foot">
        Objet : interpellation de l'auteur et restitution de l'appareil à son propriétaire certifié. Toute donnée ci-dessus est communiquée dans le strict cadre légal, sous réquisition judiciaire, et destinée aux seules autorités compétentes.
        <br />COMPAGNIE DES SERVICES NUMÉRIQUES (CSN-SOLUTIONS) — gaRAN — Document confidentiel.
      </div>
    </div>
  );
}
