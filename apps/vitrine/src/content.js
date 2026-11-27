// Contenus du site vitrine gaRAN, en français et en anglais (i18n).
// `STRINGS[lang]` fournit tous les textes ; `LANGS` pilote le sélecteur de langue.

export const LANGS = [
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' }
];

const fr = {
  nav: { avantages: 'Avantages', fonctionnement: 'Comment ça marche', tarifs: 'Tarifs', services: 'Services', subscribe: 'Souscrire' },
  hero: {
    eyebrow: 'Sécurité laptops et smartphone · Afrique',
    title1: 'Un vol, et tout disparaît.',
    title2: 'gaRAN protège vos appareils.',
    lead: "Reliez votre téléphone ou votre ordinateur à votre identité, recevez un **certificat de propriété** opposable, et rendez-le **traçable et invendable** en cas de vol. En prime, jusqu'à **-40% sur vos réparations**.",
    ctaPrimary: 'Protéger mes appareils',
    ctaSecondary: 'Déclarer un vol / une perte',
    trust: 'Activation en quelques minutes · Paiement mobile sécurisé'
  },
  stats: [
    { value: '1 clic', label: 'pour signaler un vol' },
    { value: '-40%', label: 'sur les réparations' },
    { value: '24/7', label: 'registre réseau accessible' }
  ],
  risquesHead: {
    kicker: 'Le problème',
    title: "Sans preuve, un appareil volé est perdu",
    text: "En Côte d'Ivoire et en Afrique de l'Ouest, le vol de téléphones et d'ordinateurs est fréquent. Un appareil volé est revendu en quelques heures."
  },
  risks: [
    { icon: 'alert', title: 'Un vol, et tout disparaît', text: "En quelques heures, un appareil volé est revendu. Sans preuve, impossible de le récupérer ni de démontrer qu'il était à vous." },
    { icon: 'doc', title: 'Sans certificat, aucune preuve', text: "Face à la police ou à un acheteur, sans certificat de propriété vous ne pouvez pas prouver que l'appareil vous appartient." },
    { icon: 'box', title: 'Le carton se perd', text: "La boîte d'origine, avec l'IMEI ou le numéro de série, finit à la poubelle. Il ne reste plus rien pour justifier l'achat." }
  ],
  avantagesHead: {
    kicker: 'Ce que gaRAN vous apporte',
    title: 'La tranquillité, et de vraies économies',
    text: 'Une protection complète pour vos appareils, et des avantages concrets au quotidien.'
  },
  benefits: [
    { icon: 'certificate', title: 'Certificat de propriété', text: "Une preuve numérique opposable que l'appareil est à vous — même sans le carton. Utile face à la police comme pour une revente honnête." },
    { icon: 'trace', title: 'Traçable & invendable', text: "En cas de vol ou de perte, signalez-le en 1 clic : l'IMEI ou le n° de série est diffusé sur tout le réseau gaRAN. L'appareil devient invendable." },
    { icon: 'repair', title: "Jusqu'à -40% de réparations", text: "Profitez de tarifs préférentiels chez les réparateurs partenaires gaRAN, partout en Côte d'Ivoire." },
    { icon: 'search', title: "Vérifiez avant d'acheter", text: "Avant un achat d'occasion, contrôlez l'IMEI ou le numéro de série : n'achetez jamais un appareil déjà signalé volé." }
  ],
  fonctionnementHead: { kicker: 'Comment ça marche', title: 'Protégé en 3 étapes' },
  steps: [
    { n: 1, title: 'Créez votre compte', text: "Inscrivez-vous en quelques minutes et reliez votre appareil par son IMEI ou son numéro de série." },
    { n: 2, title: 'Recevez votre certificat', text: "gaRAN génère votre certificat de propriété numérique, consultable à tout moment." },
    { n: 3, title: 'Protégé en permanence', text: "En cas de vol ou de perte, signalez en 1 clic. Besoin d'une réparation ? Profitez des tarifs partenaires." }
  ],
  tarifsHead: { kicker: 'Tarifs', title: "Une protection à prix d'ami", text: "Le prix d'un bonbon par mois pour protéger un bien qui vaut des dizaines de milliers de francs." },
  pricing: [
    { key: 'consumer', name: 'Usager', tagline: 'Pour les particuliers', setup: '1 000 FCFA', setupLabel: 'mise en service (une seule fois)', price: '125 FCFA', period: '/ mois', featured: true, cta: 'Souscrire',
      features: ['Certificat de propriété numérique', 'Signalement vol/perte en 1 clic sur tout le réseau', 'Vérification IMEI / n° de série avant achat', "Jusqu'à -40% chez les réparateurs partenaires", 'Archivage et sauvegarde de vos données'] },
    { key: 'merchant', name: 'Marchand', tagline: 'Pour les boutiques & revendeurs', setup: '10 000 FCFA', setupLabel: 'mise en service (une seule fois)', price: '1 000 FCFA', period: '/ mois', featured: false, cta: 'Devenir partenaire',
      features: ['Registre horodaté et inviolable de vos opérations', 'Vérification IMEI avant chaque rachat', 'Vitrine en ligne partageable', 'Reçus professionnels à code-barres IMEI', 'Protection en cas de contrôle (bonne foi documentée)'] }
  ],
  servicesHead: { kicker: 'Services en ligne', title: "Un besoin ? On s'en occupe", text: "Souscrire, déclarer un vol ou une panne : remplissez le formulaire, notre équipe prend le relais." },
  services: [
    { key: 'subscription', icon: 'certificate', title: 'Souscrire à gaRAN', text: "Reliez votre appareil et recevez votre certificat de propriété.", cta: 'Je souscris' },
    { key: 'theft_loss', icon: 'trace', title: 'Déclarer un vol ou une perte', text: "Signalez votre appareil pour le rendre traçable et invendable.", cta: 'Je déclare' },
    { key: 'fault', icon: 'repair', title: 'Déclarer une panne', text: "Décrivez le problème : on vous oriente vers un réparateur partenaire.", cta: 'Je signale une panne' }
  ],
  final: { title: "Protégez vos appareils dès aujourd'hui", text: "Rejoignez le réseau gaRAN et gardez la preuve que vos appareils sont bien à vous.", ctaPrimary: 'Souscrire maintenant', ctaSecondary: "Ouvrir l'application" },
  footer: {
    fine: "gaRAN — registre numérique de propriété et de sécurité des téléphones et ordinateurs. Côte d'Ivoire & sous-région. En partenariat avec l'initiative « We Care » (GSMA, Orange CI, MTN CI, Moov CI, ARTCI) pour le blocage des appareils volés par IMEI.",
    app: 'Application'
  },
  modal: {
    titles: { subscription: 'Souscrire à gaRAN', theft_loss: 'Déclarer un vol ou une perte', fault: 'Déclarer une panne' },
    intros: {
      subscription: "Laissez vos coordonnées : l'équipe gaRAN vous rappelle pour activer votre protection.",
      theft_loss: "Signalez votre appareil. Indiquez son IMEI ou son numéro de série pour accélérer le traitement.",
      fault: "Décrivez la panne : nous vous orientons vers un réparateur partenaire gaRAN."
    },
    profiles: { consumer: 'Je suis un particulier', merchant: 'Je suis un marchand' },
    incidents: { stolen: 'Vol', lost: 'Perte' },
    deviceTypes: [
      { value: 'phone', label: 'Téléphone' },
      { value: 'computer', label: 'Ordinateur' },
      { value: 'tablet', label: 'Tablette' },
      { value: 'other', label: 'Autre' }
    ],
    f: {
      full_name: 'Nom et prénoms', phone: 'Téléphone', email: 'E-mail', city: 'Ville / quartier',
      device_type: "Type d'appareil", brand: 'Marque', model: 'Modèle', imei: 'IMEI', serial: 'Numéro de série',
      incident_at: "Date de l'incident", message_fault: 'Décrivez la panne', message_opt: 'Message (facultatif)',
      optional: 'facultatif', phonePlaceholder: 'Ex. 0700000000', brandPlaceholder: 'Ex. Samsung, Apple, HP…', modelPlaceholder: 'Ex. Galaxy A14, ProBook 450…',
      imeiPlaceholder: 'Composez *#06#', serialPlaceholder: "Sous l'appareil / réglages", faultPlaceholder: "Ex. écran cassé, batterie, ne s'allume plus…"
    },
    submit: 'Envoyer ma demande', sending: 'Envoi…',
    fine: "En envoyant, vous acceptez d'être recontacté par l'équipe gaRAN au sujet de votre demande.",
    errors: { name: 'Votre nom est requis.', phone: 'Votre numéro de téléphone est requis.', idserial: "Indiquez l'IMEI (composez *#06#) ou le numéro de série.", fault: 'Décrivez la panne rencontrée.', generic: 'Envoi impossible. Vérifiez votre connexion et réessayez.' },
    done: { title: "C'est enregistré !", ref: 'Référence', finish: 'Terminer' }
  }
};

const en = {
  nav: { avantages: 'Benefits', fonctionnement: 'How it works', tarifs: 'Pricing', services: 'Services', subscribe: 'Sign up' },
  hero: {
    eyebrow: 'Laptop & smartphone security · Africa',
    title1: 'One theft, and it all vanishes.',
    title2: 'gaRAN protects your devices.',
    lead: "Link your phone or laptop to your identity, get an enforceable **proof of ownership**, and make it **traceable and unsellable** if it's stolen. Plus, up to **-40% on repairs**.",
    ctaPrimary: 'Protect my devices',
    ctaSecondary: 'Report a theft / loss',
    trust: 'Set up in minutes · Secure mobile payment'
  },
  stats: [
    { value: '1 click', label: 'to report a theft' },
    { value: '-40%', label: 'on repairs' },
    { value: '24/7', label: 'network registry access' }
  ],
  risquesHead: {
    kicker: 'The problem',
    title: 'Without proof, a stolen device is lost',
    text: 'In Côte d’Ivoire and West Africa, phone and laptop theft is common. A stolen device is resold within hours.'
  },
  risks: [
    { icon: 'alert', title: 'One theft, and it all vanishes', text: "Within hours a stolen device is resold. Without proof, you can't recover it or show it was yours." },
    { icon: 'doc', title: 'No certificate, no proof', text: "To the police or a buyer, without proof of ownership you can't show the device belongs to you." },
    { icon: 'box', title: 'The box gets lost', text: 'The original box, with the IMEI or serial number, ends up in the bin. Nothing is left to justify the purchase.' }
  ],
  avantagesHead: {
    kicker: 'What gaRAN gives you',
    title: 'Peace of mind, and real savings',
    text: 'Full protection for your devices, and concrete everyday benefits.'
  },
  benefits: [
    { icon: 'certificate', title: 'Proof of ownership', text: "Enforceable digital proof that the device is yours — even without the box. Useful with the police or for an honest resale." },
    { icon: 'trace', title: 'Traceable & unsellable', text: "If it's stolen or lost, report it in 1 click: the IMEI or serial is broadcast across the gaRAN network. The device becomes unsellable." },
    { icon: 'repair', title: 'Up to -40% on repairs', text: 'Enjoy preferential rates at gaRAN partner repair shops, all across Côte d’Ivoire.' },
    { icon: 'search', title: 'Check before you buy', text: 'Before a second-hand purchase, check the IMEI or serial number: never buy a device already reported stolen.' }
  ],
  fonctionnementHead: { kicker: 'How it works', title: 'Protected in 3 steps' },
  steps: [
    { n: 1, title: 'Create your account', text: 'Sign up in minutes and link your device by its IMEI or serial number.' },
    { n: 2, title: 'Get your certificate', text: 'gaRAN generates your digital proof of ownership, available at any time.' },
    { n: 3, title: 'Protected around the clock', text: 'If it’s stolen or lost, report in 1 click. Need a repair? Enjoy partner rates.' }
  ],
  tarifsHead: { kicker: 'Pricing', title: 'Protection at a friendly price', text: 'The price of a sweet per month to protect something worth tens of thousands of francs.' },
  pricing: [
    { key: 'consumer', name: 'Individual', tagline: 'For individuals', setup: '1,000 FCFA', setupLabel: 'one-time activation', price: '125 FCFA', period: '/ month', featured: true, cta: 'Sign up',
      features: ['Digital proof of ownership', 'Theft/loss report in 1 click across the network', 'IMEI / serial check before buying', 'Up to -40% at partner repair shops', 'Archiving and backup of your data'] },
    { key: 'merchant', name: 'Merchant', tagline: 'For shops & resellers', setup: '10,000 FCFA', setupLabel: 'one-time activation', price: '1,000 FCFA', period: '/ month', featured: false, cta: 'Become a partner',
      features: ['Timestamped, tamper-proof register of your operations', 'IMEI check before every buy-back', 'Shareable online storefront', 'Professional receipts with IMEI barcode', 'Protection during inspections (documented good faith)'] }
  ],
  servicesHead: { kicker: 'Online services', title: 'Need something? We handle it', text: 'Sign up, report a theft or a fault: fill in the form, our team takes over.' },
  services: [
    { key: 'subscription', icon: 'certificate', title: 'Sign up to gaRAN', text: 'Link your device and get your proof of ownership.', cta: 'Sign up' },
    { key: 'theft_loss', icon: 'trace', title: 'Report a theft or loss', text: 'Report your device to make it traceable and unsellable.', cta: 'Report now' },
    { key: 'fault', icon: 'repair', title: 'Report a fault', text: 'Describe the issue: we point you to a partner repair shop.', cta: 'Report a fault' }
  ],
  final: { title: 'Protect your devices today', text: 'Join the gaRAN network and keep the proof that your devices are truly yours.', ctaPrimary: 'Sign up now', ctaSecondary: 'Open the app' },
  footer: {
    fine: 'gaRAN — digital ownership and security registry for phones and laptops. Côte d’Ivoire & the sub-region. In partnership with the "We Care" initiative (GSMA, Orange CI, MTN CI, Moov CI, ARTCI) to block stolen devices by IMEI.',
    app: 'App'
  },
  modal: {
    titles: { subscription: 'Sign up to gaRAN', theft_loss: 'Report a theft or loss', fault: 'Report a fault' },
    intros: {
      subscription: 'Leave your details: the gaRAN team will call you back to activate your protection.',
      theft_loss: 'Report your device. Provide its IMEI or serial number to speed up processing.',
      fault: 'Describe the fault: we point you to a gaRAN partner repair shop.'
    },
    profiles: { consumer: 'I am an individual', merchant: 'I am a merchant' },
    incidents: { stolen: 'Theft', lost: 'Loss' },
    deviceTypes: [
      { value: 'phone', label: 'Phone' },
      { value: 'computer', label: 'Computer' },
      { value: 'tablet', label: 'Tablet' },
      { value: 'other', label: 'Other' }
    ],
    f: {
      full_name: 'Full name', phone: 'Phone', email: 'Email', city: 'City / area',
      device_type: 'Device type', brand: 'Brand', model: 'Model', imei: 'IMEI', serial: 'Serial number',
      incident_at: 'Date of incident', message_fault: 'Describe the fault', message_opt: 'Message (optional)',
      optional: 'optional', phonePlaceholder: 'E.g. 0700000000', brandPlaceholder: 'E.g. Samsung, Apple, HP…', modelPlaceholder: 'E.g. Galaxy A14, ProBook 450…',
      imeiPlaceholder: 'Dial *#06#', serialPlaceholder: 'Under the device / settings', faultPlaceholder: "E.g. cracked screen, battery, won't turn on…"
    },
    submit: 'Send my request', sending: 'Sending…',
    fine: 'By sending, you agree to be contacted by the gaRAN team about your request.',
    errors: { name: 'Your name is required.', phone: 'Your phone number is required.', idserial: 'Provide the IMEI (dial *#06#) or the serial number.', fault: 'Describe the fault.', generic: 'Could not send. Check your connection and try again.' },
    done: { title: 'All set!', ref: 'Reference', finish: 'Done' }
  }
};

export const STRINGS = { fr, en };
