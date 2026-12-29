import {
  fireEvent, initializeMocks, render, screen, waitFor,
} from '@src/testUtils';
import AddLearnerModal from './AddLearnerModal';
import { mockLearner, mockPaginatedLearners } from '../data/api.mock';

window.HTMLElement.prototype.scrollIntoView = jest.fn();

const mockEnrollMutate = jest.fn();
const mockUseLearners = jest.fn();

jest.mock('@src/programs/data/apiHooks', () => ({
  useLearners: (...args: any[]) => mockUseLearners(...args),
  useEnrollLearner: () => ({ mutateAsync: mockEnrollMutate, isPending: false }),
}));

const defaultProps = {
  isOpen: true,
  onClose: jest.fn(),
  programId: 'prog-key-1',
  alreadyEnrolledIds: [],
};

describe('<AddLearnerModal />', () => {
  beforeEach(() => {
    initializeMocks();
    mockEnrollMutate.mockResolvedValue(undefined);
    mockUseLearners.mockReturnValue({
      data: mockPaginatedLearners([mockLearner()]),
      isLoading: false,
      isFetching: false,
    });
  });

  it('renders learner list when open', () => {
    render(<AddLearnerModal {...defaultProps} />);
    expect(screen.getByText('Alice Smith')).toBeInTheDocument();
    expect(screen.getByText('alice@example.com')).toBeInTheDocument();
  });

  it('shows "Enrolled" badge for already-enrolled learner', () => {
    const learner = mockLearner({ id: 'student.alice', username: 'student.alice' });
    mockUseLearners.mockReturnValue({
      data: mockPaginatedLearners([learner]),
      isLoading: false,
      isFetching: false,
    });
    render(<AddLearnerModal {...defaultProps} alreadyEnrolledIds={['student.alice']} />);
    expect(screen.getByText('Enrolled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Enroll$/i })).not.toBeInTheDocument();
  });

  it('shows "Enroll" button for non-enrolled learner', () => {
    render(<AddLearnerModal {...defaultProps} />);
    expect(screen.getByRole('button', { name: /^Enroll$/i })).toBeInTheDocument();
  });

  it('calls enrollLearner with programId and username when Enroll is clicked', async () => {
    const learner = mockLearner({ id: 'student.alice', username: 'student.alice' });
    mockUseLearners.mockReturnValue({
      data: mockPaginatedLearners([learner]),
      isLoading: false,
      isFetching: false,
    });
    render(<AddLearnerModal {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: /^Enroll$/i }));
    await waitFor(() => expect(mockEnrollMutate).toHaveBeenCalledWith({
      programId: 'prog-key-1',
      username: 'student.alice',
      reason: '',
    }));
  });

  it('sends the reason with the enrollment', async () => {
    render(<AddLearnerModal {...defaultProps} />);
    fireEvent.change(screen.getByLabelText(/Reason/i), { target: { value: '  Scholarship ' } });
    fireEvent.click(screen.getByRole('button', { name: /^Enroll$/i }));
    await waitFor(() => expect(mockEnrollMutate).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'Scholarship' }),
    ));
  });

  it('shows the server\'s reason when the enrollment is refused', async () => {
    mockEnrollMutate.mockRejectedValue({
      response: { data: { detail: 'Only Rwaq admins can enroll learners into a paid program.' } },
    });
    render(<AddLearnerModal {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: /^Enroll$/i }));
    expect(await screen.findByText(/Only Rwaq admins can enroll/i)).toBeInTheDocument();
  });

  it('shows error alert when enrollment fails', async () => {
    mockEnrollMutate.mockRejectedValue(new Error('Server error'));
    render(<AddLearnerModal {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: /^Enroll$/i }));
    expect(await screen.findByText(/Failed to enroll learner/i)).toBeInTheDocument();
  });

  it('renders pagination when numPages > 1', () => {
    mockUseLearners.mockReturnValue({
      data: mockPaginatedLearners([mockLearner()], { numPages: 3 }),
      isLoading: false,
      isFetching: false,
    });
    render(<AddLearnerModal {...defaultProps} />);
    expect(screen.getByRole('navigation', { name: /Learner list pagination/i })).toBeInTheDocument();
  });

  it('passes enabled=false to useLearners when modal is closed', () => {
    render(<AddLearnerModal {...defaultProps} isOpen={false} />);
    expect(mockUseLearners).toHaveBeenCalledWith(
      expect.any(Object),
      false,
    );
  });

  describe('for a subscription program', () => {
    const subscribed = mockLearner({ subscriptionEndsAt: '2027-01-01T00:00:00Z' });
    const unsubscribed = mockLearner({ id: 'omar', username: 'omar', name: 'Omar Ali' });

    const renderLearners = (learners, props = {}) => {
      mockUseLearners.mockReturnValue({
        data: mockPaginatedLearners(learners), isLoading: false, isFetching: false,
      });
      render(<AddLearnerModal {...defaultProps} isSubscriptionProgram {...props} />);
    };

    it('enrolls a learner with an active subscription, with no reason field', async () => {
      renderLearners([subscribed]);
      expect(screen.queryByLabelText(/Reason/i)).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /^Enroll$/i }));
      await waitFor(() => expect(mockEnrollMutate).toHaveBeenCalledWith(
        expect.objectContaining({ username: 'student.alice' }),
      ));
    });

    it('greys out a learner without one and says where to grant it', async () => {
      mockEnrollMutate.mockClear();
      renderLearners([unsubscribed]);
      const button = screen.getByRole('button', { name: /^Enroll$/i });
      expect(button).toHaveAttribute('aria-disabled', 'true');
      fireEvent.click(button);
      expect(mockEnrollMutate).not.toHaveBeenCalled();
      fireEvent.mouseOver(button);
      expect(await screen.findByRole('tooltip')).toHaveTextContent(
        'This learner has no active subscription. Grant them one from the Rwaq admin panel first.',
      );
      expect(screen.queryByRole('button', { name: /Grant/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /Grant/i })).not.toBeInTheDocument();
    });

    it('says a learner from another page of the program is enrolled', () => {
      renderLearners([{ ...unsubscribed, isProgramEnrolled: true }]);
      expect(screen.getByText('Enrolled')).toBeInTheDocument();
      expect(mockUseLearners).toHaveBeenCalledWith(expect.objectContaining({ program: 'prog-key-1' }), true);
    });

    it('still says an enrolled learner is enrolled after their subscription ended', () => {
      renderLearners([unsubscribed], { alreadyEnrolledIds: ['omar'] });
      expect(screen.getByText('Enrolled')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Enroll$/i })).not.toBeInTheDocument();
    });
  });
});
