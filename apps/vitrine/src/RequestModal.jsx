import { useEffect, useState } from 'react';
import { submitSiteRequest } from './api.js';
import { Icon } from './illustrations.jsx';

const TITLES = {
  subscription: 'Souscrire à gaRAN',
  theft_loss: 'Déclarer un vol ou une perte',
  fault: 'Déclarer une panne'
};
const INTROS = {
  subscription: "Laissez vos coordonnées : l'équipe gaRAN vous rappelle pour activer votre protection.",
  theft_loss: "Signalez votre appareil. Indiquez son IMEI ou son numéro de série pour accélérer le traitement.",
  fault: "Décrivez la panne : nous vous orientons vers un réparateur partenaire gaRAN."
};
const DEVICE_TYPES = [
  { value: 'phone', label: 'Téléphone' },
  { value: 'computer', label: 'Ordinateur' },
  { value: 'tablet', label: 'Tablette' },
  { value: 'other', label: 'Autre' }
];

export function RequestModal({ kind, initial, onClose }) {
  const [form, setForm] = useState({
    profile: initial?.profile || 'consumer',
    incident: 'stolen',
    full_name: '',
    phone: '',
    email: '',
    city: '',
    device_type: 'phone',
    brand: '',
    model: '',
    imei: '',
    serial_number: '',
    incident_at: '',
    message: ''
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  function validate() {
    if (!form.full_name.trim()) return 'Votre nom est requis.';
    if (!form.phone.trim()) return 'Votre numéro de téléphone est requis.';
    if (kind === 'theft_loss' && !form.imei.trim() && !form.serial_number.trim())
      return "Indiquez l'IMEI (composez *#06#) ou le numéro de série.";
    if (kind === 'fault' && !form.message.trim()) return 'Décrivez la panne rencontrée.';
    return null;
  }

  async function onSubmit(e) {
    e.preventDefault();
    const v = validate();
    if (v) return setError(v);
    setError(null);
    setPending(true);
    const payload = { kind, full_name: form.full_name.trim(), phone: form.phone.trim() };
    if (form.email.trim()) payload.email = form.email.trim();
    if (form.city.trim()) payload.city = form.city.trim();
    if (kind === 'subscription') payload.profile = form.profile;
    if (kind === 'theft_loss') payload.incident = form.incident;
    if (kind !== 'subscription') {
      payload.device_type = form.device_type;
      if (form.brand.trim()) payload.brand = form.brand.trim();
      if (form.model.trim()) payload.model = form.model.trim();
      if (form.imei.trim()) payload.imei = form.imei.trim();
      if (form.serial_number.trim()) payload.serial_number = form.serial_number.trim();
      if (form.incident_at) payload.incident_at = form.incident_at;
    }
    if (form.message.trim()) payload.message = form.message.trim();
    try {
      const res = await submitSiteRequest(payload);
      setDone(res);
    } catch (err) {
      setError(err.message || 'Envoi impossible. Vérifiez votre connexion et réessayez.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={TITLES[kind]} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <button className="modal-close" type="button" aria-label="Fermer" onClick={onClose}>×</button>

        {done ? (
          <div className="modal-done">
            <div className="done-check"><Icon name="certificate" size={34} /></div>
            <h3>C'est enregistré&nbsp;!</h3>
            <p>{done.message}</p>
            <p className="ref">Référence&nbsp;: <b>{String(done.reference).slice(0, 8).toUpperCase()}</b></p>
            <button className="btn primary" type="button" onClick={onClose}>Terminer</button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate>
            <h3>{TITLES[kind]}</h3>
            <p className="modal-intro">{INTROS[kind]}</p>

            {kind === 'subscription' ? (
              <div className="seg" role="radiogroup" aria-label="Profil">
                {[{ v: 'consumer', l: 'Je suis un particulier' }, { v: 'merchant', l: 'Je suis un marchand' }].map((o) => (
                  <button key={o.v} type="button" className={form.profile === o.v ? 'on' : ''} onClick={() => setForm((p) => ({ ...p, profile: o.v }))}>
                    {o.l}
                  </button>
                ))}
              </div>
            ) : null}

            {kind === 'theft_loss' ? (
              <div className="seg" role="radiogroup" aria-label="Type d'incident">
                {[{ v: 'stolen', l: 'Vol' }, { v: 'lost', l: 'Perte' }].map((o) => (
                  <button key={o.v} type="button" className={form.incident === o.v ? 'on' : ''} onClick={() => setForm((p) => ({ ...p, incident: o.v }))}>
                    {o.l}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="grid2">
              <label className="field">
                <span>Nom et prénoms *</span>
                <input value={form.full_name} onChange={set('full_name')} autoComplete="name" required />
              </label>
              <label className="field">
                <span>Téléphone *</span>
                <input value={form.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" placeholder="Ex. 0700000000" required />
              </label>
              <label className="field">
                <span>E-mail</span>
                <input value={form.email} onChange={set('email')} type="email" inputMode="email" autoComplete="email" placeholder="facultatif" />
              </label>
              <label className="field">
                <span>Ville / quartier</span>
                <input value={form.city} onChange={set('city')} placeholder="facultatif" />
              </label>
            </div>

            {kind !== 'subscription' ? (
              <>
                <label className="field">
                  <span>Type d'appareil</span>
                  <select value={form.device_type} onChange={set('device_type')}>
                    {DEVICE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </label>
                <div className="grid2">
                  <label className="field">
                    <span>Marque</span>
                    <input value={form.brand} onChange={set('brand')} placeholder="Ex. Samsung, Apple…" />
                  </label>
                  <label className="field">
                    <span>Modèle</span>
                    <input value={form.model} onChange={set('model')} placeholder="Ex. Galaxy A14" />
                  </label>
                  {form.device_type === 'phone' ? (
                    <label className="field">
                      <span>IMEI {kind === 'theft_loss' ? '*' : ''}</span>
                      <input value={form.imei} onChange={set('imei')} inputMode="numeric" placeholder="Composez *#06#" />
                    </label>
                  ) : (
                    <label className="field">
                      <span>Numéro de série {kind === 'theft_loss' ? '*' : ''}</span>
                      <input value={form.serial_number} onChange={set('serial_number')} placeholder="Sous l'appareil / réglages" />
                    </label>
                  )}
                  {kind === 'theft_loss' ? (
                    <label className="field">
                      <span>Date de l'incident</span>
                      <input value={form.incident_at} onChange={set('incident_at')} type="date" max={new Date().toISOString().slice(0, 10)} />
                    </label>
                  ) : null}
                </div>
              </>
            ) : null}

            <label className="field">
              <span>{kind === 'fault' ? 'Décrivez la panne *' : 'Message (facultatif)'}</span>
              <textarea value={form.message} onChange={set('message')} rows={kind === 'fault' ? 4 : 3} placeholder={kind === 'fault' ? 'Ex. écran cassé, batterie, ne s’allume plus…' : ''} />
            </label>

            {error ? <div className="form-error" role="alert">{error}</div> : null}

            <button className="btn primary block" type="submit" disabled={pending}>
              {pending ? 'Envoi…' : 'Envoyer ma demande'}
            </button>
            <p className="modal-fine">En envoyant, vous acceptez d'être recontacté par l'équipe gaRAN au sujet de votre demande.</p>
          </form>
        )}
      </div>
    </div>
  );
}
