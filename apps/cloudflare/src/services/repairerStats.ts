// Whether this cafe shows figures for each repairer: how many repairs they took
// on, how many they fixed, and how long they took. An admin can turn this off
// in Settings, Check-in and options. Nothing is deleted while it is off, so
// the figures come back if it is turned on again.
import { db } from '../db/index.js';
import { cafes } from '../db/schema.js';

export async function repairerStatsOn(): Promise<boolean> {
  const [cafe] = await db.select({ on: cafes.repairerStatsEnabled }).from(cafes).limit(1);
  return cafe?.on ?? true;
}
