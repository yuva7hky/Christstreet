import * as fs from 'node:fs';
import * as path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Serves private-data/initialResidents.json ONLY on local Vite dev/preview servers
 * so all 419 permanent follower houses can be explored locally without bundling
 * private follower data into production `dist/` or committing it to GitHub.
 */
function localResidentsPreviewPlugin(): Plugin {
  const handler = (
    req: { url?: string },
    res: { setHeader: (k: string, v: string) => void; end: (b: string) => void; statusCode: number },
    next: () => void
  ) => {
    if (req.url !== '/__local-residents.json') {
      next();
      return;
    }

    const filePath = path.join(process.cwd(), 'private-data', 'initialResidents.json');
    if (!fs.existsSync(filePath)) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json');
      res.end('[]');
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(fs.readFileSync(filePath, 'utf8'));
  };

  return {
    name: 'christ-street-local-residents-preview',
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localResidentsPreviewPlugin()],
  server: {
    host: true,
    port: 5173,
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three', '@react-three/fiber', '@react-three/drei'],
        },
      },
    },
  },
});
