import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3002;
const host = process.env.HOST || '0.0.0.0';
const app = createApp();

app.listen(port, host, () => {
  const displayHost = host === '0.0.0.0' ? 'localhost' : host;
  console.log(`NexoFlow backend listening on http://${displayHost}:${port} (bound to ${host})`);
});
