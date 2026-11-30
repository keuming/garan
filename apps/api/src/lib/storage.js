import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { Readable } from 'node:stream';
import path from 'node:path';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config.js';
import { notFound } from './errors.js';
import { query } from '../db.js';

/**
 * Stockage des pièces d'identité.
 * - local : disque (développement / tests uniquement)
 * - db    : table id_documents de PostgreSQL (simple à démarrer, aucun service externe)
 * - s3    : tout service compatible S3 (Cloudflare R2, AWS S3, Backblaze B2…),
 *           chiffrement côté serveur, objets privés.
 */

const KEY_RE = /^[a-z0-9-]+(\/[A-Za-z0-9._-]+)+$/;

function assertKey(key) {
  if (!KEY_RE.test(key) || key.includes('..')) throw notFound('Document introuvable');
}

class LocalStorage {
  constructor(dir) {
    this.dir = path.resolve(dir);
  }

  async put(key, buffer) {
    assertKey(key);
    const file = path.join(this.dir, key);
    await fsp.mkdir(path.dirname(file), { recursive: true });
    await fsp.writeFile(file, buffer, { mode: 0o600 });
  }

  async getStream(key) {
    assertKey(key);
    const file = path.join(this.dir, key);
    if (!fs.existsSync(file)) throw notFound('Document introuvable');
    return fs.createReadStream(file);
  }
}

class S3Storage {
  constructor() {
    this.bucket = config.S3_BUCKET;
    this.client = new S3Client({
      region: config.S3_REGION,
      endpoint: config.S3_ENDPOINT || undefined,
      forcePathStyle: Boolean(config.S3_ENDPOINT),
      credentials: { accessKeyId: config.S3_ACCESS_KEY_ID, secretAccessKey: config.S3_SECRET_ACCESS_KEY }
    });
  }

  async put(key, buffer, contentType) {
    assertKey(key);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        ServerSideEncryption: config.S3_ENDPOINT ? undefined : 'AES256'
      })
    );
  }

  async getStream(key) {
    assertKey(key);
    try {
      const out = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      return out.Body;
    } catch (err) {
      if (err?.name === 'NoSuchKey') throw notFound('Document introuvable');
      throw err;
    }
  }
}

class DbStorage {
  async put(key, buffer, contentType) {
    assertKey(key);
    await query(
      `INSERT INTO id_documents (key, content_type, size_bytes, data) VALUES ($1, $2, $3, $4)
       ON CONFLICT (key) DO NOTHING`,
      [key, contentType, buffer.length, buffer]
    );
  }

  async getStream(key) {
    assertKey(key);
    const { rows } = await query(`SELECT data FROM id_documents WHERE key = $1`, [key]);
    if (!rows[0]) throw notFound('Document introuvable');
    return Readable.from(rows[0].data);
  }
}

/**
 * Cloudinary : stockage persistant + CDN.
 * - clés `listings/…`      → images publiques, servies DIRECTEMENT par le CDN (publicUrl).
 * - clés `id-docs/…`, etc. → ressources privées (type « authenticated »), lues via URL signée.
 */
class CloudinaryStorage {
  constructor() {
    cloudinary.config({
      cloud_name: config.CLOUDINARY_CLOUD_NAME,
      api_key: config.CLOUDINARY_API_KEY,
      api_secret: config.CLOUDINARY_API_SECRET,
      secure: true
    });
  }

  static split(key) {
    const i = key.lastIndexOf('.');
    return { id: i > 0 ? key.slice(0, i) : key, fmt: i > 0 ? key.slice(i + 1).toLowerCase() : 'jpg' };
  }

  static kind(key) {
    // Les photos d'articles de la vitrine sont publiques ; tout le reste est privé.
    return key.startsWith('listings/') ? 'upload' : 'authenticated';
  }

  async put(key, buffer) {
    assertKey(key);
    const { id, fmt } = CloudinaryStorage.split(key);
    await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { public_id: id, format: fmt, resource_type: 'image', type: CloudinaryStorage.kind(key), overwrite: true, invalidate: true },
        (err) => (err ? reject(err) : resolve())
      );
      stream.end(buffer);
    });
  }

  async getStream(key) {
    assertKey(key);
    const { id, fmt } = CloudinaryStorage.split(key);
    const type = CloudinaryStorage.kind(key);
    const url = cloudinary.url(id, { resource_type: 'image', type, format: fmt, secure: true, sign_url: type === 'authenticated' });
    const res = await fetch(url);
    if (!res.ok || !res.body) throw notFound('Document introuvable');
    return Readable.fromWeb(res.body);
  }

  // URL de livraison publique (CDN) pour les photos d'articles : évite le proxy par l'API.
  publicUrl(key) {
    if (!key || !key.startsWith('listings/')) return null;
    const { id, fmt } = CloudinaryStorage.split(key);
    return cloudinary.url(id, { resource_type: 'image', type: 'upload', format: fmt, secure: true, quality: 'auto' });
  }
}

const DRIVERS = {
  s3: () => new S3Storage(),
  db: () => new DbStorage(),
  local: () => new LocalStorage(config.STORAGE_LOCAL_DIR),
  cloudinary: () => new CloudinaryStorage()
};
export const storage = DRIVERS[config.STORAGE_DRIVER]();
