// Setiap fail ujian import ini dulu: DATA_DIR sementara supaya db.js tak sentuh data sebenar
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'studio-uji-'));
process.env.GITHUB_TOKEN = '';
