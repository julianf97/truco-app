import './db/config.js';
import { createServer } from 'node:http';
import { app } from './app.js';
import { sequelize } from './db/index.js';
import { restoreActiveMatchRuntimes } from './services/match-service.js';
import { attachRealtimeServer } from './sockets/realtime.js';

const port = process.env.PORT ?? 3000;

async function startServer() {
  try {
    await sequelize.authenticate();

    console.log('Database connected successfully');

    await sequelize.sync({
      alter: process.env.DB_SYNC_ALTER === 'true',
      force: false,
    });

    console.log('Database synchronized successfully');

    await restoreActiveMatchRuntimes();

    const httpServer = createServer(app);
    attachRealtimeServer(httpServer);

    httpServer.listen(port, () => {
      console.log(`Backend listening on http://localhost:${port}`);
    });
  } catch (error) {
    console.error('Error starting server:', error.message);
    process.exit(1);
  }
}

startServer();
