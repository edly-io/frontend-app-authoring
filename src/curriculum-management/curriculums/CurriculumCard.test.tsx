import { camelCaseObject, mergeConfig } from '@edx/frontend-platform';
import userEvent from '@testing-library/user-event';
import { initializeMocks, render, screen, waitFor, within } from '@src/testUtils';
import { rawCourseCurriculum, rawCurriculums } from '../__mocks__/fixtures';
import { apiUrls } from '../data/api';
import type { Curriculum } from '../types';
import CurriculumCard from './CurriculumCard';

const curriculum = camelCaseObject(rawCurriculums[0]) as Curriculum;

describe('<CurriculumCard />', () => {
  it('shows the type chip', () => {
    initializeMocks();
    const { rerender } = render(<CurriculumCard curriculum={curriculum} defaultExpanded={false} onEdit={jest.fn()} />);
    expect(screen.getByText('Learning path')).toBeInTheDocument();
    rerender(
      <CurriculumCard
        curriculum={camelCaseObject(rawCourseCurriculum) as Curriculum}
        defaultExpanded={false}
        onEdit={jest.fn()}
      />,
    );
    expect(screen.getByText('Course')).toBeInTheDocument();
  });

  it('shows "No knowledge check" and no delay chip or settings when there is none', () => {
    initializeMocks();
    render(
      <CurriculumCard
        curriculum={camelCaseObject(rawCourseCurriculum) as Curriculum}
        defaultExpanded
        onEdit={jest.fn()}
      />,
    );
    expect(screen.getByText('No knowledge check')).toBeInTheDocument();
    expect(screen.queryByText(/Knowledge check after/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Opens \d+ days? after/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Pass mark/)).not.toBeInTheDocument();
    expect(screen.queryByText('No time limit')).not.toBeInTheDocument();
  });

  it('shows no badges for a course, even one with a Retained badge, and no course count', () => {
    initializeMocks();
    const course = camelCaseObject({
      ...rawCourseCurriculum,
      knowledge_check: rawCurriculums[0].knowledge_check,
      badges: { complete: null, retained: rawCurriculums[0].badges.retained },
    }) as Curriculum;
    render(<CurriculumCard curriculum={course} defaultExpanded onEdit={jest.fn()} />);
    expect(screen.queryByText(/badges$/)).not.toBeInTheDocument();
    expect(screen.getByText('None')).toBeInTheDocument();
    expect(screen.queryByTestId('slot-retained')).not.toBeInTheDocument();
    expect(screen.queryByText('1 course')).not.toBeInTheDocument();
  });

  it('shows title, ID and chips; expands to courses, knowledge check and slots', async () => {
    initializeMocks();
    const user = userEvent.setup();
    render(<CurriculumCard curriculum={curriculum} defaultExpanded={false} onEdit={jest.fn()} />);
    expect(screen.getByRole('heading', { name: 'New driver essentials' })).toBeInTheDocument();
    expect(screen.getByText('Path ID: new-driver-essentials')).toBeInTheDocument();
    expect(screen.getByText('2 courses')).toBeInTheDocument();
    expect(screen.getByText('Knowledge check after 30 days')).toBeInTheDocument();
    expect(screen.getByText('1 of 1 badges')).toBeInTheDocument();
    expect(screen.queryByText('Courses')).not.toBeInTheDocument();

    const toggle = screen.getByRole('button', { name: /^new driver essentials/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Getting started')).toBeInTheDocument();
    expect(screen.getByText('Courses')).toBeInTheDocument();
    expect(screen.getByText('Opens 30 days after Complete')).toBeInTheDocument();
    expect(within(screen.getByTestId('slot-complete')).getByText('Road ready')).toBeInTheDocument();
  });

  it.each([
    [1, 'Knowledge check after 1 day', 'Opens 1 day after Complete'],
    [2, 'Knowledge check after 2 days', 'Opens 2 days after Complete'],
    [200, 'Knowledge check after 200 days', 'Opens 200 days after Complete'],
  ])('pluralises a %s-day delay', async (days, chip, opens) => {
    initializeMocks();
    render(
      <CurriculumCard
        curriculum={{ ...curriculum, knowledgeCheckDelayDays: days }}
        defaultExpanded
        onEdit={jest.fn()}
      />,
    );
    expect(screen.getByText(chip)).toBeInTheDocument();
    expect(screen.getByText(opens)).toBeInTheDocument();
  });

  it('shows the knowledge check settings, and "No time limit" when none is set', () => {
    initializeMocks();
    const { rerender } = render(<CurriculumCard curriculum={curriculum} defaultExpanded onEdit={jest.fn()} />);
    expect(screen.getByText('Pass mark: 80%')).toBeInTheDocument();
    expect(screen.getByText('Maximum attempts: 1')).toBeInTheDocument();
    expect(screen.getByText('No time limit')).toBeInTheDocument();

    rerender(
      <CurriculumCard curriculum={{ ...curriculum, knowledgeCheckTimeLimit: 1 }} defaultExpanded onEdit={jest.fn()} />,
    );
    expect(screen.getByText('Time limit: 1 minute')).toBeInTheDocument();
    rerender(
      <CurriculumCard curriculum={{ ...curriculum, knowledgeCheckTimeLimit: 20 }} defaultExpanded onEdit={jest.fn()} />,
    );
    expect(screen.getByText('Time limit: 20 minutes')).toBeInTheDocument();
    expect(screen.queryByText('No time limit')).not.toBeInTheDocument();
  });

  it('leaves out the pass mark and attempts when the LMS does not send them', () => {
    initializeMocks();
    const { knowledgeCheckPassThreshold, knowledgeCheckMaxAttempts, ...legacy } = curriculum;
    render(<CurriculumCard curriculum={legacy as Curriculum} defaultExpanded onEdit={jest.fn()} />);
    expect(screen.queryByText(/^Pass mark/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Maximum attempts/)).not.toBeInTheDocument();
    expect(screen.getByText('No time limit')).toBeInTheDocument();
  });

  it('shows each slot read-only, with the badge image, and "None" for an empty slot', () => {
    initializeMocks();
    const { rerender } = render(<CurriculumCard curriculum={curriculum} defaultExpanded onEdit={jest.fn()} />);
    expect(within(screen.getByTestId('slot-complete')).getByText('Road ready')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Road ready' })).toHaveAttribute(
      'src',
      curriculum.badges.complete?.imageUrl,
    );
    // The Retained badge is a stock trophy in the learner MFE, so its slot is never shown, even when filled.
    expect(screen.queryByTestId('slot-retained')).not.toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.queryByRole('link')).not.toBeInTheDocument(); // slots never link to the Badges page

    rerender(
      <CurriculumCard
        curriculum={{ ...curriculum, badges: { complete: null, retained: null } }}
        defaultExpanded
        onEdit={jest.fn()}
      />,
    );
    expect(screen.getByText('0 of 1 badges')).toBeInTheDocument();
    expect(within(screen.getByTestId('slot-complete')).getByText('None')).toBeInTheDocument();
  });

  it('falls back to the course key and flags a course that no longer exists', () => {
    initializeMocks();
    render(<CurriculumCard curriculum={curriculum} defaultExpanded onEdit={jest.fn()} />);
    const missing = screen.getAllByText('course-v1:Uber+DRV102+2026_Q4');
    expect(missing.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Course not found')).toBeInTheDocument();
  });

  it('calls onEdit', async () => {
    initializeMocks();
    const onEdit = jest.fn();
    render(<CurriculumCard curriculum={curriculum} defaultExpanded={false} onEdit={onEdit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit New driver essentials' }));
    expect(onEdit).toHaveBeenCalled();
  });

  it('deletes after confirming and shows a toast', async () => {
    const { axiosMock, mockShowToast } = initializeMocks();
    axiosMock.onDelete(apiUrls.curriculum('cur-1')).reply(204);
    const user = userEvent.setup();
    render(<CurriculumCard curriculum={curriculum} defaultExpanded={false} onEdit={jest.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Delete New driver essentials' }));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(axiosMock.history.delete[0].url).toEqual(apiUrls.curriculum('cur-1'));
    expect(mockShowToast).toHaveBeenCalledWith('Learning path deleted');
  });

  it('shows an alert when delete fails', async () => {
    const { axiosMock } = initializeMocks();
    axiosMock.onDelete(apiUrls.curriculum('cur-1')).reply(500);
    const user = userEvent.setup();
    render(<CurriculumCard curriculum={curriculum} defaultExpanded={false} onEdit={jest.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Delete New driver essentials' }));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
  });

  it('closes the delete error alert', async () => {
    const { axiosMock } = initializeMocks();
    axiosMock.onDelete(apiUrls.curriculum('cur-1')).reply(500);
    const user = userEvent.setup();
    render(<CurriculumCard curriculum={curriculum} defaultExpanded={false} onEdit={jest.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Delete New driver essentials' }));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await screen.findByText('Something went wrong. Please try again.');
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText('Something went wrong. Please try again.')).not.toBeInTheDocument();
  });

  it('explains a 409 when the curriculum is assigned to learners', async () => {
    const { axiosMock } = initializeMocks();
    axiosMock.onDelete(apiUrls.curriculum('cur-1')).reply(409, {
      detail: 'This learning path is assigned to learners and can\'t be deleted.',
      assignment_count: 3,
    });
    const user = userEvent.setup();
    render(<CurriculumCard curriculum={curriculum} defaultExpanded={false} onEdit={jest.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Delete New driver essentials' }));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('This learning path is assigned to 3 learners, so it can\'t be deleted.'))
      .toBeInTheDocument();
  });
  it('copies the curriculum UUID and confirms with a toast', async () => {
    const { mockShowToast } = initializeMocks();
    // userEvent.setup() installs a stub clipboard, so spy on it.
    const user = userEvent.setup();
    const writeText = jest.spyOn(navigator.clipboard, 'writeText');
    render(<CurriculumCard curriculum={curriculum} onEdit={jest.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Copy learning path ID' }));
    expect(writeText).toHaveBeenCalledWith('cur-1');
    expect(mockShowToast).toHaveBeenCalledWith('Learning path ID copied');
  });

  it.each([
    [true, 'Learning path ID copied'],
    [false, 'Could not copy the learning path ID'],
  ])('falls back to execCommand without the Clipboard API (plain-http Studio): copy=%s', async (ok, toast) => {
    const { mockShowToast } = initializeMocks();
    const user = userEvent.setup();
    const clipboard = jest.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined as unknown as Clipboard);
    const { execCommand } = document;
    // Browsers focus the textarea on select(); jsdom doesn't, so do it here.
    document.execCommand = jest.fn(() => {
      document.querySelector('textarea')?.focus();
      return ok;
    });
    render(<CurriculumCard curriculum={curriculum} onEdit={jest.fn()} />);
    const button = screen.getByRole('button', { name: 'Copy learning path ID' });
    await user.click(button);
    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(toast));
    expect(document.execCommand).toHaveBeenCalledWith('copy');
    // The temporary textarea is gone and keyboard focus is back on the button.
    expect(document.querySelector('textarea')).toBeNull();
    expect(button).toHaveFocus();
    document.execCommand = execCommand;
    clipboard.mockRestore();
  });
});

describe('<CurriculumCard /> with ENABLE_RETAINED_BADGE_SLOT on', () => {
  beforeEach(() => mergeConfig({ ENABLE_RETAINED_BADGE_SLOT: true }));
  afterEach(() => mergeConfig({ ENABLE_RETAINED_BADGE_SLOT: false }));

  it('shows and counts the Retained slot', () => {
    initializeMocks();
    render(<CurriculumCard curriculum={curriculum} defaultExpanded onEdit={jest.fn()} />);
    expect(screen.getByText('2 of 2 badges')).toBeInTheDocument();
    expect(within(screen.getByTestId('slot-retained')).getByText('Retained')).toBeInTheDocument();
  });
});
