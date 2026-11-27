// Illustrations et pictos vectoriels sur-mesure (aux couleurs gaRAN). Aucun fichier
// externe : tout est inline, net sur tout écran et sans problème de licence.

export function Wordmark({ className }) {
  return (
    <span className={`wordmark ${className || ''}`} aria-label="gaRAN">
      ga<b>RAN</b>
    </span>
  );
}

export function ShieldLogo({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M24 3l17 6v11c0 11-7.3 19.6-17 22C14.3 39.6 7 31 7 20V9l17-6z" fill="#00C271" />
      <path d="M24 3l17 6v11c0 11-7.3 19.6-17 22V3z" fill="#009E5C" />
      <path d="M16.5 24.5l5.2 5.2L32 19" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };

export function Icon({ name, size = 28 }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': 'true' };
  switch (name) {
    case 'alert':
      return (
        <svg {...p}><path {...S} d="M12 3l9 16H3L12 3z" /><path {...S} d="M12 10v4" /><circle cx="12" cy="17" r="0.6" fill="currentColor" stroke="none" /></svg>
      );
    case 'doc':
      return (
        <svg {...p}><path {...S} d="M6 3h8l4 4v14H6V3z" /><path {...S} d="M14 3v4h4" /><path {...S} d="M9 13h6M9 16.5h4" /></svg>
      );
    case 'box':
      return (
        <svg {...p}><path {...S} d="M12 3l8 4v10l-8 4-8-4V7l8-4z" /><path {...S} d="M4 7l8 4 8-4M12 11v10" /></svg>
      );
    case 'certificate':
      return (
        <svg {...p}><rect {...S} x="4" y="3" width="16" height="14" rx="2" /><path {...S} d="M7 7h10M7 10h7" /><path {...S} d="M9 17l-1 4 3-1.6L14 21l-1-4" /></svg>
      );
    case 'trace':
      return (
        <svg {...p}><path {...S} d="M12 21c4.5-4.2 7-7.4 7-11a7 7 0 1 0-14 0c0 3.6 2.5 6.8 7 11z" /><circle {...S} cx="12" cy="10" r="2.4" /></svg>
      );
    case 'repair':
      return (
        <svg {...p}><path {...S} d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-6 6a1.5 1.5 0 0 0 2.1 2.1l6-6a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.1-2.1 2.4-2.4z" /></svg>
      );
    case 'search':
      return (
        <svg {...p}><circle {...S} cx="11" cy="11" r="7" /><path {...S} d="M21 21l-4.3-4.3" /></svg>
      );
    case 'check':
      return (
        <svg {...p}><path {...S} d="M4 12.5l5 5L20 6.5" /></svg>
      );
    case 'lock':
      return (
        <svg {...p}><rect {...S} x="5" y="10" width="14" height="10" rx="2" /><path {...S} d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
      );
    case 'store':
      return (
        <svg {...p}><path {...S} d="M4 9l1.5-5h13L20 9M5 9v11h14V9M4 9h16" /></svg>
      );
    default:
      return null;
  }
}

/** Composition du hero : smartphone + bouclier de validation + ondes de traçage. */
export function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 420 420" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="g-phone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#123a2b" />
          <stop offset="1" stopColor="#0a251a" />
        </linearGradient>
        <linearGradient id="g-shield" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#00E083" />
          <stop offset="1" stopColor="#009E5C" />
        </linearGradient>
      </defs>
      {/* ondes */}
      <circle className="wave w1" cx="210" cy="210" r="150" stroke="#00C271" strokeOpacity="0.25" strokeWidth="2" />
      <circle className="wave w2" cx="210" cy="210" r="188" stroke="#00C271" strokeOpacity="0.15" strokeWidth="2" />
      {/* téléphone */}
      <g className="float">
        <rect x="140" y="80" width="140" height="260" rx="26" fill="url(#g-phone)" stroke="#1d5a42" strokeWidth="2" />
        <rect x="156" y="104" width="108" height="150" rx="12" fill="#0e3325" />
        <rect x="188" y="92" width="44" height="6" rx="3" fill="#1d5a42" />
        {/* lignes écran */}
        <rect x="170" y="270" width="80" height="8" rx="4" fill="#1d5a42" />
        <rect x="170" y="288" width="54" height="8" rx="4" fill="#1d5a42" />
        {/* bouclier central */}
        <g transform="translate(210 176)">
          <path d="M0 -46l34 12v22c0 22-14.6 39-34 44-19.4-5-34-22-34-44v-22L0 -46z" fill="url(#g-shield)" />
          <path d="M-15 2l10 10L18 -11" stroke="#06241a" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
      </g>
      {/* pastille de localisation */}
      <g className="pin">
        <circle cx="318" cy="120" r="26" fill="#00C271" />
        <path d="M318 108a8 8 0 0 0-8 8c0 5.5 8 14 8 14s8-8.5 8-14a8 8 0 0 0-8-8z" fill="#06241a" />
        <circle cx="318" cy="116" r="2.6" fill="#00C271" />
      </g>
    </svg>
  );
}
