import type { App } from '../../lib/router.js';
import { adminEventsRoutes } from './events.js';
import { adminVenuesRoutes } from './venues.js';
import { adminSkillsRoutes } from './skills.js';
import { adminUsersRoutes } from './users.js';
import { adminRepairsRoutes } from './repairs.js';
import { adminStatsRoutes } from './stats.js';
import { adminSettingsRoutes } from './settings.js';
import { adminUploadsRoutes } from './uploads.js';
import { adminDashboardRoutes } from './dashboard.js';
import { adminBoardRoutes } from './board.js';
import { adminBackupRoutes } from './backup.js';
import { adminTelemetryRoutes } from './telemetry.js';
import { adminUpdatesRoutes } from './updates.js';
import { adminLinuxRoutes } from './linux.js';
import { adminListingRoutes } from './listing.js';
import { adminIfixitRoutes } from './ifixit.js';
import { adminHistoryRoutes } from './history.js';

export async function adminRoutes(app: App): Promise<void> {
  app.addHook('preHandler', app.requireRole('super_admin', 'admin'));
  await app.register(adminDashboardRoutes);
  await app.register(adminEventsRoutes);
  await app.register(adminVenuesRoutes);
  await app.register(adminSkillsRoutes);
  await app.register(adminUsersRoutes);
  await app.register(adminRepairsRoutes);
  await app.register(adminStatsRoutes);
  await app.register(adminSettingsRoutes);
  await app.register(adminUploadsRoutes);
  await app.register(adminBoardRoutes);
  await app.register(adminBackupRoutes);
  await app.register(adminTelemetryRoutes);
  await app.register(adminUpdatesRoutes);
  await app.register(adminLinuxRoutes);
  await app.register(adminListingRoutes);
  await app.register(adminIfixitRoutes);
  await app.register(adminHistoryRoutes);
}
