import type { BadgeKind, DelayBounds, SlotKey } from './types';

export const SLOT_KEYS: readonly SlotKey[] = ['complete', 'retained'];
export const BADGE_KINDS: readonly BadgeKind[] = ['curriculum', 'course'];
/** Must match the backend's list page size (spec §6.4). */
export const PAGE_SIZE = 50;
export const COURSE_SEARCH_DEBOUNCE_MS = 400;
export const CURRICULUM_TITLE_MAX = 50;
export const CURRICULUM_DESCRIPTION_MAX = 500;
/** A learning path ID: the same rule as a course group's ID (the launch scheme's slug rule). */
export const PATH_SLUG_MAX = 64;
export const BADGE_TITLE_MAX = 50;
export const BADGE_DESCRIPTION_MAX = 500;
/** Must match UBER_BADGE_IMAGE_MAX_BYTES on the backend. */
export const BADGE_IMAGE_MAX_BYTES = 1048576;
export const BADGE_IMAGE_ACCEPT = { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] };
/** Same limit as badge images — both must match UBER_BADGE_IMAGE_MAX_BYTES on the backend. */
export const CURRICULUM_IMAGE_MAX_BYTES = BADGE_IMAGE_MAX_BYTES;
export const CURRICULUM_IMAGE_ACCEPT = BADGE_IMAGE_ACCEPT;
export const CURRICULUM_KINDS = ['learning_path', 'course'] as const;

/** The backend model's default; a new learning path gets it clamped into the bounds (uber-features conf.py). */
export const KC_DELAY_DAYS_DEFAULT = 30;
/** uber-features' default UBER_KC_DELAY_DAYS_MIN/MAX, used when `status/` doesn't send a valid range. */
export const KC_DELAY_DAYS_FALLBACK: DelayBounds = { min: 1, max: 365 };
export const clampDelayDefault = ({ min, max }: DelayBounds) => Math.min(Math.max(KC_DELAY_DAYS_DEFAULT, min), max);
// Defaults match the backend migration's defaults (uber-features 0004_kc_config).
export const KC_PASS_THRESHOLD_DEFAULT = 80;
export const KC_MAX_ATTEMPTS_DEFAULT = 1;
export const CURRICULUM_MANAGEMENT_PATH = '/curriculum-management';
export const BADGES_PATH = '/curriculum-management/badges';
/** Query param that expands and scrolls to one item on the Badges or Curriculums page. */
export const OPEN_PARAM = 'open';
export const badgeUrl = (uuid: string) => `${BADGES_PATH}?${OPEN_PARAM}=${uuid}`;
export const curriculumUrl = (uuid: string) => `${CURRICULUM_MANAGEMENT_PATH}?${OPEN_PARAM}=${uuid}`;
export const COURSE_GROUPS_PATH = '/curriculum-management/course-groups';
export const DEEP_LINKS_PATH = '/curriculum-management/deep-links';
export const GROUP_TITLE_MAX = 255;
/** A group ID as Uber signs it into a launch link (the launch scheme's `groups` rule). */
export const GROUP_SLUG_MAX = 64;
export const GROUP_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
export const LAUNCH_TARGETS = ['home', 'course', 'optional'] as const;
