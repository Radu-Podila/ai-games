import fs from 'node:fs/promises';
import path from 'node:path';
import { defineConfig } from 'vite';
import { LINES } from './src/lines.js';

const FOLDER = path.resolve(import.meta.dirname, 'public/voices');
const MANIFEST = path.join(FOLDER, 'voices.json');
const MAX_BYTES = 3_000_000;

const readManifest = async () => {
  try { return JSON.parse(await fs.readFile(MANIFEST, 'utf8')); } catch { return {}; }
};

async function readBody(request) {
  const parts = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > MAX_BYTES) throw new Error('Clipul e prea mare.');
    parts.push(part);
  }
  return Buffer.concat(parts);
}

// Doar la `npm run dev`: pagina voci.html își salvează înregistrările în public/voices/.
const saveVoices = {
  name: 'save-voices',
  configureServer(server) {
    let queue = Promise.resolve(); // o cerere pe rând, ca lista să nu se strice
    const handle = async (request, response) => {
      const reply = (status, data) => {
        response.statusCode = status;
        response.setHeader('Content-Type', 'application/json');
        response.end(JSON.stringify(data));
      };
      try {
        // Antetul propriu oprește cererile trimise de alte site-uri.
        if (request.method !== 'GET' && request.headers['x-voci'] !== '1') return reply(403, { error: 'Interzis.' });
        const query = new URL(request.url, 'http://localhost').searchParams;
        const manifest = await readManifest();
        const id = query.get('line');
        if (request.method === 'GET') return reply(200, manifest);
        if (!LINES.some((line) => line.id === id)) return reply(400, { error: 'Replică necunoscută.' });
        const takes = manifest[id] ?? [];

        if (request.method === 'POST') {
          const body = await readBody(request);
          if (body.subarray(0, 4).toString() !== 'RIFF') return reply(400, { error: 'Nu e un fișier WAV.' });
          const file = `${id}-${Date.now()}.wav`;
          await fs.mkdir(FOLDER, { recursive: true });
          await fs.writeFile(path.join(FOLDER, file), body);
          manifest[id] = [...takes, file];
        } else if (request.method === 'DELETE') {
          const file = query.get('file');
          if (!takes.includes(file)) return reply(404, { error: 'Nu există.' });
          await fs.rm(path.join(FOLDER, path.basename(file)), { force: true });
          manifest[id] = takes.filter((name) => name !== file);
          if (manifest[id].length === 0) delete manifest[id];
        } else {
          return reply(405, { error: 'Metodă necunoscută.' });
        }
        await fs.writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
        return reply(200, manifest);
      } catch (error) {
        return reply(500, { error: error.message });
      }
    };
    server.middlewares.use('/__voci', (request, response) => { queue = queue.then(() => handle(request, response)); });
  },
};

export default defineConfig({ plugins: [saveVoices] });
