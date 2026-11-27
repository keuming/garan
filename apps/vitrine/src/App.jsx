import { useState } from 'react';
import { RISKS, BENEFITS, STEPS, PRICING, SERVICES, STATS } from './content.js';
import { Wordmark, ShieldLogo, Icon, HeroArt } from './illustrations.jsx';
import { useReveal, useScrolled } from './hooks.js';
import { RequestModal } from './RequestModal.jsx';

function Reveal({ children, delay = 0, className = '' }) {
  const [ref, shown] = useReveal();
  return (
    <div ref={ref} className={`reveal ${shown ? 'in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

const APP_URL = 'https://apps.garan.solutions';

export function App() {
  const [modal, setModal] = useState(null); // { kind, initial }
  const scrolled = useScrolled();
  const open = (kind, initial) => setModal({ kind, initial });

  return (
    <div className="site">
      <header className={`nav ${scrolled ? 'scrolled' : ''}`}>
        <a className="brand" href="#top" aria-label="gaRAN — accueil">
          <ShieldLogo size={30} />
          <Wordmark />
        </a>
        <nav className="nav-links">
          <a href="#avantages">Avantages</a>
          <a href="#fonctionnement">Comment ça marche</a>
          <a href="#tarifs">Tarifs</a>
          <a href="#services">Services</a>
        </nav>
        <button className="btn primary small" type="button" onClick={() => open('subscription')}>Souscrire</button>
      </header>

      {/* HERO */}
      <section className="hero" id="top">
        <div className="hero-bg" aria-hidden="true" />
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="eyebrow">Sécurité téléphone · Côte d'Ivoire</span>
            <h1>
              Un vol, et tout disparaît.<br /><span>gaRAN protège votre téléphone.</span>
            </h1>
            <p className="lead">
              Reliez votre téléphone à votre identité, recevez un <b>certificat de propriété</b> opposable,
              et rendez-le <b>traçable et invendable</b> en cas de vol. En prime, jusqu'à <b>-40% sur vos réparations</b>.
            </p>
            <div className="hero-cta">
              <button className="btn primary" type="button" onClick={() => open('subscription')}>Protéger mon téléphone</button>
              <button className="btn ghost" type="button" onClick={() => open('theft_loss')}>Déclarer un vol / une perte</button>
            </div>
            <div className="trust">Activation en quelques minutes · Paiement mobile sécurisé</div>
          </div>
          <div className="hero-visual">
            <HeroArt />
          </div>
        </div>
        <div className="stats">
          {STATS.map((s) => (
            <div className="stat" key={s.label}>
              <div className="stat-value">{s.value}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* RISQUES */}
      <section className="band" id="risques">
        <Reveal><div className="section-head">
          <span className="kicker danger">Le problème</span>
          <h2>Sans preuve, un téléphone volé est perdu</h2>
          <p>En Côte d'Ivoire et en Afrique de l'Ouest, le vol de téléphones est fréquent. Un appareil volé est revendu en quelques heures.</p>
        </div></Reveal>
        <div className="cards3">
          {RISKS.map((r, i) => (
            <Reveal key={r.title} delay={i * 80}>
              <article className="card risk">
                <div className="card-icon danger"><Icon name={r.icon} /></div>
                <h3>{r.title}</h3>
                <p>{r.text}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* AVANTAGES */}
      <section className="band alt" id="avantages">
        <Reveal><div className="section-head">
          <span className="kicker">Ce que gaRAN vous apporte</span>
          <h2>La tranquillité, et de vraies économies</h2>
          <p>Une protection complète pour votre appareil, et des avantages concrets au quotidien.</p>
        </div></Reveal>
        <div className="cards2">
          {BENEFITS.map((b, i) => (
            <Reveal key={b.title} delay={i * 70}>
              <article className="card benefit">
                <div className="card-icon"><Icon name={b.icon} /></div>
                <div>
                  <h3>{b.title}</h3>
                  <p>{b.text}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* FONCTIONNEMENT */}
      <section className="band" id="fonctionnement">
        <Reveal><div className="section-head">
          <span className="kicker">Comment ça marche</span>
          <h2>Protégé en 3 étapes</h2>
        </div></Reveal>
        <div className="steps">
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 90}>
              <div className="step">
                <div className="step-n">{s.n}</div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* TARIFS */}
      <section className="band alt" id="tarifs">
        <Reveal><div className="section-head">
          <span className="kicker">Tarifs</span>
          <h2>Une protection à prix d'ami</h2>
          <p>Le prix d'un bonbon par mois pour protéger un bien qui vaut des dizaines de milliers de francs.</p>
        </div></Reveal>
        <div className="pricing">
          {PRICING.map((p, i) => (
            <Reveal key={p.key} delay={i * 90}>
              <article className={`plan ${p.featured ? 'featured' : ''}`}>
                {p.featured ? <span className="plan-badge">Le plus choisi</span> : null}
                <h3>{p.name}</h3>
                <div className="plan-tag">{p.tagline}</div>
                <div className="plan-price"><b>{p.price}</b><span>{p.period}</span></div>
                <div className="plan-setup">+ {p.setup} · {p.setupLabel}</div>
                <ul>
                  {p.features.map((f) => (
                    <li key={f}><Icon name="check" size={16} />{f}</li>
                  ))}
                </ul>
                <button className={`btn ${p.featured ? 'primary' : 'outline'} block`} type="button" onClick={() => open('subscription', { profile: p.key })}>
                  {p.cta}
                </button>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* SERVICES */}
      <section className="band" id="services">
        <Reveal><div className="section-head">
          <span className="kicker">Services en ligne</span>
          <h2>Un besoin&nbsp;? On s'en occupe</h2>
          <p>Souscrire, déclarer un vol ou une panne : remplissez le formulaire, notre équipe prend le relais.</p>
        </div></Reveal>
        <div className="cards3">
          {SERVICES.map((s, i) => (
            <Reveal key={s.key} delay={i * 80}>
              <article className="card service" onClick={() => open(s.key)}>
                <div className="card-icon"><Icon name={s.icon} /></div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <button className="btn outline small" type="button" onClick={(e) => { e.stopPropagation(); open(s.key); }}>{s.cta}</button>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="final">
        <Reveal>
          <div className="final-card">
            <ShieldLogo size={46} />
            <h2>Protégez votre téléphone dès aujourd'hui</h2>
            <p>Rejoignez le réseau gaRAN et gardez la preuve que votre appareil est bien à vous.</p>
            <div className="hero-cta center">
              <button className="btn primary" type="button" onClick={() => open('subscription')}>Souscrire maintenant</button>
              <a className="btn ghost" href={APP_URL} target="_blank" rel="noreferrer">Ouvrir l'application</a>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="footer">
        <div className="footer-top">
          <div className="brand"><ShieldLogo size={28} /><Wordmark /></div>
          <nav className="footer-links">
            <a href="#avantages">Avantages</a>
            <a href="#tarifs">Tarifs</a>
            <a href="#services">Services</a>
            <a href={APP_URL} target="_blank" rel="noreferrer">Application</a>
          </nav>
        </div>
        <p className="footer-fine">
          gaRAN — registre numérique de propriété et de sécurité des téléphones. Côte d'Ivoire &amp; sous-région.
          <br />En partenariat avec l'initiative « We Care » (GSMA, Orange CI, MTN CI, Moov CI, ARTCI) pour le blocage des téléphones volés par IMEI.
        </p>
        <p className="footer-copy">© {new Date().getFullYear()} gaRAN · ORZAYAH</p>
      </footer>

      {modal ? <RequestModal kind={modal.kind} initial={modal.initial} onClose={() => setModal(null)} /> : null}
    </div>
  );
}
