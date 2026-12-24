// Some cafes do not want to count repairs for each repairer, because it can
// feel like a competition.
//
// repairer_stats_enabled: show figures for each repairer. On, as it always was,
// until an admin turns it off. Totals for the whole cafe are not affected.
export default `ALTER TABLE cafes ADD COLUMN repairer_stats_enabled INTEGER NOT NULL DEFAULT 1;`;
