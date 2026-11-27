import { useEffect, useState } from 'react';
import { submitSiteRequest } from './api.js';
import { Icon } from './illustrations.jsx';

export function RequestModal({ kind, initial, t, onClose }) {
  const m = t.modal;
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
    if (!form.full_name.trim()) return m.errors.name;
    if (!form.phone.trim()) return m.errors.phone;
    if (kind === 'theft_loss' && !form.imei.trim() && !form.serial_number.trim()) return m.errors.idserial;
    if (kind === 'fault' && !form.message.trim()) return m.errors.fault;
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
      setError(err.message || m.errors.generic);
    } finally {
      setPending(false);
    }
  }

  const opt = (label) => `${label} (${m.f.optional})`;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={m.titles[kind]} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <button className="modal-close" type="button" aria-label="Fermer" onClick={onClose}>×</button>

        {done ? (
          <div className="modal-done">
            <div className="done-check"><Icon name="certificate" size={34} /></div>
            <h3>{m.done.title}</h3>
            <p>{done.message}</p>
            <p className="ref">{m.done.ref}&nbsp;: <b>{String(done.reference).slice(0, 8).toUpperCase()}</b></p>
            <button className="btn primary" type="button" onClick={onClose}>{m.done.finish}</button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate>
            <h3>{m.titles[kind]}</h3>
            <p className="modal-intro">{m.intros[kind]}</p>

            {kind === 'subscription' ? (
              <div className="seg" role="radiogroup" aria-label={m.f.device_type}>
                {['consumer', 'merchant'].map((v) => (
                  <button key={v} type="button" className={form.profile === v ? 'on' : ''} onClick={() => setForm((p) => ({ ...p, profile: v }))}>
                    {m.profiles[v]}
                  </button>
                ))}
              </div>
            ) : null}

            {kind === 'theft_loss' ? (
              <div className="seg" role="radiogroup">
                {['stolen', 'lost'].map((v) => (
                  <button key={v} type="button" className={form.incident === v ? 'on' : ''} onClick={() => setForm((p) => ({ ...p, incident: v }))}>
                    {m.incidents[v]}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="grid2">
              <label className="field">
                <span>{m.f.full_name} *</span>
                <input value={form.full_name} onChange={set('full_name')} autoComplete="name" required />
              </label>
              <label className="field">
                <span>{m.f.phone} *</span>
                <input value={form.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" placeholder={m.f.phonePlaceholder} required />
              </label>
              <label className="field">
                <span>{m.f.email}</span>
                <input value={form.email} onChange={set('email')} type="email" inputMode="email" autoComplete="email" placeholder={m.f.optional} />
              </label>
              <label className="field">
                <span>{m.f.city}</span>
                <input value={form.city} onChange={set('city')} placeholder={m.f.optional} />
              </label>
            </div>

            {kind !== 'subscription' ? (
              <>
                <label className="field">
                  <span>{m.f.device_type}</span>
                  <select value={form.device_type} onChange={set('device_type')}>
                    {m.deviceTypes.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                  </select>
                </label>
                <div className="grid2">
                  <label className="field">
                    <span>{m.f.brand}</span>
                    <input value={form.brand} onChange={set('brand')} placeholder={m.f.brandPlaceholder} />
                  </label>
                  <label className="field">
                    <span>{m.f.model}</span>
                    <input value={form.model} onChange={set('model')} placeholder={m.f.modelPlaceholder} />
                  </label>
                  {form.device_type === 'phone' ? (
                    <label className="field">
                      <span>{m.f.imei} {kind === 'theft_loss' ? '*' : ''}</span>
                      <input value={form.imei} onChange={set('imei')} inputMode="numeric" placeholder={m.f.imeiPlaceholder} />
                    </label>
                  ) : (
                    <label className="field">
                      <span>{m.f.serial} {kind === 'theft_loss' ? '*' : ''}</span>
                      <input value={form.serial_number} onChange={set('serial_number')} placeholder={m.f.serialPlaceholder} />
                    </label>
                  )}
                  {kind === 'theft_loss' ? (
                    <label className="field">
                      <span>{m.f.incident_at}</span>
                      <input value={form.incident_at} onChange={set('incident_at')} type="date" max={new Date().toISOString().slice(0, 10)} />
                    </label>
                  ) : null}
                </div>
              </>
            ) : null}

            <label className="field">
              <span>{kind === 'fault' ? `${m.f.message_fault} *` : m.f.message_opt}</span>
              <textarea value={form.message} onChange={set('message')} rows={kind === 'fault' ? 4 : 3} placeholder={kind === 'fault' ? m.f.faultPlaceholder : ''} />
            </label>

            {error ? <div className="form-error" role="alert">{error}</div> : null}

            <button className="btn primary block" type="submit" disabled={pending}>
              {pending ? m.sending : m.submit}
            </button>
            <p className="modal-fine">{m.fine}</p>
          </form>
        )}
      </div>
    </div>
  );
}
