// Contenus marketing du site vitrine gaRAN. Centralisés ici pour être faciles à ajuster.

export const RISKS = [
  {
    icon: 'alert',
    title: 'Un vol, et tout disparaît',
    text: "En quelques heures, un téléphone volé est revendu. Sans preuve, impossible de le récupérer ni de démontrer qu'il était à vous."
  },
  {
    icon: 'doc',
    title: 'Sans certificat, aucune preuve',
    text: "Face à la police ou à un acheteur, sans certificat de propriété vous ne pouvez pas prouver que l'appareil vous appartient."
  },
  {
    icon: 'box',
    title: 'Le carton se perd',
    text: "La boîte d'origine, avec l'IMEI et la facture, finit à la poubelle. Il ne reste alors plus rien pour justifier l'achat."
  }
];

export const BENEFITS = [
  {
    icon: 'certificate',
    title: 'Certificat de propriété',
    text: "Une preuve numérique opposable que le téléphone est à vous — même sans le carton. Utile face à la police comme pour une revente honnête."
  },
  {
    icon: 'trace',
    title: 'Traçable & invendable',
    text: "En cas de vol ou de perte, signalez-le en 1 clic : l'IMEI est diffusé sur tout le réseau gaRAN. Le téléphone devient invendable et traçable."
  },
  {
    icon: 'repair',
    title: "Jusqu'à -40% de réparations",
    text: "Profitez de tarifs préférentiels chez les réparateurs partenaires gaRAN, partout en Côte d'Ivoire."
  },
  {
    icon: 'search',
    title: "Vérifiez avant d'acheter",
    text: "Avant un achat d'occasion, contrôlez l'IMEI en quelques secondes : n'achetez jamais un téléphone déjà signalé volé."
  }
];

export const STEPS = [
  { n: 1, title: 'Créez votre compte', text: "Inscrivez-vous en quelques minutes et reliez votre téléphone par son IMEI." },
  { n: 2, title: 'Recevez votre certificat', text: "gaRAN génère votre certificat de propriété numérique, consultable à tout moment." },
  { n: 3, title: 'Protégé en permanence', text: "En cas de vol ou de perte, signalez en 1 clic. Besoin d'une réparation ? Profitez des tarifs partenaires." }
];

export const PRICING = [
  {
    key: 'consumer',
    name: 'Usager',
    tagline: 'Pour les particuliers',
    setup: '1 000 FCFA',
    setupLabel: 'mise en service (une seule fois)',
    price: '125 FCFA',
    period: '/ mois',
    features: [
      'Certificat de propriété numérique',
      'Signalement vol/perte en 1 clic sur tout le réseau',
      'Vérification IMEI avant achat',
      "Jusqu'à -40% chez les réparateurs partenaires",
      'Archivage et sauvegarde de vos données'
    ],
    cta: 'Souscrire',
    featured: true
  },
  {
    key: 'merchant',
    name: 'Marchand',
    tagline: 'Pour les boutiques & revendeurs',
    setup: '10 000 FCFA',
    setupLabel: 'mise en service (une seule fois)',
    price: '1 000 FCFA',
    period: '/ mois',
    features: [
      "Registre horodaté et inviolable de vos opérations",
      "Vérification IMEI avant chaque rachat",
      'Vitrine en ligne partageable',
      'Reçus professionnels à code-barres IMEI',
      'Protection en cas de contrôle (bonne foi documentée)'
    ],
    cta: 'Devenir partenaire',
    featured: false
  }
];

export const SERVICES = [
  {
    key: 'subscription',
    icon: 'certificate',
    title: 'Souscrire à gaRAN',
    text: "Reliez votre téléphone et recevez votre certificat de propriété.",
    cta: 'Je souscris'
  },
  {
    key: 'theft_loss',
    icon: 'trace',
    title: 'Déclarer un vol ou une perte',
    text: "Signalez votre appareil pour le rendre traçable et invendable.",
    cta: 'Je déclare'
  },
  {
    key: 'fault',
    icon: 'repair',
    title: 'Déclarer une panne',
    text: "Décrivez le problème : on vous oriente vers un réparateur partenaire.",
    cta: 'Je signale une panne'
  }
];

export const STATS = [
  { value: '1 clic', label: 'pour signaler un vol' },
  { value: '-40%', label: 'sur les réparations' },
  { value: '24/7', label: 'registre réseau accessible' }
];
