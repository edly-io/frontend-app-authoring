// When backend APIs are ready this is the ONLY file that changed.
// All components call only the hooks in apiHooks.ts.

import { getConfig } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { getLocale } from '@edx/frontend-platform/i18n';
import type {
  Course,
  Instructor,
  Learner,
  PaginatedCourses,
  PaginatedLearners,
  PaginatedPrograms,
  Program,
  ProgramConfig,
  ProgramDetailResponse,
} from './types';

const getProgramsBaseUrl = () => `${getConfig().STUDIO_BASE_URL}/rwaq/api/programs`;

// Safety bound on getPrograms()'s page walk. At the API's page_size of 10 this
// allows 5,000 programs, while still guaranteeing the loop terminates if the
// API returns an inconsistent count/page_size pair.
const MAX_LIST_PAGES = 500;

// ── Response → Course type transformation ────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toCourse = (d: any): Course => ({
  id: d.course_key,
  displayName: d.display_name,
  org: d.org,
  run: d.run,
});

// ── Response → Program type transformation ──────────────────────────────────
// SlugRelatedField serializes FK as string (short_name / slug), not an object.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toProgram = (d: any): Program => ({
  id: d.program_key,
  displayName: d.name,
  org: d.organization,
  programType: d.program_type,
  run: d.batch,
  shortDescription: d.description ?? '',
  longDescription: d.long_description ?? '',
  introVideoId: d.intro_video_id ?? '',
  status: d.status ?? 'draft',
  isFeatured: d.is_featured ?? false,
  startDate: d.start_date ?? '',
  endDate: d.end_date ?? '',
  image: d.card_image ?? '',
  courses: d.courses?.map(toCourse) ?? [],
  pricingCategory: d.pricing_category || 'is_free',
  regularPrice: d.regular_price ?? null,
  salePrice: d.sale_price ?? null,
  discountPercentage: d.discount_percentage ?? null,
  currency: d.currency ?? 'SAR',
  vatRate: d.vat_rate ?? null,
  vatLabel: d.vat_label ?? '',
  canEnrollLearners: d.can_enroll_learners ?? true,
});

// ── Config — GET /rwaq/api/programs/config/ ───────────────────────────────────
export const getProgramsConfig = async (): Promise<ProgramConfig> => {
  const { data } = await getAuthenticatedHttpClient().get(`${getProgramsBaseUrl()}/config/`);
  return {
    orgs: data.organizations.map((o: any) => ({ id: o.id, name: o.name, shortName: o.short_name })),
    programTypes: data.program_types.map((t: any) => ({ id: t.id, name: t.name, slug: t.slug })),
    // Statuses are stable constants; not returned by config endpoint
    statuses: ['draft', 'active', 'archived'],
  };
};

// ── List — GET /rwaq/api/programs/ ────────────────────────────────────────────
// The endpoint paginates at 10 per page and supports ?search=, ?ordering= and
// ?status= and ?pricing=, so all four are passed through to the server. Filtering
// client-side instead would only ever match within the page already fetched.
export const getProgramsPage = async (
  params: {
    page?: number; search?: string; ordering?: string; status?: string; pricing?: string;
  } = {},
): Promise<PaginatedPrograms> => {
  const { data } = await getAuthenticatedHttpClient().get(`${getProgramsBaseUrl()}/`, {
    params: {
      page: params.page,
      search: params.search || undefined,
      ordering: params.ordering,
      // 'all' is a UI-only value; omit it so the server returns every status.
      status: params.status && params.status !== 'all' ? params.status : undefined,
      // 'all' is a UI-only value here too.
      pricing: params.pricing && params.pricing !== 'all' ? params.pricing : undefined,
    },
  });

  // rwaq-features' list endpoints use edx_rest_framework_extensions'
  // NamespacedPageNumberPagination, which nests metadata under a "pagination"
  // key rather than DRF's default flat { count, next, results } shape — same
  // convention as getCourses()/getLearners() below. Also handle a flat array
  // response, which means the endpoint isn't paginating at all.
  const results: any[] = Array.isArray(data) ? data : (data.results ?? []);
  const pagination = Array.isArray(data) ? null : data.pagination;

  return {
    results: results.map(toProgram),
    count: pagination?.count ?? results.length,
    numPages: pagination?.num_pages ?? 1,
  };
};

// Every program across all pages, for callers that need the whole list rather
// than a page.
export const getPrograms = async (): Promise<Program[]> => {
  const all: Program[] = [];
  let page = 1;

  // Bounded rather than while(true): a malformed count/page_size pair should
  // degrade to a truncated list, not spin forever against the API.
  for (; page <= MAX_LIST_PAGES; page += 1) {
    // eslint-disable-next-line no-await-in-loop
    const { results, numPages } = await getProgramsPage({ page });
    all.push(...results);
    if (page >= numPages) {
      break;
    }
  }

  return all;
};

// ── Detail — GET /rwaq/api/programs/<program_key>/ ───────────────────────────
export const getProgramDetail = async (programId: string): Promise<ProgramDetailResponse> => {
  const { data } = await getAuthenticatedHttpClient().get(`${getProgramsBaseUrl()}/${programId}/`);
  return {
    program: toProgram(data),
  };
};

// ── Create — POST /rwaq/api/programs/ ────────────────────────────────────────
export const createProgram = async (input: Omit<Program, 'id'>): Promise<Program> => {
  const payload = {
    name: input.displayName,
    organization: input.org,
    program_type: input.programType,
    batch: input.run,
  };
  // The backend returns its validation messages in this language.
  const { data } = await getAuthenticatedHttpClient().post(`${getProgramsBaseUrl()}/`, payload, {
    headers: { 'Accept-Language': getLocale() },
  });
  return toProgram(data);
};

// ── Update — PATCH /rwaq/api/programs/<program_key>/ ─────────────────────────
// Always sent as multipart/form-data so card_image (ImageField) works.
// imageFile is undefined when the user has not changed the image.
export const updateProgram = async (
  programId: string,
  data: Partial<Program>,
  imageFile?: File | null,
): Promise<Program> => {
  const formData = new FormData();

  if (data.displayName !== undefined) { formData.append('name', data.displayName); }
  if (data.shortDescription !== undefined) { formData.append('description', data.shortDescription ?? ''); }
  if (data.longDescription !== undefined) { formData.append('long_description', data.longDescription ?? ''); }
  if (data.introVideoId !== undefined) { formData.append('intro_video_id', data.introVideoId ?? ''); }
  if (data.status !== undefined) { formData.append('status', data.status ?? 'draft'); }
  if (data.isFeatured !== undefined) { formData.append('is_featured', String(data.isFeatured)); }
  if (data.startDate !== undefined) { formData.append('start_date', data.startDate ?? ''); }
  if (data.endDate !== undefined) { formData.append('end_date', data.endDate ?? ''); }
  if (data.pricingCategory !== undefined) { formData.append('pricing_category', data.pricingCategory ?? ''); }
  // Multipart cannot carry a real null, so a cleared money field is sent as ''.
  // DRF reads '' as null for these nullable fields, which clears the value.
  if (data.regularPrice !== undefined) { formData.append('regular_price', data.regularPrice ?? ''); }
  if (data.salePrice !== undefined) { formData.append('sale_price', data.salePrice ?? ''); }

  if (imageFile) { formData.append('card_image', imageFile); }

  // Intentionally not sent: org / programType / run (immutable after creation)
  //                         courses (separate API)

  const { data: result } = await getAuthenticatedHttpClient().patch(
    `${getProgramsBaseUrl()}/${programId}/`,
    formData,
  );
  return toProgram(result);
};

// ── All platform courses — GET /rwaq/api/programs/courses/ ───────────────────
export interface GetCoursesParams {
  page?: number;
  search?: string;
  org?: string;
  /** Only courses that can be added to a program: Program-only and in no program yet. */
  linkable?: boolean;
}

export const getCourses = async (params: GetCoursesParams = {}): Promise<PaginatedCourses> => {
  const pageSize = 5; // temporary — lower for pagination testing; revert to backend default
  const { data } = await getAuthenticatedHttpClient().get(
    `${getProgramsBaseUrl()}/courses/`,
    {
      params: {
        page: params.page ?? 1,
        page_size: pageSize,
        ...(params.search ? { search: params.search } : {}),
        ...(params.org ? { org: params.org } : {}),
        ...(params.linkable ? { linkable: 'true' } : {}),
      },
    },
  );
  const results: any[] = data.results ?? [];
  const pagination = data.pagination ?? {};
  const count = pagination.count ?? 0;
  return {
    results: results.map(toCourse),
    count,
    numPages: pagination.num_pages ?? (Math.ceil(count / pageSize) || 1),
  };
};

// ── Add course to program — POST /rwaq/api/programs/<key>/courses/ ────────────
export const addCourseToProgram = async (programId: string, courseId: string): Promise<Course> => {
  const { data } = await getAuthenticatedHttpClient().post(
    `${getProgramsBaseUrl()}/${programId}/courses/`,
    { course_id: courseId },
  );
  return toCourse(data);
};

export interface GetLearnersParams {
  page?: number;
  search?: string;
  /** Ask which users are already in this program. */
  program?: string;
}

// Shared mapping from UserSerializer response ({id, username, email, first_name, last_name})
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toUser = (d: any): Learner => ({
  id: d.username,
  username: d.username,
  email: d.email,
  name: [d.first_name, d.last_name].filter(Boolean).join(' ') || d.username,
  subscriptionEndsAt: d.subscription_ends_at ?? null,
  isProgramEnrolled: d.is_program_enrolled === true,
});

// ── Platform users — GET /rwaq/api/programs/users/?role=instructor|learner ─────
export const getPlatformUsers = async (
  params: { role: 'instructor' | 'learner' } & GetLearnersParams,
): Promise<PaginatedLearners> => {
  const pageSize = 5;
  const { data } = await getAuthenticatedHttpClient().get(
    `${getProgramsBaseUrl()}/users/`,
    {
      params: {
        role: params.role,
        page: params.page ?? 1,
        page_size: pageSize,
        ...(params.search ? { search: params.search } : {}),
        ...(params.program ? { program: params.program } : {}),
      },
    },
  );
  const pagination = data.pagination ?? {};
  const count = pagination.count ?? 0;
  return {
    results: (data.results ?? []).map(toUser),
    count,
    numPages: pagination.num_pages ?? (Math.ceil(count / pageSize) || 1),
  };
};

// ── Course team — GET ${STUDIO_BASE_URL}/api/contentstore/v1/course_team/<id> ─
export const getCourseTeam = async (courseId: string): Promise<Instructor[]> => {
  const { data } = await getAuthenticatedHttpClient().get(
    `${getConfig().STUDIO_BASE_URL}/api/contentstore/v1/course_team/${courseId}`,
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data.users ?? []).map((u: any) => ({
    id: u.username,
    username: u.username,
    email: u.email,
    role: u.role,
    name: u.username,
  }));
};

// ── Program enrollments — GET /rwaq/api/programs/<key>/learners/ ───────────────
// search param is wired but silently ignored until backend adds filter_backends
export const getProgramEnrollments = async (
  programId: string,
  params: GetLearnersParams = {},
): Promise<PaginatedLearners> => {
  const pageSize = 5;
  const { data } = await getAuthenticatedHttpClient().get(
    `${getProgramsBaseUrl()}/${encodeURIComponent(programId)}/members/`,
    {
      params: {
        page: params.page ?? 1,
        page_size: pageSize,
        ...(params.search ? { search: params.search } : {}),
      },
    },
  );
  const pagination = data.pagination ?? {};
  const count = pagination.count ?? 0;
  return {
    results: (data.results ?? []).map((row: {
      id: number; username: string; email: string; name: string; status: 'enrolled' | 'invited';
      course_failures?: string[];
    }) => ({
      id: row.status === 'invited' ? `invite-${row.id}` : row.username,
      username: row.username,
      email: row.email,
      name: row.name,
      status: row.status,
      inviteId: row.status === 'invited' ? row.id : undefined,
      courseFailures: row.course_failures ?? [],
    })),
    count,
    numPages: pagination.num_pages ?? (Math.ceil(count / pageSize) || 1),
    invitedCount: data.invited_count ?? 0,
  };
};

export const cancelProgramInvite = async (programId: string, inviteId: number): Promise<void> => {
  await getAuthenticatedHttpClient().delete(
    `${getProgramsBaseUrl()}/${encodeURIComponent(programId)}/invites/${inviteId}/`,
  );
};

export const downloadProgramMembersCsv = async (programId: string, search: string): Promise<Blob> => {
  const { data } = await getAuthenticatedHttpClient().get(
    `${getProgramsBaseUrl()}/${encodeURIComponent(programId)}/members/csv/`,
    { params: { search, export_language: getLocale() }, responseType: 'blob' },
  );
  return data as Blob;
};

// ── Enroll learner in program — POST /rwaq/api/programs/<key>/learners/ ────────
// reason is kept on the 0-price order recorded when a superadmin enrolls a learner into a paid program.
export const enrollLearnerInProgram = async (programId: string, username: string, reason = ''): Promise<void> => {
  await getAuthenticatedHttpClient().post(
    `${getProgramsBaseUrl()}/${programId}/learners/`,
    { username, reason },
  );
};

export interface ProgramBulkEnrollResult {
  enrolled: { email: string }[];
  already_enrolled: { email: string }[];
  invited: { email: string }[];
  notification_failures: { email: string }[];
  failed: { email: string; reason: string }[];
  course_failures: { email: string; course_id: string; reason: string }[];
}

export const bulkEnrollProgram = async (...args: [string, string, string, boolean, boolean]) => {
  const [programId, emails, reason, autoEnroll, notify] = args;
  const { data } = await getAuthenticatedHttpClient().post(
    `${getProgramsBaseUrl()}/${encodeURIComponent(programId)}/bulk-enroll/`,
    {
      emails, reason, auto_enroll: autoEnroll, notify,
    },
  );
  // Only map indices to addresses when JavaScript and Python parsing agree.
  const addresses = /^[\x20-\x7e\t\r\n]*$/.test(emails)
    ? [...new Set(emails.toLowerCase().split(/[,;،؛\s]+/).filter(Boolean))] : [];
  const addressFor = (index: number) => addresses[index] ?? `#${index + 1}`;
  const result = data as Omit<ProgramBulkEnrollResult, 'failed' | 'course_failures' | 'notification_failures'> & {
    failed: { index: number; email?: string; reason: string }[];
    course_failures: { index: number; email?: string; course_id: string; reason: string }[];
    notification_failures: { index: number; email?: string }[];
  };
  return {
    ...result,
    failed: (result.failed ?? []).map((item) => ({ ...item, email: item.email ?? addressFor(item.index) })),
    course_failures: (result.course_failures ?? []).map((item) => ({
      ...item, email: item.email ?? addressFor(item.index),
    })),
    notification_failures: (result.notification_failures ?? []).map((item) => ({
      ...item, email: item.email ?? addressFor(item.index),
    })),
  };
};

// ── Remove course from program — DELETE /rwaq/api/programs/<key>/courses/ ──────
export const removeCourseFromProgram = async (programId: string, courseId: string): Promise<void> => {
  await getAuthenticatedHttpClient().delete(
    `${getProgramsBaseUrl()}/${programId}/courses/`,
    { params: { course_id: courseId } },
  );
};

// ── Error body: { detail: "..." } from a rejected request ─────────────────────
/** The backend's `detail` message of a failed request, or null when there is none. */
export const getApiErrorDetail = (err: unknown): string | null => {
  const data = (err as { response?: { data?: Record<string, unknown> } })?.response?.data;
  if (typeof data?.detail === 'string' && data.detail) { return data.detail; }
  const fieldError = Object.values(data ?? {}).find((value) => Array.isArray(value) && typeof value[0] === 'string');
  return Array.isArray(fieldError) ? fieldError[0] : null;
};
