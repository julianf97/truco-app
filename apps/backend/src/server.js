import './db/config.js';
import { app } from './app.js';

const port = process.env.PORT ?? 3000;

app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
