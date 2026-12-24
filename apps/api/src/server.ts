import { buildApp } from './app';
import { runMaintenance } from './application/maintenance';
import { ConfigError, describeConfig, loadConfig } from './config/env';

const MAINTENANCE_INTERVAL_MS = 6 * 60 * 60 * 1000;
// Also shortly after each start: deploys restart the server more often than every six hours.
const MAINTENANCE_START_DELAY_MS = 5 * 60 * 1000;
const REMINDER_INTERVAL_MS = 60 * 60 * 1000;
const REMINDER_START_DELAY_MS = 2 * 60 * 1000;

async function main(): Promise<void> {
  let config;
  try {
    config = loadConfig();
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }

  const { app, services } = await buildApp(config);
  app.log.info({ op: 'startup', ...describeConfig(config) }, 'starting KaufCheck API');
  if (config.fetch.mode === 'live') {
    app.log.warn(
      { op: 'startup' },
      'Automatic listing retrieval is enabled (robots.txt is enforced). Make sure this is permitted by the source’s terms of use.',
    );
  }

  const maintenance = async () => {
    try {
      const report = await runMaintenance(services.db, {
        now: new Date(),
        anonRetentionDays: config.anonRetentionDays,
      });
      const contracts = await services.contracts.runMaintenance();
      app.log.info({ op: 'maintenance', ...report, ...contracts }, 'maintenance finished');
    } catch (error) {
      app.log.error({ op: 'maintenance', err: error }, 'maintenance failed');
    }
  };
  const maintenanceStart = setTimeout(() => void maintenance(), MAINTENANCE_START_DELAY_MS);
  maintenanceStart.unref();
  const timer = setInterval(() => void maintenance(), MAINTENANCE_INTERVAL_MS);
  timer.unref();

  // Reminders on their own schedule: every hour and shortly after a deploy, each due date once.
  let sending: Promise<void> | null = null;
  const sendReminders = () => {
    sending ??= runReminders().finally(() => {
      sending = null;
    });
    return sending;
  };
  const runReminders = async () => {
    try {
      const report = await services.reminders.sendDue();
      if (report.remindersSent > 0 || report.remindersFailed > 0)
        app.log.info({ op: 'reminders', ...report }, 'reminders sent');
    } catch (error) {
      app.log.error({ op: 'reminders', err: error }, 'reminders failed');
    }
  };
  const reminderStart = setTimeout(() => void sendReminders(), REMINDER_START_DELAY_MS);
  reminderStart.unref();
  const reminderTimer = setInterval(() => void sendReminders(), REMINDER_INTERVAL_MS);
  reminderTimer.unref();

  const shutdown = (signal: string) => {
    app.log.info({ op: 'shutdown', signal }, 'shutting down');
    clearTimeout(maintenanceStart);
    clearInterval(timer);
    clearTimeout(reminderStart);
    clearInterval(reminderTimer);
    // A due date claimed for sending is sent (or released) before the database closes.
    services.reminders.stop();
    Promise.resolve(sending)
      .then(() => app.close())
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));

  await app.listen({ host: config.host, port: config.port });
}

void main();
