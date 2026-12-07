import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import app from './app.js';
import { runMigrations } from './migrations.js';
import { startReminderScheduler } from './jobs/reminders.js';

dotenv.config();
const PORT = Number(process.env.PORT || 4000);

export { app };

export async function startServer() {
  await runMigrations();
  startReminderScheduler();
  return app.listen(PORT, () => {
    console.log(`Smart Gym API & PWA running at http://localhost:${PORT} (GYM_MODE=${process.env.GYM_MODE})`);
  });
}

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  startServer().catch((error) => {
    console.error('Smart Gym API startup failed while applying database migrations.', error);
    process.exitCode = 1;
  });
}
