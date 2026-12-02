import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.js';
import { createApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataPath = process.env.DATA_FILE || path.join(rootDir, 'data', 'board.json');
const distDir = path.join(rootDir, 'dist');
const port = Number(process.env.PORT) || 3000;

const store = createStore(dataPath);
const app = createApp(store, { staticDir: distDir });

app.listen(port, () => {
  console.log(`PulseBoard server listening on http://localhost:${port}`);
});
