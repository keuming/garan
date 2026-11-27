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

/** Composition du hero : ordinateur portable + smartphone, bouclier de validation, ondes de traçage. */
export function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 440 400" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="g-dev" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#123a2b" />
          <stop offset="1" stopColor="#0a251a" />
        </linearGradient>
        <linearGradient id="g-shield" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#00E083" />
          <stop offset="1" stopColor="#009E5C" />
        </linearGradient>
      </defs>
      {/* ondes de traçage réseau */}
      <circle className="wave w1" cx="210" cy="190" r="150" stroke="#00C271" strokeOpacity="0.22" strokeWidth="2" />
      <circle className="wave w2" cx="210" cy="190" r="190" stroke="#00C271" strokeOpacity="0.13" strokeWidth="2" />

      <g className="float">
        {/* ordinateur portable */}
        <rect x="96" y="70" width="228" height="150" rx="14" fill="url(#g-dev)" stroke="#1d5a42" strokeWidth="2" />
        <rect x="110" y="84" width="200" height="122" rx="8" fill="#0e3325" />
        <path d="M70 232 L350 232 L372 262 L48 262 Z" fill="#12402f" stroke="#1d5a42" strokeWidth="2" strokeLinejoin="round" />
        <rect x="188" y="240" width="44" height="7" rx="3.5" fill="#1d5a42" />
        <g transform="translate(210 145)">
          <path d="M0 -42l31 11v20c0 20-13.3 35.6-31 40-17.7-4.4-31-20-31-40v-20L0 -42z" fill="url(#g-shield)" />
          <path d="M-14 2l9 9L16 -10" stroke="#06241a" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
        {/* smartphone au premier plan */}
        <rect x="300" y="196" width="86" height="162" rx="18" fill="url(#g-dev)" stroke="#1d5a42" strokeWidth="2" />
        <rect x="311" y="214" width="64" height="112" rx="9" fill="#0e3325" />
        <rect x="333" y="205" width="20" height="4" rx="2" fill="#1d5a42" />
        <rect x="322" y="336" width="42" height="7" rx="3.5" fill="#1d5a42" />
        <g transform="translate(343 262)">
          <path d="M0 -26l19 7v13c0 12-8 21.5-19 24-11-2.5-19-12-19-24v-13L0 -26z" fill="url(#g-shield)" />
          <path d="M-8 1l5 5 9-9" stroke="#06241a" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
      </g>

      {/* pastille de localisation */}
      <g className="pin">
        <circle cx="96" cy="96" r="26" fill="#00C271" />
        <path d="M96 84a8 8 0 0 0-8 8c0 5.5 8 14 8 14s8-8.5 8-14a8 8 0 0 0-8-8z" fill="#06241a" />
        <circle cx="96" cy="92" r="2.6" fill="#00C271" />
      </g>
    </svg>
  );
}

/* Drapeaux du sélecteur de langue. */
export function FlagFR({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <clipPath id="clip-fr"><rect width="24" height="24" rx="5" /></clipPath>
      <g clipPath="url(#clip-fr)">
        <rect width="8" height="24" fill="#0055A4" />
        <rect x="8" width="8" height="24" fill="#fff" />
        <rect x="16" width="8" height="24" fill="#EF4135" />
      </g>
    </svg>
  );
}

export function FlagGB({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <clipPath id="clip-gb"><rect width="24" height="24" rx="5" /></clipPath>
      <g clipPath="url(#clip-gb)">
        <rect width="24" height="24" fill="#012169" />
        <path d="M0 0l24 24M24 0L0 24" stroke="#fff" strokeWidth="4.8" />
        <path d="M0 0l24 24M24 0L0 24" stroke="#C8102E" strokeWidth="2.6" />
        <path d="M12 0v24M0 12h24" stroke="#fff" strokeWidth="7" />
        <path d="M12 0v24M0 12h24" stroke="#C8102E" strokeWidth="4" />
      </g>
    </svg>
  );
}
