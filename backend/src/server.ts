import { createApp } from './app';
import { loadConfig } from './config';

const config = loadConfig();
const app = createApp(config);

app.server.listen(config.port, config.host, () => {
  const addr = app.server.address();
  const portLabel = typeof addr === 'object' && addr ? addr.port : config.port;
  console.log(
    JSON.stringify({
      level: 'info',
      event: 'server_started',
      host: config.host,
      port: portLabel,
      dbPath: config.dbPath,
      dataDir: config.dataDir,
      dataVersion: app.masterData.version,
    })
  );
});

const shutdown = (signal: string) => {
  console.log(JSON.stringify({ level: 'info', event: 'server_stopping', signal }));
  void app.close().then(
    () => process.exit(0),
    (err) => {
      console.error(err);
      process.exit(1);
    }
  );
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
