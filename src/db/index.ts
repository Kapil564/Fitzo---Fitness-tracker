/**
 * Public API of the local data layer.
 */
export { SQLiteProvider, useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';

export * from './schema';
export * from './types';
export * from './validation';
export { runMigrations } from './migrations';
export { DatabaseProvider } from './DatabaseProvider';
export {
  activitiesRepo,
  saveActivity,
  listActivities,
  getActivityWithPoints,
  deleteActivity,
} from './repositories/activities';
export { settingsRepo, getDailyStepGoal, setDailyStepGoal } from './repositories/settings';
