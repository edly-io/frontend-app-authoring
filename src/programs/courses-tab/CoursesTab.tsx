import React, { useRef, useState } from 'react';
import {
  Badge,
  Button,
  ButtonGroup,
  Stack,
  useToggle,
} from '@openedx/paragon';
import { Add } from '@openedx/paragon/icons';
import { defineMessages, useIntl } from '@edx/frontend-platform/i18n';
import { AuditLogTable } from '@edly-io/frontend-component-fbr';
import type { Course, Program } from '../data/types';
import { useRemoveCourseFromProgram } from '../data/apiHooks';
import { useCourseAttribution } from '../../course-lifecycle/data/apiHooks';
import DeleteModal from '../../generic/delete-modal/DeleteModal';
import AddCourseModal from './AddCourseModal';
import DisabledReasonButton from '../common/DisabledReasonButton';
import rowActionMessages from '../common/messages';
import './CoursesTab.scss';

const messages = defineMessages({
  listTab: { id: 'programs.courses.tab.list', defaultMessage: 'List' },
  auditLogTab: { id: 'programs.courses.tab.audit-log', defaultMessage: 'Audit Log' },
  sectionTitle: { id: 'programs.courses.title', defaultMessage: 'Program Courses' },
  sectionSubtitle: { id: 'programs.courses.subtitle', defaultMessage: 'Add and arrange courses for this program' },
  oneCourseNote: {
    id: 'programs.courses.one-course-note',
    defaultMessage: 'Each course can only belong to one program. To reuse course content, create a rerun in Studio.',
  },
  addCourseBtn: { id: 'programs.courses.add-btn', defaultMessage: 'Add Course' },
  emptyCourses: { id: 'programs.courses.empty', defaultMessage: 'No courses added yet. Click \'+ Add Course\' to begin.' },
  removeBtn: { id: 'programs.courses.remove-btn', defaultMessage: 'Remove' },
  confirmRemoveTitle: { id: 'programs.courses.confirm-remove.title', defaultMessage: 'Remove Course from Program?' },
  confirmRemoveDesc: { id: 'programs.courses.confirm-remove.desc', defaultMessage: 'Removing this course will also unenroll all program learners from it. This cannot be undone.' },
  confirmRemoveBtn: { id: 'programs.courses.confirm-remove.btn', defaultMessage: 'Remove Course' },
  removedStatus: { id: 'programs.courses.removed-status', defaultMessage: '{courseName} removed from the program.' },
});

interface CoursesTabProps {
  program: Program;
  programId: string;
  canManage?: boolean;
  hasStarted?: boolean;
}

const CoursesTab: React.FC<CoursesTabProps> = ({
  program, programId, canManage = true, hasStarted = false,
}) => {
  const intl = useIntl();
  const [isModalOpen, openModal, closeModal] = useToggle(false);
  const [confirmCourseId, setConfirmCourseId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'list' | 'audit-log'>('list');
  const removeCourse = useRemoveCourseFromProgram();
  const [statusMessage, setStatusMessage] = useState('');
  const addCourseButtonRef = useRef<HTMLButtonElement>(null);

  // After the confirm dialog closes, focus goes to a Remove button that still
  // exists (the same course after Cancel, the next one after a removal) or to Add Course.
  const focusRemoveButton = (courseId: string | undefined) => {
    setTimeout(() => {
      const button = courseId
        ? document.querySelector<HTMLElement>(`[data-remove-course="${CSS.escape(courseId)}"]`)
        : null;
      (button ?? addCourseButtonRef.current)?.focus();
    });
  };

  // program.courses is Course[] — full objects from the detail API response
  const courses: Course[] = program.courses ?? [];
  const courseIds = courses.map((c) => c.id);
  const confirmCourse = courses.find((c) => c.id === confirmCourseId);

  const { data: attribution = {} } = useCourseAttribution(courseIds, { enabled: activeView === 'list' });

  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });

  return (
    <div className="mt-4">
      {/* Section header */}
      <div className="program-page-header mb-4">
        <div>
          <h2 className="h3 mb-1">{intl.formatMessage(messages.sectionTitle)}</h2>
          <p className="text-muted small mb-0">{intl.formatMessage(messages.sectionSubtitle)}</p>
          {canManage && (
            <p className="text-muted small mb-0 mt-1">{intl.formatMessage(messages.oneCourseNote)}</p>
          )}
        </div>
        <Stack direction="horizontal" gap={2} className="program-page-header__actions">
          {canManage && activeView === 'list' && (
            <Button
              ref={addCourseButtonRef}
              variant="outline-primary"
              iconBefore={Add}
              size="sm"
              onClick={openModal}
            >
              {intl.formatMessage(messages.addCourseBtn)}
            </Button>
          )}
          <ButtonGroup size="sm" className="program-view-toggle">
            <Button
              variant={activeView === 'list' ? 'primary' : 'outline-primary'}
              size="sm"
              aria-pressed={activeView === 'list'}
              onClick={() => setActiveView('list')}
            >
              {intl.formatMessage(messages.listTab)}
            </Button>
            <Button
              variant={activeView === 'audit-log' ? 'primary' : 'outline-primary'}
              size="sm"
              aria-pressed={activeView === 'audit-log'}
              onClick={() => setActiveView('audit-log')}
            >
              {intl.formatMessage(messages.auditLogTab)}
            </Button>
          </ButtonGroup>
        </Stack>
      </div>

      {activeView === 'audit-log' && (
        <AuditLogTable
          appLabel="fbr_programs"
          models={['programcourse']}
          programKey={programId}
        />
      )}

      {activeView === 'list' && (
        <>
          {/* Course list */}
          {courses.length === 0 ? (
            <p className="text-muted">{intl.formatMessage(messages.emptyCourses)}</p>
          ) : (
            <div>
              {courses.map((course, index) => (
                <div
                  key={course.id}
                  className="d-flex align-items-center py-3"
                  style={{ borderBottom: '1px solid #dee2e6' }}
                >
                  {/* Index badge */}
                  <span
                    className="mr-3 font-weight-bold text-gray-700"
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      background: '#f0f0f0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      fontSize: '0.8em',
                    }}
                  >
                    {index + 1}
                  </span>

                  {/* Course info */}
                  <div className="flex-grow-1">
                    <h3 className="program-heading-plain mb-1 font-weight-bold">{course.displayName}</h3>
                    <Stack direction="horizontal" gap={1} className="flex-wrap">
                      <Badge variant="light">{course.org}</Badge>
                      <Badge variant="light">{course.run}</Badge>
                      {course.targetAudience && <Badge variant="light">{course.targetAudience}</Badge>}
                    </Stack>
                    {(() => {
                      const attr = attribution[course.id];
                      const parts: string[] = [];
                      if (attr?.submittedBy) {
                        parts.push(`Submitted by ${attr.submittedBy}${attr.submittedAt ? ` · ${fmtDate(attr.submittedAt)}` : ''}`);
                      }
                      if (attr?.approvedBy) {
                        parts.push(`Approved by ${attr.approvedBy}${attr.approvedAt ? ` · ${fmtDate(attr.approvedAt)}` : ''}`);
                      }
                      if (attr?.publishedAt) {
                        parts.push(`Published ${fmtDate(attr.publishedAt)}`);
                      }
                      if (parts.length === 0 && attr?.updatedBy) {
                        parts.push(`Last edited by ${attr.updatedBy}`);
                      }
                      if (parts.length === 0) { return null; }
                      return <p className="course-item__attribution">{parts.join('  ·  ')}</p>;
                    })()}
                  </div>

                  {canManage && (
                    hasStarted ? (
                      <DisabledReasonButton
                        id={`remove-disabled-${course.id}`}
                        reason="Courses cannot be removed after a program has started."
                        variant="outline-danger"
                        size="sm"
                        aria-label={intl.formatMessage(rowActionMessages.rowAction, {
                          action: intl.formatMessage(messages.removeBtn), name: course.displayName,
                        })}
                      >
                        {intl.formatMessage(messages.removeBtn)}
                      </DisabledReasonButton>
                    ) : (
                      <Button
                        variant="outline-danger"
                        size="sm"
                        onClick={() => setConfirmCourseId(course.id)}
                        disabled={confirmCourseId !== null}
                        data-remove-course={course.id}
                        aria-label={intl.formatMessage(rowActionMessages.rowAction, {
                          action: intl.formatMessage(messages.removeBtn), name: course.displayName,
                        })}
                      >
                        {intl.formatMessage(messages.removeBtn)}
                      </Button>
                    )
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <div role="status" className="sr-only">{statusMessage}</div>

      {canManage && (
        <>
          <AddCourseModal
            isOpen={isModalOpen}
            onClose={closeModal}
            programId={programId}
            alreadyAddedIds={courseIds}
          />

          <DeleteModal
            isOpen={!!confirmCourseId}
            close={() => {
              focusRemoveButton(confirmCourseId ?? undefined);
              setConfirmCourseId(null);
            }}
            title={intl.formatMessage(messages.confirmRemoveTitle)}
            description={(
              <>
                <strong>{confirmCourse?.displayName}</strong>
                <br />
                {intl.formatMessage(messages.confirmRemoveDesc)}
              </>
            )}
            btnLabel={intl.formatMessage(messages.confirmRemoveBtn)}
            onDeleteSubmit={async () => {
              const index = courses.findIndex((c) => c.id === confirmCourseId);
              const nextCourse = courses[index + 1] ?? courses[index - 1];
              await removeCourse.mutateAsync({ programId, courseId: confirmCourseId! });
              setStatusMessage(intl.formatMessage(messages.removedStatus, { courseName: confirmCourse?.displayName }));
              setConfirmCourseId(null);
              focusRemoveButton(nextCourse?.id);
            }}
          />
        </>
      )}
    </div>
  );
};

export default CoursesTab;
