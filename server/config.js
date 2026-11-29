// Tetapan dari env dan laluan data, dibaca sekali. Tiada kesan sampingan masa import.
import { join } from 'node:path';

const tanpaSlash = (s) => s.replace(/\/$/, '');

export const DATA_DIR = process.env.DATA_DIR || join(process.cwd(), 'data');
export const UPLOADS = join(DATA_DIR, 'uploads');
export const ASSETS = join(DATA_DIR, 'assets'); // salinan gambar yang dah diterbit, sementara Pages build
export const SITE = tanpaSlash(process.env.SITE_URL || 'https://korokk.com');
export const STUDIO_URL = tanpaSlash(process.env.STUDIO_URL || 'https://studio.korokk.com');
