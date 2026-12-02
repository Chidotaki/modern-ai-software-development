import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3001;
const host = 'localhost';
const app = createApp();

app.listen(port, host, () => {
  console.log(`NexoFlow backend listening on http://${host}:${port}`);
});
