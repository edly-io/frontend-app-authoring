import { useEffect, useRef, useState } from 'react';
import type { AxiosError } from 'axios';
import { Link } from 'react-router-dom';
import { useIntl } from '@edx/frontend-platform/i18n';
import {
  ActionRow,
  Alert,
  Badge as Chip,
  Button,
  Icon,
  IconButtonWithTooltip,
  Image,
  useToggle,
} from '@openedx/paragon';
import {
  ArrowDropDown,
  ArrowRight,
  DeleteOutline,
  EditOutline,
  EmojiEvents,
} from '@openedx/paragon/icons';

import DeleteModal from '../../generic/delete-modal/DeleteModal';
import { useToastContext } from '../../generic/toast-context';
import { curriculumUrl } from '../constants';
import { useDeleteBadge } from '../data/apiHooks';
import type { Badge, CourseRef, SlotKey } from '../types';
import { kindMessages, slotMessages } from '../utils';
import messages from '../messages';
import CopyIdButton from '../CopyIdButton';
import { CardDetails, CourseLine, DetailRow, EmptyValue } from '../CardDetails';

interface BadgeCardProps {
  badge: Badge;
  defaultExpanded: boolean;
  /** Opened from a link (`?open=`): scroll the card into view on mount. */
  scrollIntoView?: boolean;
  onEdit: () => void;
}

const BadgeCard = ({
  badge,
  defaultExpanded,
  scrollIntoView = false,
  onEdit,
}: BadgeCardProps) => {
  const intl = useIntl();
  const { showToast } = useToastContext();
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [isDeleteOpen, openDelete, closeDelete] = useToggle(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deleteBadge = useDeleteBadge();
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollIntoView) {
      cardRef.current?.scrollIntoView?.({ block: 'center' });
    }
  }, [scrollIntoView]);
  const isCourseBadge = badge.kind === 'course';
  const isLinked = badge.linkedCurriculums.length > 0;
  const linkLabel = (link: { title: string; slot: SlotKey; }) =>
    intl.formatMessage(messages.linkedChip, {
      curriculum: link.title,
      slot: intl.formatMessage(slotMessages[link.slot].label),
    });
  const courseName = (course: CourseRef) => course.displayName ?? course.courseId;

  let deleteDescription: React.ReactNode;
  if (isCourseBadge && badge.courses.length > 0) {
    deleteDescription = (
      <>
        <p className="mb-1">
          {intl.formatMessage(messages.deleteBadgeCoursesWarning, { count: badge.courses.length })}
        </p>
        <ul className="mb-0">
          {badge.courses.map((course) => <li key={course.courseId}>{courseName(course)}</li>)}
        </ul>
      </>
    );
  } else if (isLinked) {
    deleteDescription = (
      <>
        <p className="mb-1">
          {intl.formatMessage(messages.deleteBadgeLinkedWarning, { count: badge.linkedCurriculums.length })}
        </p>
        <ul className="mb-0">
          {badge.linkedCurriculums.map((link) => <li key={`${link.uuid}-${link.slot}`}>{linkLabel(link)}</li>)}
        </ul>
      </>
    );
  }

  const handleDelete = async () => {
    setDeleteError(null);
    try {
      await deleteBadge.mutateAsync(badge.uuid);
      closeDelete();
      showToast(intl.formatMessage(messages.badgeDeleted));
    } catch (error) {
      closeDelete();
      const response = (error as AxiosError<{ award_count?: number; }>).response;
      let message = intl.formatMessage(messages.genericError);
      if (response?.status === 409) {
        // The 409 carries award_count only when learners earned the badge; otherwise it is a linked course badge.
        const awardCount = response.data?.award_count;
        message = awardCount === undefined
          ? intl.formatMessage(messages.deleteBadgeCourseLinkedError)
          : intl.formatMessage(messages.deleteBadgeAwardedError, { count: awardCount });
      }
      setDeleteError(message);
    }
  };

  return (
    <div ref={cardRef} className="configuration-card" data-testid="badge-card">
      {deleteError && (
        <Alert
          variant="danger"
          className="curriculum-management-delete-alert"
          dismissible
          onClose={() => setDeleteError(null)}
        >
          {deleteError}
        </Alert>
      )}
      <div className="configuration-card-header">
        <Button
          variant="tertiary"
          className="configuration-card-header__button curriculum-management-min-width-0"
          iconBefore={isExpanded ? ArrowDropDown : ArrowRight}
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((value) => !value)}
        >
          {badge.imageUrl
            ? (
              <Image
                src={badge.imageUrl}
                alt={badge.title}
                className="curriculum-management-badge-image curriculum-management-badge-thumb mr-3"
              />
            )
            : (
              <div
                className="curriculum-management-badge-placeholder curriculum-management-badge-thumb mr-3"
                aria-hidden
              >
                <Icon src={EmojiEvents} />
              </div>
            )}
          <div className="configuration-card-header__title curriculum-management-min-width-0">
            <h3 className="text-break">{badge.title}</h3>
            {/* The chips share the ID line so the title row keeps its full width; they wrap under it when narrow. */}
            <div className="d-flex flex-wrap align-items-center curriculum-management-meta">
              <span className="x-small text-gray-700 text-break">
                {intl.formatMessage(messages.itemId, { id: badge.uuid })}
              </span>
              <Chip variant="primary">
                <span className="small">{intl.formatMessage(kindMessages[badge.kind].label)}</span>
              </Chip>
              <Chip variant="primary">
                <span className="small">
                  {isCourseBadge
                    ? intl.formatMessage(messages.courseCount, { count: badge.courses.length })
                    : intl.formatMessage(messages.linkedCountChip, { count: badge.linkedCurriculums.length })}
                </span>
              </Chip>
            </div>
          </div>
        </Button>
        <ActionRow className="ml-auto d-flex">
          {/* Outside the toggle: a button can't nest inside another button. */}
          <CopyIdButton value={badge.uuid} entity="badge" />
          <IconButtonWithTooltip
            tooltipContent={intl.formatMessage(messages.edit)}
            alt={intl.formatMessage(messages.editAria, { title: badge.title })}
            src={EditOutline}
            iconAs={Icon}
            onClick={onEdit}
          />
          <IconButtonWithTooltip
            tooltipContent={intl.formatMessage(messages.delete)}
            alt={intl.formatMessage(messages.deleteAria, { title: badge.title })}
            src={DeleteOutline}
            iconAs={Icon}
            onClick={openDelete}
          />
        </ActionRow>
      </div>
      {isExpanded && (
        <CardDetails description={badge.description} title={badge.title}>
          {isCourseBadge ?
            (
              <DetailRow label={intl.formatMessage(messages.badgeCoursesHeading)}>
                {badge.courses.length > 0 ?
                  (
                    <ul className="list-unstyled mb-0">
                      {badge.courses.map((course) => (
                        <li key={course.courseId} className="mb-2">
                          <CourseLine course={course} />
                        </li>
                      ))}
                    </ul>
                  ) :
                  <EmptyValue>{intl.formatMessage(messages.badgeCoursesEmpty)}</EmptyValue>}
              </DetailRow>
            ) :
            (
              <DetailRow label={intl.formatMessage(messages.linkedTo)}>
                {isLinked ?
                  (
                    <div className="d-flex flex-wrap curriculum-management-meta">
                      {badge.linkedCurriculums.map((link) => (
                        <Chip
                          key={`${link.uuid}-${link.slot}`}
                          as={Link}
                          to={curriculumUrl(link.uuid)}
                          variant="light"
                          // The chip label ends in an ellipsis; the full text stays in the tooltip.
                          className="mw-100 text-truncate"
                          title={linkLabel(link)}
                        >
                          {linkLabel(link)}
                        </Chip>
                      ))}
                    </div>
                  ) :
                  <EmptyValue>{intl.formatMessage(messages.notLinked)}</EmptyValue>}
              </DetailRow>
            )}
          <DetailRow label={intl.formatMessage(messages.earnedByHeading)}>
            {badge.awardCount > 0 ?
              intl.formatMessage(messages.earnedByCount, { count: badge.awardCount }) :
              <EmptyValue>{intl.formatMessage(messages.earnedByNone)}</EmptyValue>}
          </DetailRow>
        </CardDetails>
      )}
      <DeleteModal
        category={intl.formatMessage(messages.deleteBadgeCategory)}
        isOpen={isDeleteOpen}
        close={closeDelete}
        onDeleteSubmit={handleDelete}
        description={deleteDescription}
      />
    </div>
  );
};

export default BadgeCard;
