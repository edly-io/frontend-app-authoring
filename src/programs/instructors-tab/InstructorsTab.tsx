import React, { useState, useCallback, useRef } from 'react';
import {
  Alert,
  Button,
  ButtonGroup,
  Form,
  Spinner,
  Stack,
  useToggle,
} from '@openedx/paragon';
import { Add } from '@openedx/paragon/icons';
import { defineMessages, useIntl } from '@edx/frontend-platform/i18n';
import { AuditLogTable, toRoleBadges, UserIdentity } from '@edly-io/frontend-component-fbr';
import type { Program } from '../data/types';
import { useCourseTeam, useRemoveInstructorFromCourse } from '../data/apiHooks';
import DeleteModal from '../../generic/delete-modal/DeleteModal';
import AddInstructorModal from './AddInstructorModal';
import DisabledReasonButton from '../common/DisabledReasonButton';
import rowActionMessages from '../common/messages';
import { getInitials } from '../feedback-tab/dashboard/feedbackDashboardUtils';

const messages = defineMessages({
  sectionTitle: { id: 'programs.instructors.title', defaultMessage: 'Course Instructors' },
  sectionSubtitle: { id: 'programs.instructors.subtitle', defaultMessage: 'Assign instructors to courses within this program' },
  addInstructorBtn: { id: 'programs.instructors.add-btn', defaultMessage: 'Add Instructor' },
  courseSelectLabel: { id: 'programs.instructors.course-select.label', defaultMessage: 'Select a Course' },
  courseSelectPlaceholder: { id: 'programs.instructors.course-select.placeholder', defaultMessage: '-- Select a course to manage instructors --' },
  noCoursesMsg: { id: 'programs.instructors.no-courses', defaultMessage: 'No courses added to this program yet. Add courses in the Courses tab first.' },
  selectCoursePrompt: { id: 'programs.instructors.select-course-prompt', defaultMessage: 'Select a course above to view and assign instructors.' },
  loading: { id: 'programs.instructors.loading', defaultMessage: 'Loading team...' },
  emptyTeam: { id: 'programs.instructors.empty-team', defaultMessage: 'No instructors assigned yet. Click \'+ Add Instructor\' to begin.' },
  removeBtn: { id: 'programs.instructors.remove-btn', defaultMessage: 'Remove' },
  confirmRemoveTitle: { id: 'programs.instructors.confirm-remove.title', defaultMessage: 'Remove Instructor?' },
  confirmRemoveDesc: { id: 'programs.instructors.confirm-remove.desc', defaultMessage: 'This instructor will be removed from the course team. They will lose access to the course.' },
  confirmRemoveBtn: { id: 'programs.instructors.confirm-remove.btn', defaultMessage: 'Remove Instructor' },
  removedStatus: { id: 'programs.instructors.removed-status', defaultMessage: '{name} removed from the course team.' },
  removeBlockedProgramStarted: { id: 'programs.instructors.remove-blocked.program-started', defaultMessage: 'Cannot remove instructors after the program has started. Use Session Corrections to reassign individual sessions.' },
  removeBlockedHasSessions: { id: 'programs.instructors.remove-blocked.has-sessions', defaultMessage: 'This instructor has scheduled sessions for this course. Remove them from those sessions before removing from the course team.' },
});

interface InstructorsTabProps {
  program: Program;
  programId?: string;
  canManage?: boolean;
}

const InstructorsTab: React.FC<InstructorsTabProps> = ({ program, programId, canManage = true }) => {
  const intl = useIntl();
  const courses = program.courses ?? [];
  const effectiveProgramId = programId || program.id;

  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [confirmInstructor, setConfirmInstructor] = useState<{ email: string; username: string } | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [isModalOpen, openModal, closeModal] = useToggle(false);
  const [activeView, setActiveView] = useState<'list' | 'audit-log'>('list');
  const [statusMessage, setStatusMessage] = useState('');
  const addInstructorButtonRef = useRef<HTMLButtonElement>(null);

  // After the confirm dialog closes, focus goes to a Remove button that still exists
  // (the same instructor after Cancel, the next one after a removal) or to Add Instructor.
  const focusRemoveButton = (username: string | undefined) => {
    setTimeout(() => {
      const button = username
        ? document.querySelector<HTMLElement>(`[data-remove-instructor="${CSS.escape(username)}"]`)
        : null;
      (button ?? addInstructorButtonRef.current)?.focus();
    });
  };

  const { data: team, isLoading: isTeamLoading } = useCourseTeam(selectedCourseId, !!selectedCourseId);
  const removeInstructor = useRemoveInstructorFromCourse();

  const members = team?.members ?? [];
  const programStarted = team?.programStarted ?? false;
  const teamUsernames = members.map((i) => i.username);
  const selectedCourse = courses.find((c) => c.id === selectedCourseId);

  const handleCourseChange = useCallback((courseId: string) => {
    setSelectedCourseId(courseId);
  }, []);

  return (
    <div className="mt-4">
      <div className="program-page-header mb-4">
        <div>
          <h2 className="h3 mb-1">{intl.formatMessage(messages.sectionTitle)}</h2>
          <p className="text-muted small mb-0">{intl.formatMessage(messages.sectionSubtitle)}</p>
        </div>
        <Stack direction="horizontal" gap={2} className="program-page-header__actions">
          {canManage && (
            <Button
              ref={addInstructorButtonRef}
              variant="outline-primary"
              iconBefore={Add}
              size="sm"
              onClick={openModal}
              disabled={!selectedCourseId || activeView === 'audit-log'}
            >
              {intl.formatMessage(messages.addInstructorBtn)}
            </Button>
          )}
          {selectedCourseId && (
            <ButtonGroup size="sm" className="program-view-toggle">
              <Button
                variant={activeView === 'list' ? 'primary' : 'outline-primary'}
                onClick={() => setActiveView('list')}
                aria-pressed={activeView === 'list'}
              >
                List
              </Button>
              <Button
                variant={activeView === 'audit-log' ? 'primary' : 'outline-primary'}
                onClick={() => setActiveView('audit-log')}
                aria-pressed={activeView === 'audit-log'}
              >
                Audit Log
              </Button>
            </ButtonGroup>
          )}
        </Stack>
      </div>

      {courses.length === 0 ? (
        <Alert variant="info">{intl.formatMessage(messages.noCoursesMsg)}</Alert>
      ) : (
        <Form.Group className="mb-4 instructor-course-select">
          <Form.Label>{intl.formatMessage(messages.courseSelectLabel)}</Form.Label>
          <Form.Control
            as="select"
            value={selectedCourseId}
            onChange={(e) => handleCourseChange((e as any).target.value)}
          >
            <option value="">{intl.formatMessage(messages.courseSelectPlaceholder)}</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.displayName}</option>
            ))}
          </Form.Control>
        </Form.Group>
      )}

      {!selectedCourseId && courses.length > 0 && (
        <p className="text-muted">{intl.formatMessage(messages.selectCoursePrompt)}</p>
      )}

      {selectedCourseId && activeView === 'audit-log' && (
        <AuditLogTable
          appLabel="fbr_programs"
          models={['instructorassignment']}
          objectId={selectedCourseId}
        />
      )}

      {selectedCourseId && activeView === 'list' && (
        <>
          {isTeamLoading && (
            <div className="d-flex justify-content-center py-4">
              <Spinner animation="border" screenReaderText={intl.formatMessage(messages.loading)} />
            </div>
          )}

          {!isTeamLoading && members.length === 0 && (
            <p className="text-muted">{intl.formatMessage(messages.emptyTeam)}</p>
          )}

          {!isTeamLoading && members.length > 0 && (
            <div>
              {members.map((instructor, index) => {
                let blockedReason: string | null = null;
                if (programStarted) {
                  blockedReason = intl.formatMessage(messages.removeBlockedProgramStarted);
                } else if (instructor.hasScheduledSessions) {
                  blockedReason = intl.formatMessage(messages.removeBlockedHasSessions);
                }
                const removeLabel = intl.formatMessage(rowActionMessages.rowAction, {
                  action: intl.formatMessage(messages.removeBtn), name: instructor.name,
                });
                return (
                  <div
                    key={instructor.id}
                    className="program-member-row d-flex align-items-center py-3"
                  >
                    <span
                      className="program-member-row__number mr-3 font-weight-bold text-muted"
                    >
                      {index + 1}
                    </span>
                    <div className="program-member-row__main flex-grow-1 d-flex flex-wrap align-items-center">
                      <div className="program-member-row__identity">
                        <UserIdentity
                          name={instructor.name}
                          badges={toRoleBadges(instructor.role)}
                          size="compact"
                          avatarValue={instructor.avatar || getInitials(instructor.name)}
                        />
                      </div>
                      <span className="program-member-row__email text-muted">{instructor.email}</span>
                    </div>
                    {canManage && (
                      blockedReason ? (
                        <DisabledReasonButton
                          id={`remove-blocked-${instructor.username}`}
                          reason={blockedReason}
                          placement="left"
                          variant="outline-danger"
                          size="sm"
                          aria-label={removeLabel}
                        >
                          {intl.formatMessage(messages.removeBtn)}
                        </DisabledReasonButton>
                      ) : (
                        <Button
                          variant="outline-danger"
                          size="sm"
                          onClick={() => {
                            setRemoveError(null);
                            setConfirmInstructor({ email: instructor.email, username: instructor.username });
                          }}
                          disabled={confirmInstructor !== null}
                          aria-label={removeLabel}
                          data-remove-instructor={instructor.username}
                        >
                          {intl.formatMessage(messages.removeBtn)}
                        </Button>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <div role="status" className="sr-only">{statusMessage}</div>

      {canManage && (
        <>
          <AddInstructorModal
            isOpen={isModalOpen}
            onClose={closeModal}
            courseId={selectedCourseId}
            courseName={selectedCourse?.displayName ?? ''}
            alreadyAddedUsernames={teamUsernames}
            programId={effectiveProgramId}
          />

          <DeleteModal
            isOpen={!!confirmInstructor}
            close={() => {
              focusRemoveButton(confirmInstructor?.username);
              setConfirmInstructor(null);
              setRemoveError(null);
            }}
            title={intl.formatMessage(messages.confirmRemoveTitle)}
            description={(
              <>
                <strong>{confirmInstructor?.email}</strong>
                <br />
                {intl.formatMessage(messages.confirmRemoveDesc)}
                {removeError && (
                  <Alert variant="danger" className="mt-3 mb-0">
                    {removeError}
                  </Alert>
                )}
              </>
            )}
            btnLabel={intl.formatMessage(messages.confirmRemoveBtn)}
            onDeleteSubmit={async () => {
              setRemoveError(null);
              try {
                const index = members.findIndex((m) => m.username === confirmInstructor!.username);
                const next = members[index + 1] ?? members[index - 1];
                const removed = members[index];
                await removeInstructor.mutateAsync({
                  courseId: selectedCourseId,
                  username: confirmInstructor!.username,
                });
                setStatusMessage(intl.formatMessage(messages.removedStatus, {
                  name: removed?.name || confirmInstructor!.email,
                }));
                setConfirmInstructor(null);
                focusRemoveButton(next?.username);
              } catch (err: any) {
                setRemoveError(err?.response?.data?.detail ?? 'Failed to remove instructor.');
              }
            }}
          />
        </>
      )}
    </div>
  );
};

export default InstructorsTab;
