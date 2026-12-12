import { loadEnvironment } from './environment.js';

let application;
let shuttingDown = false;
async function shutdown(code, reason) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[alln-leak] arrêt : ${reason}`);
  const deadline = setTimeout(() => process.exit(code || 1), 10_000);
  deadline.unref();
  try { await application?.stop(); }
  catch (error) { console.error('[alln-leak] arrêt incomplet:', error.message); code = 1; }
  process.exit(code);
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { void shutdown(0, signal); });
for (const event of ['unhandledRejection', 'uncaughtException']) process.on(event, error => {
  console.error(`[alln-leak] ${event}:`, error?.stack ?? error);
  void shutdown(1, event);
});

try {
  loadEnvironment();
  // Configuration must load before modules which resolve BOT_DATA_DIR.
  const { createApplication } = await import('./application.js');
  application = createApplication();
  await application.start();
} catch (error) {
  console.error('[alln-leak] démarrage impossible:', error.message);
  await shutdown(1, 'startup');
}
