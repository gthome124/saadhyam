// Every synced record has an id and updatedAt. Deletes are soft (deleted = 1) so that
// importing a backup on another device can carry the deletion across.
export interface Synced {
  id: string;
  updatedAt: number;
  deleted?: 0 | 1;
}

export interface WeightEntry extends Synced {
  ts: number; // when the weight was taken
  day: string; // local YYYY-MM-DD of ts
  lb: number;
  note?: string;
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealItem {
  text: string; // the user's words for this item
  foodId?: string;
  name: string; // matched food name
  qty: number;
  unit: string;
  kcal: number;
  source: 'personal' | 'indian' | 'common' | 'usda' | 'manual' | 'barcode' | 'ai';
}

export interface Meal extends Synced {
  ts: number;
  day: string;
  description: string;
  mealType?: MealType;
  kcal: number;
  items?: MealItem[];
}

export interface Fast extends Synced {
  start: number;
  end?: number; // undefined while running
  goalHours: number;
  plan: string; // '16:8', '18:6', '20:4', 'OMAD', 'custom'
}

export interface PersonalFood extends Synced {
  name: string;
  aliases?: string[];
  unit: string;
  kcalPerUnit: number;
}

export interface Combo extends Synced {
  name: string;
  description: string;
  items: MealItem[];
  kcal: number;
}

/** Synced settings: key/value. Key = id. */
export interface Setting extends Synced {
  value: unknown;
}

/** Device-only values, never exported (API key, last backup time, seen badges). */
export interface LocalValue {
  id: string;
  value: unknown;
}

export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'very' | 'extra';

export interface Profile {
  heightIn?: number;
  age?: number;
  sex?: Sex;
  activity?: Activity;
  startLb?: number;
  goalLb?: number;
  weeklyLossLb?: number; // chosen rate for the calorie target
  milestoneStep?: number; // lb between auto milestones
  customMilestones?: number[]; // replaces auto milestones when set
  fastPlan?: string;
  fastCustomHours?: number;
  onboarded?: boolean;
}
