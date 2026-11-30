import { z } from 'zod';

const bool = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL est requis'),
    DATABASE_SSL: bool.default('true'),
    DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),

    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET : 32 caractères minimum'),
    JWT_ACCESS_TTL: z.string().default('15m'),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),

    CORS_ORIGINS: z.string().default('*'),
    PUBLIC_WEB_URL: z.string().url().default('http://localhost:5173'),
    API_PUBLIC_URL: z.string().url().default('http://localhost:4000'),

    // Intégration ORZAYAH (paiement digital). La clé reste côté serveur uniquement.
    ORZAYAH_API_URL: z.string().url().default('https://api.orzayah.com/api/public/v1'),
    ORZAYAH_API_KEY: z.string().default(''),
    // Page de création d'un compte ORZAYAH (invitation faite au Business Développeur).
    ORZAYAH_SIGNUP_URL: z.string().url().default('https://wallet.orzayah.com/inscription'),

    // Envoi d'e-mails transactionnels via Resend. Vide = envoi désactivé proprement (aucune erreur).
    RESEND_API_KEY: z.string().default(''),
    MAIL_FROM: z.string().default(''),
    MAIL_REPLY_TO: z.string().default(''),
    // Adresse de secours pour les alertes internes (demandes de reversement BD, etc.).
    // Si vide, l'alerte part vers les admins actifs (table admins).
    OPS_EMAIL: z.string().default(''),

    // Routage des demandes de blocage IMEI vers les opérateurs et l'ARTCI.
    // E-mails de destination (vides = on retombe sur OPS_EMAIL / admins).
    OPERATOR_ORANGE_EMAIL: z.string().default(''),
    OPERATOR_MTN_EMAIL: z.string().default(''),
    OPERATOR_MOOV_EMAIL: z.string().default(''),
    ARTCI_EMAIL: z.string().default(''),
    // Destinataires du dossier judiciaire (transmission 1 clic).
    POLICE_EMAIL: z.string().default(''),
    PARQUET_EMAIL: z.string().default(''),
    // Au-delà de ce délai sans retour, une demande transmise est « à relancer ».
    BLOCK_FOLLOWUP_DAYS: z.coerce.number().int().min(1).max(60).default(5),

    // Passerelle SMS (générique, branchable). Vide = envoi SMS désactivé proprement.
    SMS_API_URL: z.string().default(''),
    SMS_API_KEY: z.string().default(''),
    SMS_SENDER: z.string().default('gaRAN'),
    DEFAULT_COUNTRY_CODE: z.string().regex(/^\d{1,3}$/).default('225'),
    TRIAL_DAYS: z.coerce.number().int().min(0).default(14),

    PIN_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
    PIN_LOCK_MINUTES: z.coerce.number().int().positive().default(15),
    BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(14).default(10),

    STORAGE_DRIVER: z.enum(['local', 'db', 's3', 'cloudinary']).default('local'),
    STORAGE_LOCAL_DIR: z.string().default('./storage'),
    S3_BUCKET: z.string().optional(),
    S3_REGION: z.string().default('auto'),
    S3_ENDPOINT: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
    UPLOAD_MAX_MB: z.coerce.number().positive().default(5),

    TRUST_PROXY: z.coerce.number().int().min(0).default(1),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info')
  })
  .superRefine((env, ctx) => {
    if (env.STORAGE_DRIVER === 's3') {
      for (const key of ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY']) {
        if (!env[key]) ctx.addIssue({ code: 'custom', path: [key], message: `${key} requis avec STORAGE_DRIVER=s3` });
      }
    }
    if (env.STORAGE_DRIVER === 'cloudinary') {
      for (const key of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) {
        if (!env[key]) ctx.addIssue({ code: 'custom', path: [key], message: `${key} requis avec STORAGE_DRIVER=cloudinary` });
      }
    }
    if (env.NODE_ENV === 'production' && env.STORAGE_DRIVER === 'local') {
      ctx.addIssue({
        code: 'custom',
        path: ['STORAGE_DRIVER'],
        message: 'Le stockage local est interdit en production (disque éphémère) : utilisez db ou s3'
      });
    }
  });

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  // eslint-disable-next-line no-console
  console.error(`Configuration invalide :\n${lines}`);
  process.exit(1);
}

export const config = Object.freeze({
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGINS === '*' ? '*' : parsed.data.CORS_ORIGINS.split(',').map((s) => s.trim())
});
