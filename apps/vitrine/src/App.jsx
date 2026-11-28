import { useEffect, useState } from 'react';
import { STRINGS, LANGS } from './content.js';
import { recordVisit } from './api.js';
import { Wordmark, ShieldLogo, Icon, HeroArt, FlagFR, FlagGB } from './illustrations.jsx';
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

// Met en gras les segments entourés de ** (ex. "…un **certificat** opposable").
function Rich({ text }) {
  return text.split('**').map((seg, i) => (i % 2 ? <b key={i}>{seg}</b> : <span key={i}>{seg}</span>));
}

const APP_URL = 'https://apps.garan.solutions';

function detectLang() {
  try {
    const saved = localStorage.getItem('garan.lang');
    if (saved && STRINGS[saved]) return saved;
    if (typeof navigator !== 'undefined' && /^en/i.test(navigator.language || '')) return 'en';
  } catch {
    /* stockage indisponible */
  }
  return 'fr';
}

export function App() {
  const [lang, setLang] = useState(detectLang);
  const [modal, setModal] = useState(null); // { kind, initial }
  const scrolled = useScrolled();
  const t = STRINGS[lang];
  const open = (kind, initial) => setModal({ kind, initial });

  useEffect(() => { recordVisit(); }, []);

  useEffect(() => {
    try {
      localStorage.setItem('garan.lang', lang);
    } catch {
      /* ignore */
    }
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
  }, [lang]);

  const flags = (
    <div className="lang" role="group" aria-label="Langue / Language">
      <button type="button" className={lang === 'fr' ? 'on' : ''} aria-pressed={lang === 'fr'} title="Français" onClick={() => setLang('fr')}>
        <FlagFR />
      </button>
      <button type="button" className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} title="English" onClick={() => setLang('en')}>
        <FlagGB />
      </button>
    </div>
  );

  return (
    <div className="site">
      <header className={`nav ${scrolled ? 'scrolled' : ''}`}>
        <a className="brand" href="#top" aria-label="gaRAN">
          <ShieldLogo size={30} />
          <Wordmark />
        </a>
        <nav className="nav-links">
          <a href="#avantages">{t.nav.avantages}</a>
          <a href="#fonctionnement">{t.nav.fonctionnement}</a>
          <a href="#tarifs">{t.nav.tarifs}</a>
          <a href="#services">{t.nav.services}</a>
        </nav>
        {flags}
        <button className="btn primary small" type="button" onClick={() => open('subscription')}>{t.nav.subscribe}</button>
      </header>

      {/* HERO */}
      <section className="hero" id="top">
        <div className="hero-bg" aria-hidden="true" />
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="eyebrow">{t.hero.eyebrow}</span>
            <h1>
              {t.hero.title1}<br /><span>{t.hero.title2}</span>
            </h1>
            <p className="lead"><Rich text={t.hero.lead} /></p>
            <div className="hero-cta">
              <button className="btn primary" type="button" onClick={() => open('subscription')}>{t.hero.ctaPrimary}</button>
              <button className="btn ghost" type="button" onClick={() => open('theft_loss')}>{t.hero.ctaSecondary}</button>
            </div>
            <div className="trust">{t.hero.trust}</div>
          </div>
          <div className="hero-visual">
            <HeroArt />
          </div>
        </div>
        <div className="stats">
          {t.stats.map((s) => (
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
          <span className="kicker danger">{t.risquesHead.kicker}</span>
          <h2>{t.risquesHead.title}</h2>
          <p>{t.risquesHead.text}</p>
        </div></Reveal>
        <div className="cards3">
          {t.risks.map((r, i) => (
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
          <span className="kicker">{t.avantagesHead.kicker}</span>
          <h2>{t.avantagesHead.title}</h2>
          <p>{t.avantagesHead.text}</p>
        </div></Reveal>
        <div className="cards2">
          {t.benefits.map((b, i) => (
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
          <span className="kicker">{t.fonctionnementHead.kicker}</span>
          <h2>{t.fonctionnementHead.title}</h2>
        </div></Reveal>
        <div className="steps">
          {t.steps.map((s, i) => (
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
          <span className="kicker">{t.tarifsHead.kicker}</span>
          <h2>{t.tarifsHead.title}</h2>
          <p>{t.tarifsHead.text}</p>
        </div></Reveal>
        <div className="pricing">
          {t.pricing.map((p, i) => (
            <Reveal key={p.key} delay={i * 90}>
              <article className={`plan ${p.featured ? 'featured' : ''}`}>
                {p.featured ? <span className="plan-badge">★</span> : null}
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
          <span className="kicker">{t.servicesHead.kicker}</span>
          <h2>{t.servicesHead.title}</h2>
          <p>{t.servicesHead.text}</p>
        </div></Reveal>
        <div className="cards3">
          {t.services.map((s, i) => (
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
            <h2>{t.final.title}</h2>
            <p>{t.final.text}</p>
            <div className="hero-cta center">
              <button className="btn primary" type="button" onClick={() => open('subscription')}>{t.final.ctaPrimary}</button>
              <a className="btn ghost" href={APP_URL} target="_blank" rel="noreferrer">{t.final.ctaSecondary}</a>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="footer">
        <div className="footer-top">
          <div className="brand"><ShieldLogo size={28} /><Wordmark /></div>
          <nav className="footer-links">
            <a href="#avantages">{t.nav.avantages}</a>
            <a href="#tarifs">{t.nav.tarifs}</a>
            <a href="#services">{t.nav.services}</a>
            <a href={APP_URL} target="_blank" rel="noreferrer">{t.footer.app}</a>
          </nav>
        </div>
        <p className="footer-fine">{t.footer.fine}</p>
        <p className="footer-copy">© {new Date().getFullYear()} gaRAN · NEXUS TECHNOLOGY · <a href="mailto:info@garan.solutions">info@garan.solutions</a></p>
      </footer>

      {modal ? <RequestModal kind={modal.kind} initial={modal.initial} t={t} onClose={() => setModal(null)} /> : null}
    </div>
  );
}
