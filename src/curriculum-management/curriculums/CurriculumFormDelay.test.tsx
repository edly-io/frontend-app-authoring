import { camelCaseObject } from '@edx/frontend-platform';
import userEvent from '@testing-library/user-event';
import {
  act,
  initializeMocks,
  render,
  screen,
  waitFor,
} from '@src/testUtils';
import {
  page,
  rawBadges,
  rawCourseBadge,
  rawCourses,
  rawCurriculums,
} from '../__mocks__/fixtures';
import { apiUrls } from '../data/api';
import { curriculumQueryKeys } from '../data/apiHooks';
import type { DelayBounds, Curriculum } from '../types';
import CurriculumForm from './CurriculumForm';

jest.mock('@src/generic/prompt-if-dirty/PromptIfDirty', () => ({ __esModule: true, default: () => null }));

const curriculum = camelCaseObject(rawCurriculums[0]) as Curriculum;
const LABEL = 'Opens after the learner earns Complete (days)';

/** Renders the form with the status already loaded (the page waits for it), or unloaded to get the fallback. */
const setup = (props: Partial<React.ComponentProps<typeof CurriculumForm>> = {}, bounds?: DelayBounds) => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask'] });
  const mocks = initializeMocks();
  mocks.axiosMock.onGet(apiUrls.curriculumsPage(1)).reply(200, page([]));
  mocks.axiosMock.onGet(apiUrls.courses('DRV')).reply(200, page(rawCourses));
  mocks.axiosMock.onGet(apiUrls.badgesPage(1)).reply(200, page([...rawBadges, rawCourseBadge]));
  mocks.axiosMock.onGet(apiUrls.status()).reply(500);
  if (bounds) {
    mocks.queryClient.setQueryData(curriculumQueryKeys.status(), { enabled: true, knowledgeCheckDelayDays: bounds });
  }
  const onClose = jest.fn();
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  render(<CurriculumForm onClose={onClose} onCancel={jest.fn()} onDirtyChange={jest.fn()} {...props} />);
  return { ...mocks, onClose, user };
};

type User = ReturnType<typeof userEvent.setup>;

const typeDays = async (user: User, value: string) => {
  const input = screen.getByLabelText(LABEL);
  await user.clear(input);
  if (value) {
    await user.type(input, value);
  }
};

const chooseKnowledgeCheck = async (user: User) => {
  await user.type(screen.getByLabelText('Knowledge check course'), 'DRV');
  act(() => {
    jest.advanceTimersByTime(400);
  });
  await user.click(await screen.findByRole('button', { name: 'Add Essentials check' }));
};

const BOUNDS = { min: 5, max: 60 };
const RANGE_ERROR = 'Enter a number of days between 5 and 60.';

afterEach(() => jest.useRealTimers());

describe('<CurriculumForm /> knowledge-check delay', () => {
  it('shows the range from status/ as the input limits and the help text', () => {
    setup({ curriculum }, BOUNDS);
    const input = screen.getByLabelText(LABEL);
    expect(input).toHaveAttribute('min', '5');
    expect(input).toHaveAttribute('max', '60');
    expect(screen.getByText('5–60 days after Complete.')).toBeInTheDocument();
  });

  it('falls back to 1–365 when status/ has not provided a range', () => {
    setup({ curriculum });
    expect(screen.getByLabelText(LABEL)).toHaveAttribute('max', '365');
    expect(screen.getByText('1–365 days after Complete.')).toBeInTheDocument();
  });

  it.each(['4', '61', '0', '-3'])('refuses %s days outside 5–60 without saving', async (value) => {
    const { axiosMock, user } = setup({ curriculum }, BOUNDS);
    await typeDays(user, value);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(RANGE_ERROR)).toBeInTheDocument();
    expect(axiosMock.history.put).toHaveLength(0);
  });

  it('refuses a blank delay', async () => {
    const { axiosMock, user } = setup({ curriculum }, BOUNDS);
    await typeDays(user, '');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(RANGE_ERROR)).toBeInTheDocument();
    expect(axiosMock.history.put).toHaveLength(0);
  });

  it('refuses a fractional delay', async () => {
    const { axiosMock, user } = setup({ curriculum }, BOUNDS);
    await typeDays(user, '7.5');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a whole number.')).toBeInTheDocument();
    expect(axiosMock.history.put).toHaveLength(0);
  });

  it.each(['5', '45', '60'])('posts %s days, which is inside 5–60', async (value) => {
    const { axiosMock, onClose, user } = setup({ curriculum }, BOUNDS);
    axiosMock.onPut(apiUrls.curriculum('cur-1')).reply(200, rawCurriculums[0]);
    await typeDays(user, value);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect((axiosMock.history.put[0].data as FormData).get('knowledge_check_delay_days')).toEqual(value);
  });

  it.each([7, 200])('edits a stored %s-day delay without changing it', async (stored) => {
    const { axiosMock, onClose, user } = setup({ curriculum: { ...curriculum, knowledgeCheckDelayDays: stored } });
    axiosMock.onPut(apiUrls.curriculum('cur-1')).reply(200, rawCurriculums[0]);
    expect(screen.getByLabelText(LABEL)).toHaveValue(stored);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect((axiosMock.history.put[0].data as FormData).get('knowledge_check_delay_days')).toEqual(String(stored));
  });

  it('shows the range error for a stored delay that is now out of range, and does not save', async () => {
    const { axiosMock, user } = setup({ curriculum: { ...curriculum, knowledgeCheckDelayDays: 200 } }, BOUNDS);
    expect(screen.getByLabelText(LABEL)).toHaveValue(200);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(RANGE_ERROR)).toBeInTheDocument();
    expect(axiosMock.history.put).toHaveLength(0);
  });

  it('starts a new knowledge check at the default clamped into the range', async () => {
    const { user } = setup({}, { min: 1, max: 14 });
    await user.click(screen.getByRole('radio', { name: 'Learning path' }));
    expect(screen.queryByLabelText(LABEL)).not.toBeInTheDocument();
    await chooseKnowledgeCheck(user);
    expect(screen.getByLabelText(LABEL)).toHaveValue(14);
  });

  it('starts a new knowledge check at 30 when 30 is inside the range', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('radio', { name: 'Learning path' }));
    await chooseKnowledgeCheck(user);
    expect(screen.getByLabelText(LABEL)).toHaveValue(30);
  });

  it('sends the clamped default when there is no knowledge check', async () => {
    const { axiosMock, onClose, user } = setup({}, { min: 1, max: 14 });
    axiosMock.onPost(apiUrls.curriculums()).reply(201, rawCurriculums[0]);
    await user.click(screen.getByRole('radio', { name: 'Learning path' }));
    await user.type(screen.getByLabelText('Title *'), 'Night driving');
    await user.type(screen.getByLabelText('Add a course'), 'DRV');
    act(() => {
      jest.advanceTimersByTime(400);
    });
    await user.click(await screen.findByRole('button', { name: 'Add Getting started' }));
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const body = axiosMock.history.post[0].data as FormData;
    expect(body.get('knowledge_check_course_id')).toEqual('');
    expect(body.get('knowledge_check_delay_days')).toEqual('14');
  });
});
