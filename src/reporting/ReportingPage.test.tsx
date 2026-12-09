import userEvent from '@testing-library/user-event';
import {
  initializeMocks,
  render,
  screen,
  waitFor,
  within,
} from '@src/testUtils';

import ReportingPage from './ReportingPage';
import {
  getAllCurriculumsUrl,
  getAssessmentStatsUrl,
  getCourseEnrollmentsCsvUrl,
  getCourseEnrollmentsUrl,
  getCurriculumAssignmentsCsvUrl,
  getCurriculumAssignmentsUrl,
  getStaffCoursesUrl,
  getUberFlagsUrl,
} from './data/api';

// The page shell (Studio header, home tab bar, footer) is covered by its own tests; stub it out so
// these tests only exercise the reporting tabs.
jest.mock('../header', () =>
  function MockHeader() {
    return <div />;
  });
jest.mock('../curriculum-management/StudioHomeNav', () =>
  function MockNav() {
    return <div />;
  });
jest.mock('@edx/frontend-component-footer', () => ({
  StudioFooterSlot: () => <div />,
}));

const courseId = 'course-v1:Uber+101+2026';
const otherCourseId = 'course-v1:Uber+202+2026';
const curriculumUuid = 'abc-123';

const enrollment = (n: number, badge = { badge_awarded: true, badge_configured: true }) => ({
  username: `learner${n}`,
  email: `learner${n}@example.com`,
  name: `Learner ${n}`,
  enrolled_at: '2026-10-29T10:00:00Z',
  last_activity: null,
  progress_pct: 50,
  completed_units: 5,
  total_units: 10,
  completed_at: null,
  ...badge,
});

const assignment = () => ({
  username: 'assigned1',
  email: 'assigned1@example.com',
  name: 'Assigned One',
  assigned_at: '2026-10-01T00:00:00Z',
  active: true,
  courses_completed: 1,
  courses_total: 3,
  complete_at: null,
  complete_badge_awarded_at: null,
  complete_badge_configured: false,
  retained_at: null,
  retained_badge_awarded_at: null,
  retained_badge_configured: false,
  kc_score_pct: 90,
  kc_passed: true,
});

const summary = (over = {}) => ({
  counted: 0,
  learners: 0,
  avg_pre_pct: null,
  avg_post_pct: null,
  gain_pct: null,
  ...over,
});

const outcome = (over = {}) => ({ attempted: 0, passed: 0, failed: 0, pass_rate_pct: null, ...over });

const emptyStats = {
  courses: { totals: { ...summary(), ...outcome() }, rows: [] },
  retention: { totals: { counted: 0, ...outcome() }, rows: [] },
  curriculum_retention: {
    totals: { counted: 0, ...outcome() },
    completion: { counted: 0, ...outcome() },
    rows: [],
  },
};

let axiosMock;

const openCoursesTab = async () => {
  await userEvent.click(await screen.findByRole('tab', { name: 'Courses' }));
};

/**
 * Pick an entry out of one of the comboboxes. Typing re-filters the list against whatever options
 * the box holds right now, so the retry also waits out the request that fills it; a click would
 * toggle the dropdown shut instead of retrying.
 */
const findOption = async (label: string, typed: string, name: string) => {
  const box = await screen.findByLabelText(label);
  await waitFor(async () => {
    await userEvent.clear(box);
    await userEvent.type(box, typed);
    expect(screen.queryByRole('option', { name })).toBeInTheDocument();
  });
};

const pick = async (label: string, name: string) => {
  await findOption(label, name, name);
  await userEvent.click(screen.getByRole('option', { name }));
};

const openCurriculumsTab = async () => {
  await userEvent.click(await screen.findByRole('tab', { name: 'Learning Paths' }));
};

const selectCourse = async () => {
  await openCoursesTab();
  await pick('Course', 'Uber 101');
};

const selectCurriculum = async () => {
  await openCurriculumsTab();
  await pick('Learning Path', 'Onboarding');
};

describe('<ReportingPage />', () => {
  beforeEach(() => {
    ({ axiosMock } = initializeMocks());
    axiosMock.onGet(getUberFlagsUrl()).reply(200, { enable_reporting: true });
    axiosMock.onGet(getStaffCoursesUrl()).reply(200, [{ course_id: courseId, display_name: 'Uber 101' }]);
    axiosMock.onGet(getAllCurriculumsUrl()).reply(200, [{ uuid: curriculumUuid, title: 'Onboarding' }]);
    axiosMock.onGet(getAssessmentStatsUrl()).reply(200, emptyStats);
  });

  describe('the waffle gate', () => {
    it('does not exist for a user the reporting flag is off for', async () => {
      axiosMock.onGet(getUberFlagsUrl()).reply(200, { enable_reporting: false });
      render(<ReportingPage />, { path: '/reporting' });

      // Opening /reporting directly used to render the page and call the API, so the reader met a
      // generic error instead of being told the page is not there.
      expect(await screen.findByTestId('notFoundAlert')).toBeInTheDocument();
      expect(screen.queryByRole('tab', { name: 'Courses' })).not.toBeInTheDocument();
    });

    it('reads a 404 on the flag call as the page not existing', async () => {
      axiosMock.onGet(getUberFlagsUrl()).reply(404);
      render(<ReportingPage />, { path: '/reporting' });

      expect(await screen.findByTestId('notFoundAlert')).toBeInTheDocument();
    });
  });

  it('asks a client error only once, instead of retrying something final', async () => {
    axiosMock.onGet(getCurriculumAssignmentsUrl(curriculumUuid)).reply(403);
    render(<ReportingPage />, { path: '/reporting' });
    await selectCurriculum();
    await screen.findByText(/global staff/i);

    // Without the retry rule React Query asks three more times, with backoff, before showing anything.
    const asked = axiosMock.history.get.filter(
      r => r.url === getCurriculumAssignmentsUrl(curriculumUuid),
    );
    expect(asked).toHaveLength(1);
  });

  it('says so when the course list itself fails, instead of offering an empty picker', async () => {
    axiosMock.onGet(getStaffCoursesUrl()).reply(400);
    render(<ReportingPage />, { path: '/reporting' });
    await openCoursesTab();

    expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument();
  });

  it('tells course staff why the curriculum picker is empty', async () => {
    // Learning paths are global-staff only, so this 403s for course staff every time.
    axiosMock.onGet(getAllCurriculumsUrl()).reply(403);
    render(<ReportingPage />, { path: '/reporting' });
    await openCurriculumsTab();

    expect(await screen.findByText(/global staff/i)).toBeInTheDocument();
  });

  it('shows no table until a course is picked', async () => {
    axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(200, { count: 1, results: [enrollment(1)] });
    render(<ReportingPage />, { path: '/reporting' });

    // The page heading carries the subtitle alongside the title.
    expect(await screen.findByRole('heading', { name: /Reporting/ })).toBeInTheDocument();
    await openCoursesTab();
    expect(screen.getByText('Select a course')).toBeInTheDocument();
    expect(screen.queryByText('learner1')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Download CSV/ })).not.toBeInTheDocument();
  });

  it('shows enrollment data and the CSV link once a course is picked', async () => {
    axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(200, { count: 1, results: [enrollment(1)] });
    render(<ReportingPage />, { path: '/reporting' });
    await selectCourse();

    expect(await screen.findByText('learner1')).toBeInTheDocument();
    expect(screen.getByText('learner1@example.com')).toBeInTheDocument();
    expect(screen.getByText('Oct 29, 2026')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download CSV/ })).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(200, { count: 0, results: [] });
    render(<ReportingPage />, { path: '/reporting' });
    await selectCourse();

    expect(await screen.findByText('No learners are enrolled in this course yet.')).toBeInTheDocument();
  });

  it('shows an alert on error', async () => {
    // A 400 rather than a 500: a 4xx is final, so the alert is immediate. The retry rule has its own test.
    axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(400);
    render(<ReportingPage />, { path: '/reporting' });
    await selectCourse();

    expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument();
  });

  it('tells a course-staff user what a 403 means instead of asking them to retry', async () => {
    // Curriculum reports are global-staff only, so retrying will never succeed here.
    axiosMock.onGet(getCurriculumAssignmentsUrl(curriculumUuid)).reply(403);
    render(<ReportingPage />, { path: '/reporting' });
    await selectCurriculum();

    expect(await screen.findByText(/global staff access/)).toBeInTheDocument();
    expect(screen.queryByText(/Please try again/)).not.toBeInTheDocument();
  });

  it('searches server-side', async () => {
    axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(200, { count: 1, results: [enrollment(1)] });
    render(<ReportingPage />, { path: '/reporting' });
    await selectCourse();
    await screen.findByText('learner1');

    await userEvent.type(screen.getByRole('searchbox'), 'zed{enter}');
    await waitFor(() => {
      expect(axiosMock.history.get.some(r => r.params?.search === 'zed' && r.params?.page === 1)).toBe(true);
    });
  });

  it('paginates', async () => {
    axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(200, { count: 60, results: [enrollment(1)] });
    render(<ReportingPage />, { path: '/reporting' });
    await selectCourse();
    await screen.findByText('learner1');

    await userEvent.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() => {
      expect(axiosMock.history.get.some(r => r.params?.page === 2)).toBe(true);
    });
  });

  it('shows a course badge as awarded, not awarded or absent', async () => {
    axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(200, {
      count: 3,
      results: [
        enrollment(1, { badge_awarded: true, badge_configured: true }),
        enrollment(2, { badge_awarded: false, badge_configured: true }),
        // No badge is linked to this course at all, so there is nothing for anyone to earn.
        enrollment(3, { badge_awarded: false, badge_configured: false }),
      ],
    });
    render(<ReportingPage />, { path: '/reporting' });
    await selectCourse();

    expect(await screen.findByText('learner1')).toBeInTheDocument();
    expect(screen.getByText('Awarded', { selector: 'span.reporting-badge' })).toBeInTheDocument();
    expect(screen.getByText('Not Awarded', { selector: 'span.reporting-badge' })).toBeInTheDocument();
    expect(screen.getByText('No Badge', { selector: 'span.reporting-badge' })).toBeInTheDocument();
  });

  it('falls back to the two-state read when the backend sends no badge_configured', async () => {
    // A server that predates the field must not turn an earned badge into "No Badge".
    const { badge_configured: _omitted, ...withoutField } = enrollment(1);
    axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(200, { count: 1, results: [withoutField] });
    render(<ReportingPage />, { path: '/reporting' });
    await selectCourse();

    expect(await screen.findByText('learner1')).toBeInTheDocument();
    expect(screen.getByText('Awarded', { selector: 'span.reporting-badge' })).toBeInTheDocument();
    expect(screen.queryByText('No Badge')).not.toBeInTheDocument();
  });

  it('marks an empty Complete slot as having no badge rather than as a missed milestone', async () => {
    axiosMock.onGet(getCurriculumAssignmentsUrl(curriculumUuid)).reply(200, {
      count: 1,
      // No badge is linked to the Complete slot, so there is nothing for this learner to have earned.
      results: [{ ...assignment(), complete_badge_configured: false }],
    });
    render(<ReportingPage />, { path: '/reporting' });
    await selectCurriculum();

    expect(await screen.findByText('assigned1')).toBeInTheDocument();
    expect(screen.getByText('No Badge', { selector: 'span.reporting-badge' })).toBeInTheDocument();
    expect(screen.queryByText('Not Awarded')).not.toBeInTheDocument();
  });

  it('leaves out the Knowledge Check Taken and Retained Badge columns', async () => {
    // Knowledge Check Taken carried the same timestamp as Retained At whenever both were set, and the
    // Retained slot badge duplicated what Retained At already says.
    axiosMock.onGet(getCurriculumAssignmentsUrl(curriculumUuid)).reply(200, {
      count: 1,
      results: [{ ...assignment(), kc_taken_at: '2026-10-20T00:00:00Z', retained_at: '2026-10-20T00:00:00Z' }],
    });
    render(<ReportingPage />, { path: '/reporting' });
    await selectCurriculum();

    expect(await screen.findByText('assigned1')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Retained At' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Knowledge Check Taken' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Retained Badge' })).not.toBeInTheDocument();
  });

  it('names the completion column for the learning path and shows the Complete badge as a status', async () => {
    // The badge is awarded on completion, so showing its award date put the same date in two adjacent
    // columns. The badge column is a status, like the course table's, and the date column says which
    // completion it means -- the path's, not the courses inside it.
    axiosMock.onGet(getCurriculumAssignmentsUrl(curriculumUuid)).reply(200, {
      count: 1,
      results: [{
        ...assignment(),
        complete_at: '2026-10-19T00:00:00Z',
        complete_badge_awarded_at: '2026-10-20T00:00:00Z',
        complete_badge_configured: true,
      }],
    });
    render(<ReportingPage />, { path: '/reporting' });
    await selectCurriculum();

    expect(await screen.findByText('assigned1')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Learning Path Completed At' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Completed At' })).not.toBeInTheDocument();
    expect(screen.getByText('Awarded', { selector: 'span.reporting-badge' })).toBeInTheDocument();
    expect(screen.queryByText('Oct 20, 2026')).not.toBeInTheDocument();
  });

  it('puts the chosen name back in the picker when a half-typed one is abandoned', async () => {
    // Otherwise the box reads "Uber 2" while the table below it is still Uber 101's.
    axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(200, { count: 1, results: [enrollment(1)] });
    render(<ReportingPage />, { path: '/reporting' });
    await selectCourse();
    await screen.findByText('learner1');

    const box = screen.getByLabelText('Course');
    await userEvent.type(box, 'Uber 2');
    await userEvent.tab();

    expect(box).toHaveValue('');
    expect(screen.getByText('Uber 101')).toBeInTheDocument();
    expect(screen.getByText('learner1')).toBeInTheDocument();
  });

  it('tells two courses of the same name apart, because the picker goes by id', async () => {
    // Display names are not unique in Open edX. A picker keyed on the title would quietly leave the
    // first course's report on screen when the reader asked for the second.
    axiosMock.onGet(getStaffCoursesUrl()).reply(200, [
      { course_id: courseId, display_name: 'Driver Safety' },
      { course_id: otherCourseId, display_name: 'Driver Safety' },
    ]);
    axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(200, { count: 1, results: [enrollment(1)] });
    axiosMock.onGet(getCourseEnrollmentsUrl(otherCourseId)).reply(200, { count: 1, results: [enrollment(2)] });
    render(<ReportingPage />, { path: '/reporting' });
    await openCoursesTab();

    const box = await screen.findByLabelText('Course');
    await waitFor(async () => {
      await userEvent.type(box, 'Driver');
      expect(screen.queryAllByRole('option')).toHaveLength(2);
    });
    await userEvent.click(screen.getAllByRole('option')[1]);

    expect(await screen.findByText('learner2')).toBeInTheDocument();
    expect(screen.queryByText('learner1')).not.toBeInTheDocument();
  });

  it('shows no learning path table until one is picked', async () => {
    render(<ReportingPage />, { path: '/reporting' });

    await openCurriculumsTab();
    expect(await screen.findByText('Select a learning path')).toBeInTheDocument();
    expect(screen.queryByText('assigned1')).not.toBeInTheDocument();
  });
  describe('the knowledge-gain tabs', () => {
    // The two stats tables on the Courses tab count different things - courses above, curriculums
    // in the retention breakdown - so assertions name the panel they mean.
    const breakdownPanel = () =>
      screen.getByRole('heading', { name: 'Course breakdown' }).closest('.reporting-panel') as HTMLElement;

    const populated = {
      courses: {
        totals: {
          ...summary({ counted: 2, learners: 8, avg_pre_pct: 30, avg_post_pct: 85, gain_pct: 55 }),
          ...outcome({ attempted: 6, passed: 4, failed: 2, pass_rate_pct: 66.7 }),
        },
        rows: [{
          course_id: courseId,
          display_name: 'Uber 101',
          ...summary({ counted: 1, learners: 5, avg_pre_pct: 30, avg_post_pct: 85, gain_pct: 55 }),
          ...outcome({ attempted: 5, passed: 4, failed: 1, pass_rate_pct: 80 }),
        }],
      },
      retention: {
        totals: { counted: 1, ...outcome({ attempted: 4, passed: 3, failed: 1, pass_rate_pct: 75 }) },
        rows: [{
          course_id: courseId,
          display_name: 'Uber 101',
          retention_course_id: 'course-v1:Uber+R101+2026',
          assigned: 5,
          delay_days: 15,
          pass_threshold_pct: 80,
          max_attempts: 1,
          ...outcome({ attempted: 4, passed: 3, failed: 1, pass_rate_pct: 75 }),
        }],
      },
      curriculum_retention: {
        totals: { counted: 1, ...outcome({ attempted: 2, passed: 2, failed: 0, pass_rate_pct: 100 }) },
        completion: { counted: 1, ...outcome({ attempted: 4, passed: 2, failed: 2, pass_rate_pct: 50 }) },
        rows: [{
          uuid: curriculumUuid,
          title: 'Onboarding',
          retention_course_id: 'course-v1:Uber+R202+2026',
          courses_total: 3,
          assigned: 4,
          completed: 2,
          delay_days: 30,
          pass_threshold_pct: 80,
          max_attempts: 2,
          ...outcome({ attempted: 2, passed: 2, failed: 0, pass_rate_pct: 100 }),
        }],
      },
    };

    it('opens on the course report and charts its comparison and outcomes', async () => {
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, populated);
      render(<ReportingPage />, { path: '/reporting' });

      // The two charts share a row; the table is a panel of its own below them.
      expect(await screen.findByRole('heading', { name: 'Before and after' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Final check outcomes' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Course breakdown' })).toBeInTheDocument();
      // Both bars of each chart are labelled, so neither is identified by its colour alone.
      expect(screen.getByText('Before')).toBeInTheDocument();
      // Retention draws a second outcome chart on this tab, so both have a "Passed" bar.
      expect(screen.getAllByText('Passed')).toHaveLength(2);
      // The scope lives in each chart's own caption.
      expect(screen.getByText('2 courses, 8 course enrollments')).toBeInTheDocument();
      expect(screen.getByText('6 learners sat the Final check')).toBeInTheDocument();
    });

    it('pages through a stats table that is longer than one page', async () => {
      // The search box and the pager share this component: an unstable handler identity once made
      // the search reset the page on every render, which stranded every row after the tenth.
      const many = Array.from({ length: 12 }, (_, i) => ({
        ...populated.courses.rows[0],
        course_id: `course-v1:Uber+C${i}+2026`,
        display_name: `Course ${String(i + 1).padStart(2, '0')}`,
      }));
      axiosMock.onGet(getAssessmentStatsUrl())
        .reply(200, { ...populated, courses: { ...populated.courses, rows: many } });
      render(<ReportingPage />, { path: '/reporting' });
      await screen.findByRole('heading', { name: 'Course breakdown' });
      expect(within(breakdownPanel()).getByText('Course 01')).toBeInTheDocument();
      expect(within(breakdownPanel()).queryByText('Course 11')).not.toBeInTheDocument();

      await userEvent.click(within(breakdownPanel()).getByRole('button', { name: /next/i }));

      expect(within(breakdownPanel()).getByText('Course 11')).toBeInTheDocument();
      expect(within(breakdownPanel()).queryByText('Course 01')).not.toBeInTheDocument();
    });

    it('searches a stats table down to the rows whose name matches', async () => {
      // Every row is already in hand, so the filter is local and the count below the table follows it.
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, {
        ...populated,
        courses: {
          ...populated.courses,
          rows: [
            populated.courses.rows[0],
            { ...populated.courses.rows[0], course_id: otherCourseId, display_name: 'Safety 202' },
          ],
        },
      });
      render(<ReportingPage />, { path: '/reporting' });
      await screen.findByRole('heading', { name: 'Course breakdown' });
      expect(within(breakdownPanel()).getByText('2 courses')).toBeInTheDocument();

      // Case-insensitive and on part of the name: a reader scanning for a course types what they remember.
      await userEvent.type(within(breakdownPanel()).getByRole('searchbox'), 'safety');

      expect(within(breakdownPanel()).getByText('Safety 202')).toBeInTheDocument();
      expect(within(breakdownPanel()).queryByText('Uber 101')).not.toBeInTheDocument();
      expect(within(breakdownPanel()).getByText('1 course')).toBeInTheDocument();
    });

    it('says so when a stats table search matches nothing, rather than showing an empty table', async () => {
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, populated);
      render(<ReportingPage />, { path: '/reporting' });
      await screen.findByRole('heading', { name: 'Course breakdown' });

      await userEvent.type(within(breakdownPanel()).getByRole('searchbox'), 'nothing by this name');

      expect(within(breakdownPanel()).getByText('Nothing matches your search.')).toBeInTheDocument();
      expect(within(breakdownPanel()).queryByRole('columnheader')).not.toBeInTheDocument();
    });

    it('reports retention of a single course beside the knowledge gain', async () => {
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, populated);
      render(<ReportingPage />, { path: '/reporting' });

      expect(await screen.findByRole('heading', { name: 'Knowledge retention outcomes' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Knowledge retention breakdown' })).toBeInTheDocument();
      // Learners who have not sat it yet are counted as assigned, not as a failure.
      expect(screen.getByText('4 learners sat a knowledge retention check')).toBeInTheDocument();
      expect(screen.getByText('15d · 80% · 1 attempt')).toBeInTheDocument();
    });

    it('names the retention rows after the curriculum, not the course inside it', async () => {
      // Each row is a `kind: 'course'` curriculum wrapping one course, and the two are named
      // separately: the table has to show the title the author gave the curriculum in Studio.
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, populated);
      render(<ReportingPage />, { path: '/reporting' });

      await screen.findByRole('heading', { name: 'Knowledge retention breakdown' });
      const panel = screen.getByRole('heading', { name: 'Knowledge retention breakdown' })
        .closest('.reporting-panel') as HTMLElement;
      expect(within(panel).getByRole('columnheader', { name: 'Learning Path' })).toBeInTheDocument();
      expect(within(panel).queryByRole('columnheader', { name: 'Course' })).not.toBeInTheDocument();
      expect(within(panel).getByText('1 learning path')).toBeInTheDocument();
    });

    it('leaves the retention section out when the backend does not send it', async () => {
      const { retention, ...withoutRetention } = populated;
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, withoutRetention);
      render(<ReportingPage />, { path: '/reporting' });

      expect(await screen.findByRole('heading', { name: 'Course breakdown' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Knowledge retention outcomes' })).not.toBeInTheDocument();
    });

    it('reports learning-path retention on the Curriculums tab', async () => {
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, populated);
      render(<ReportingPage />, { path: '/reporting' });
      await openCurriculumsTab();

      expect(await screen.findByRole('heading', { name: 'Knowledge retention by learning path' })).toBeInTheDocument();
      // The path is also an option in the picker below, so look in the retention table specifically.
      expect(within(screen.getByRole('table')).getByText('Onboarding')).toBeInTheDocument();
      expect(screen.getByText('30d · 80% · 2 attempts')).toBeInTheDocument();
      // Completion sits beside retention: a different cohort, so not a second pass/fail chart.
      expect(screen.getByRole('heading', { name: 'Path completion' })).toBeInTheDocument();
      expect(screen.getByText('In progress')).toBeInTheDocument();
      expect(screen.getByText('4 learners on a learning path')).toBeInTheDocument();
      // Completion counts everyone assigned, retention only those who sat the check: different cohorts.
      expect(screen.getByRole('img', { name: 'Path completion: 2 finished, 2 still working.' })).toBeInTheDocument();
    });

    it('still charts path completion when not one path carries a check', async () => {
      // Completion and knowledge retention cover different sets of paths: a learner finishes a path
      // whether or not it has a check, so the completion figures must not leave with the retention ones.
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, {
        ...populated,
        curriculum_retention: {
          totals: { counted: 0, ...outcome() },
          completion: { counted: 3, ...outcome({ attempted: 9, passed: 5, failed: 4, pass_rate_pct: 55.6 }) },
          rows: [],
        },
      });
      render(<ReportingPage />, { path: '/reporting' });
      await openCurriculumsTab();

      expect(await screen.findByRole('heading', { name: 'Path completion' })).toBeInTheDocument();
      expect(screen.getByText('9 learners on a learning path')).toBeInTheDocument();
      expect(screen.getByRole('img', { name: 'Path completion: 5 finished, 4 still working.' }))
        .toBeInTheDocument();
      // The retention half says why it is empty, and takes its table with it.
      expect(screen.getByText(/no knowledge retention to report/i)).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Knowledge retention by learning path' }))
        .not.toBeInTheDocument();
    });

    it('charts the platform-wide comparison, not a column per course', async () => {
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, populated);
      render(<ReportingPage />, { path: '/reporting' });

      const chart = await screen.findByRole('img', { name: /average score/ });
      // Exactly two columns: the aggregate before and after. The per-course detail is the table's job.
      expect(chart.querySelectorAll('rect.reporting-chart__bar')).toHaveLength(2);
      expect([...chart.querySelectorAll('text.reporting-chart__value')].map(n => n.textContent))
        .toEqual(['30%', '85%']);
      // The gain is drawn as the span between the two tops.
      expect(chart.querySelector('text.reporting-chart__delta-value')).toHaveTextContent('+55');
    });

    it('charts how many learners passed the Final check and how many did not', async () => {
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, populated);
      render(<ReportingPage />, { path: '/reporting' });

      const outcomeChart = await screen.findByRole('img', { name: /passed the Final check/ });
      expect([...outcomeChart.querySelectorAll('text.reporting-chart__value')].map(n => n.textContent))
        .toEqual(['4', '2']);
    });

    it('says the course "after" figure covers everyone who sat the check', async () => {
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, populated);
      render(<ReportingPage />, { path: '/reporting' });

      expect(await screen.findByText(/whether or not they passed it/)).toBeInTheDocument();
    });

    it('explains that a course without both checks is left out', async () => {
      render(<ReportingPage />, { path: '/reporting' });

      expect(await screen.findByText(/No course has both a Quick check and a Final check/)).toBeInTheDocument();
    });

    it('shows a qualifying course nobody has finished as having nothing to compare', async () => {
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, {
        ...populated,
        courses: {
          totals: { ...summary({ counted: 1 }), ...outcome() },
          rows: [{
            course_id: courseId,
            display_name: 'Uber 101',
            ...summary({ counted: 1 }),
            ...outcome(),
          }],
        },
      });
      render(<ReportingPage />, { path: '/reporting' });

      expect(await screen.findByText(/nothing to compare/)).toBeInTheDocument();
      // The row is still listed: the course is set up, it just has no results yet. The name is also an
      // option in the course picker below, so look for it in the breakdown table specifically.
      expect(within(screen.getAllByRole('table')[0]).getByText('Uber 101')).toBeInTheDocument();
      // And two zero bars would read as a failure rather than as "nobody has sat it".
      expect(screen.getByText('No learner has sat a Final check yet.')).toBeInTheDocument();
    });

    it('paginates the breakdown once it grows past a page', async () => {
      const rows = Array.from({ length: 14 }, (_, i) => ({
        course_id: `course-v1:Uber+${i}+2026`,
        display_name: `Course ${i}`,
        ...summary({ counted: 1, learners: 2, avg_pre_pct: 30, avg_post_pct: 85, gain_pct: 55 }),
        ...outcome({ attempted: 2, passed: 2, failed: 0, pass_rate_pct: 100 }),
      }));
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, {
        ...populated,
        courses: { totals: populated.courses.totals, rows },
      });
      render(<ReportingPage />, { path: '/reporting' });

      // 14 rows over a page size of 10: the first page holds ten of them and a control turns the rest.
      await screen.findByRole('heading', { name: 'Course breakdown' });
      const breakdown = screen.getAllByRole('table')[0];
      expect(within(breakdown).getAllByRole('row')).toHaveLength(11); // ten rows plus the header
      expect(within(breakdownPanel()).getByText('14 courses')).toBeInTheDocument();
      expect(within(breakdownPanel()).getByRole('navigation', { name: 'Reporting pagination' })).toBeInTheDocument();
    });

    it('leaves the pagination control off a breakdown that fits on one page', async () => {
      axiosMock.onGet(getAssessmentStatsUrl()).reply(200, populated);
      render(<ReportingPage />, { path: '/reporting' });

      // One qualifying course: the count still shows, but there is no page to turn to.
      await screen.findByRole('heading', { name: 'Course breakdown' });
      expect(within(breakdownPanel()).getByText('1 course')).toBeInTheDocument();
      expect(within(breakdownPanel()).queryByRole('navigation')).not.toBeInTheDocument();
    });

    it('reports a failed request on the Curriculums tab too, which has nothing else to report it', async () => {
      axiosMock.onGet(getAssessmentStatsUrl()).reply(400);
      render(<ReportingPage />, { path: '/reporting' });
      await openCurriculumsTab();

      // Returning nothing here would read as "no learning paths have a check" rather than a failure.
      expect(await screen.findByRole('alert')).toHaveTextContent(/could not be loaded|try again/i);
    });

    it('hides the figures from course staff without putting an error over a page that works', async () => {
      // Any course author can open the Courses tab and use the picker, but assessment-stats/ is global
      // staff only. A red alert about a dashboard they never asked for is worse than no dashboard.
      axiosMock.onGet(getAssessmentStatsUrl()).reply(403);
      render(<ReportingPage />, { path: '/reporting' });
      await openCoursesTab();

      // Far enough to prove the list arrived, but short of choosing a course: picking one would
      // fire the enrollments request, and its own failure is not what this test is about.
      await findOption('Course', 'Uber 10', 'Uber 101');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('still reports a non-403 failure of the figures, which is not an access problem', async () => {
      // 404 rather than 500: a 4xx is final, so the alert appears without waiting out three retries.
      axiosMock.onGet(getAssessmentStatsUrl()).reply(404);
      render(<ReportingPage />, { path: '/reporting' });
      await openCoursesTab();

      expect(await screen.findByRole('alert')).toHaveTextContent(/could not be loaded|try again/i);
    });
  });
  describe('CSV export', () => {
    // The download is the one place the page hands a file to the user, and it was never exercised:
    // the only assertion looked for a <a> that had already become a <button>, so it could not fail.
    beforeEach(() => {
      Object.defineProperty(URL, 'createObjectURL', { value: jest.fn(() => 'blob:csv'), writable: true });
      Object.defineProperty(URL, 'revokeObjectURL', { value: jest.fn(), writable: true });
    });

    const csvRequests = () => axiosMock.history.get.filter((r) => (r.url ?? '').includes('format=csv'));

    it('asks for the enrollment CSV as a blob, over the authenticated client', async () => {
      axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(200, { count: 1, results: [enrollment(1)] });
      axiosMock.onGet(getCourseEnrollmentsCsvUrl(courseId)).reply(200, 'a,b\n1,2');
      render(<ReportingPage />, { path: '/reporting' });
      await selectCourse();

      await userEvent.click(await screen.findByRole('button', { name: /Download CSV/ }));

      await waitFor(() => expect(csvRequests()).toHaveLength(1));
      // A plain <a href download> would have sent no auth header at all across origins.
      expect(csvRequests()[0].responseType).toBe('blob');
      expect(csvRequests()[0].url).toBe(getCourseEnrollmentsCsvUrl(courseId));
    });

    it('carries the active search into the exported file', async () => {
      axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(200, { count: 1, results: [enrollment(1)] });
      axiosMock.onGet(getCourseEnrollmentsCsvUrl(courseId, 'learner1')).reply(200, 'a,b');
      render(<ReportingPage />, { path: '/reporting' });
      await selectCourse();

      await userEvent.type(screen.getByRole('searchbox'), 'learner1{enter}');
      await waitFor(() => expect(screen.getByRole('button', { name: /Download CSV/ })).toBeEnabled());
      await userEvent.click(screen.getByRole('button', { name: /Download CSV/ }));

      await waitFor(() => expect(csvRequests()).toHaveLength(1));
      expect(csvRequests()[0].url).toContain('search=learner1');
    });

    it('shows an alert when the export fails', async () => {
      axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(200, { count: 1, results: [enrollment(1)] });
      axiosMock.onGet(getCourseEnrollmentsCsvUrl(courseId)).reply(500);
      render(<ReportingPage />, { path: '/reporting' });
      await selectCourse();

      await userEvent.click(await screen.findByRole('button', { name: /Download CSV/ }));

      expect(await screen.findByRole('alert')).toHaveTextContent(/could not be downloaded|try again/i);
    });

    it('clears a failed export when the selection changes', async () => {
      // The alert belongs to the selection that produced it; carrying it to the next course would accuse
      // a download that was never tried.
      axiosMock.onGet(getStaffCoursesUrl()).reply(200, [
        { course_id: courseId, display_name: 'Uber 101' },
        { course_id: otherCourseId, display_name: 'Uber 202' },
      ]);
      axiosMock.onGet(getCourseEnrollmentsUrl(courseId)).reply(200, { count: 1, results: [enrollment(1)] });
      axiosMock.onGet(getCourseEnrollmentsUrl(otherCourseId)).reply(200, { count: 1, results: [enrollment(2)] });
      axiosMock.onGet(getCourseEnrollmentsCsvUrl(courseId)).reply(400);
      render(<ReportingPage />, { path: '/reporting' });
      await selectCourse();

      await userEvent.click(await screen.findByRole('button', { name: /Download CSV/ }));
      expect(await screen.findByRole('alert')).toHaveTextContent(/could not be downloaded|try again/i);

      await pick('Course', 'Uber 202');

      await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    });

    it('exports the curriculum report too', async () => {
      axiosMock.onGet(getCurriculumAssignmentsUrl(curriculumUuid))
        .reply(200, { count: 1, results: [assignment()] });
      axiosMock.onGet(getCurriculumAssignmentsCsvUrl(curriculumUuid)).reply(200, 'a,b');
      render(<ReportingPage />, { path: '/reporting' });
      await selectCurriculum();

      await userEvent.click(await screen.findByRole('button', { name: /Download CSV/ }));

      await waitFor(() => expect(csvRequests()).toHaveLength(1));
      expect(csvRequests()[0].url).toBe(getCurriculumAssignmentsCsvUrl(curriculumUuid));
    });
  });
});
