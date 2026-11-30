import React, { useContext } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import classNames from 'classnames';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import CreatableSelectBase from 'react-select/creatable';
import { components as selectComponents, InputProps } from 'react-select';
import DatePicker from 'react-datepicker';
import {
  Alert,
  Badge,
  Button,
  Card,
  Container,
  Form,
  Layout,
  Row,
  Col,
  Stack,
  StatefulButton,
  Tab,
  Tabs,
} from '@openedx/paragon';
import { Helmet } from 'react-helmet';
import { getConfig } from '@edx/frontend-platform';
import { useIntl, defineMessages } from '@edx/frontend-platform/i18n';
import { StudioFooterSlot } from '@edx/frontend-component-footer';
import Header from '../header';
import { LoadingSpinner } from '../generic/Loading';
import PermissionDeniedAlert from '../generic/PermissionDeniedAlert';
import { ToastContext } from '../generic/toast-context';
import {
  useFbrCities, useProgramAccess, useProgramDetail, useUpdateProgram,
} from './data/apiHooks';
import CoursesTab from './courses-tab/CoursesTab';
import InstructorsTab from './instructors-tab/InstructorsTab';
import EnrollmentTab from './enrollment-tab/EnrollmentTab';
import FeedbackTab from './feedback-tab/FeedbackTab';
import ResultsTab from './results-tab/ResultsTab';
import CertificatesTab from './certificates-tab/CertificatesTab';
import AttendanceTab from './attendance-tab/AttendanceTab';
import CalendarTab from './calendar-tab/CalendarTab';
import LocationsTab from './locations-tab/LocationsTab';
import HolidaysTab from './holidays-tab/HolidaysTab';
import RequestsTab from './requests-tab/RequestsTab';
import useAccessibleOverflowTabs from './useAccessibleOverflowTabs';
import {
  DEFAULT_PROGRAM_TAB, getActiveProgramTab, isProgramTabVisible, type ProgramTabKey,
} from './programTabs';
import './index.scss';

const messages = defineMessages({
  backToPrograms: { id: 'programs.detail.back', defaultMessage: '← Back to Programs' },
  configureSubtitle: { id: 'programs.detail.subtitle', defaultMessage: 'Configure your program details' },
  viewSubtitle: { id: 'programs.detail.subtitle.read-only', defaultMessage: 'View program details' },
  saveProgram: { id: 'programs.detail.save', defaultMessage: 'Save Program' },
  saving: { id: 'programs.detail.saving', defaultMessage: 'Saving...' },
  savedSuccess: { id: 'programs.detail.saved', defaultMessage: 'Program saved successfully.' },
  savedError: { id: 'programs.detail.error', defaultMessage: 'Failed to save program. Please try again.' },
  notFound: { id: 'programs.detail.not-found', defaultMessage: 'Program not found.' },
  tabDetails: { id: 'programs.detail.tab.details', defaultMessage: 'Program Details' },
  required: { id: 'programs.detail.field.required', defaultMessage: '(required)' },
  tabCourses: { id: 'programs.detail.tab.courses', defaultMessage: 'Courses' },
  tabInstructors: { id: 'programs.detail.tab.instructors', defaultMessage: 'Instructors' },
  tabEnrollment: { id: 'programs.detail.tab.enrollment', defaultMessage: 'Trainee Enrollment' },
  tabFeedback: { id: 'programs.detail.tab.feedback', defaultMessage: 'Feedback' },
  tabTraineeResults: { id: 'programs.detail.tab.bulk-trainee-results', defaultMessage: 'Trainees Results' },
  tabCertificates: { id: 'programs.detail.tab.certificates', defaultMessage: 'Certificates' },
  tabCalendar: { id: 'programs.detail.tab.calendar', defaultMessage: 'Calendar' },
  tabRequests: { id: 'programs.detail.tab.requests', defaultMessage: 'Requests' },
  tabAttendance: { id: 'programs.detail.tab.attendance', defaultMessage: 'Attendance' },
  tabLocations: { id: 'programs.detail.tab.locations', defaultMessage: 'Locations' },
  tabHolidays: { id: 'programs.detail.tab.holidays', defaultMessage: 'Holidays' },
  sectionBasicInfo: { id: 'programs.detail.section.basic', defaultMessage: 'Basic Information' },
  sectionBasicSubtitle: { id: 'programs.detail.section.basic.sub', defaultMessage: 'Set the core details of your program' },
  sectionImage: { id: 'programs.detail.section.image', defaultMessage: 'Program Card Image' },
  sectionImageSubtitle: { id: 'programs.detail.section.image.sub', defaultMessage: 'Upload an image to represent your program in listings' },
  sectionSummary: { id: 'programs.detail.section.summary', defaultMessage: 'Program Summary' },
  unsavedBannerMessage: { id: 'programs.detail.unsaved.message', defaultMessage: 'You have unsaved changes.' },
  unsavedBannerDiscard: { id: 'programs.detail.unsaved.discard', defaultMessage: 'Discard changes' },
  unsavedBannerSave: { id: 'programs.detail.unsaved.save', defaultMessage: 'Save now' },
  fieldTitle: { id: 'programs.detail.field.title', defaultMessage: 'Program Title' },
  fieldTitleRequired: { id: 'programs.detail.field.title.required', defaultMessage: 'Program name is required.' },
  fieldShortDesc: { id: 'programs.detail.field.short-desc', defaultMessage: 'Short Description' },
  fieldShortDescHint: { id: 'programs.detail.field.short-desc.hint', defaultMessage: 'Appears in program listings and cards. Keep it concise.' },
  fieldDetailedDesc: { id: 'programs.detail.field.long-desc', defaultMessage: 'Detailed Description' },
  fieldDetailedDescHint: { id: 'programs.detail.field.long-desc.hint', defaultMessage: 'Appears on the program detail page. Provide comprehensive information.' },
  fieldCity: { id: 'programs.detail.field.city', defaultMessage: 'City' },
  fieldCityRequired: { id: 'programs.detail.field.city.required', defaultMessage: 'City is required.' },
  fieldCityLoading: { id: 'programs.detail.field.city.loading', defaultMessage: 'Loading cities...' },
  fieldCityError: { id: 'programs.detail.field.city.error', defaultMessage: 'Unable to load cities.' },
  fieldCityReadOnly: { id: 'programs.detail.field.city.read-only', defaultMessage: 'Only Super Admins can change a program’s city.' },
  fieldAudience: { id: 'programs.detail.field.audience', defaultMessage: 'Target Audience' },
  fieldAudienceRequired: { id: 'programs.detail.field.audience.required', defaultMessage: 'Target audience is required.' },
  fieldAudienceHint: { id: 'programs.detail.field.audience.hint', defaultMessage: 'Choose an existing type or type a new one to create it.' },
  fieldAudiencePlaceholder: { id: 'programs.detail.field.audience.placeholder', defaultMessage: 'Select or add audience type...' },
  fieldAudienceAdd: { id: 'programs.detail.field.audience.add', defaultMessage: 'Add "{value}"' },
  fieldStartDate: { id: 'programs.detail.field.start-date', defaultMessage: 'Start Date' },
  fieldEndDate: { id: 'programs.detail.field.end-date', defaultMessage: 'End Date' },
  fieldEndDateBeforeStart: { id: 'programs.detail.field.end-date.before-start', defaultMessage: 'End date must be on or after the start date.' },
  fieldStatus: { id: 'programs.detail.field.status', defaultMessage: 'Program Status' },
  fieldFeatured: { id: 'programs.detail.field.featured', defaultMessage: 'Feature this program' },
  fieldFeaturedHint: { id: 'programs.detail.field.featured.hint', defaultMessage: 'Featured programs are highlighted in the program catalog.' },
  summaryOrg: { id: 'programs.detail.summary.org', defaultMessage: 'Organization' },
  summaryType: { id: 'programs.detail.summary.type', defaultMessage: 'Program Type' },
  summaryRun: { id: 'programs.detail.summary.run', defaultMessage: 'Program Run' },
  summaryId: { id: 'programs.detail.summary.id', defaultMessage: 'Program ID' },
  summaryNote: { id: 'programs.detail.summary.note', defaultMessage: 'These fields form the program\'s unique identifier and cannot be changed after creation.' },
  imageUploadPrompt: { id: 'programs.detail.image.prompt', defaultMessage: 'Click to upload program image' },
  imageUploadHint: { id: 'programs.detail.image.hint', defaultMessage: 'Recommended: 1280×720px · JPG or PNG' },
  imageChange: { id: 'programs.detail.image.change', defaultMessage: 'Change Image' },
});

const TAB_TITLE_MESSAGES: Record<ProgramTabKey, typeof messages.tabDetails> = {
  details: messages.tabDetails,
  courses: messages.tabCourses,
  instructors: messages.tabInstructors,
  enrollment: messages.tabEnrollment,
  feedback: messages.tabFeedback,
  'trainee-results': messages.tabTraineeResults,
  certificates: messages.tabCertificates,
  calendar: messages.tabCalendar,
  requests: messages.tabRequests,
  attendance: messages.tabAttendance,
  locations: messages.tabLocations,
  holidays: messages.tabHolidays,
};

// ContentTagsCollapsible.d.ts globally augments react-select/base Props with taxonomy-specific
// fields, which makes TypeScript require those props on every react-select usage in this project.
// This cast is the recommended workaround noted in that file.
const CreatableSelect = CreatableSelectBase as React.ComponentType<any>;

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
  { value: 'freezed', label: 'Freezed' },
];

const STATUS_BADGE_VARIANT: Record<string, string> = {
  draft: 'secondary',
  active: 'success',
  archived: 'dark',
  freezed: 'light',
};

interface DateInputProps {
  value?: string;
  onClick?: () => void;
  placeholder?: string;
  invalid?: boolean;
}

// Wraps react-datepicker's custom input in a Paragon Form.Control so it inherits the design system styling.
// onChange is a no-op because react-datepicker manages the value; readOnly is intentionally omitted so
// Paragon does not apply its greyed-out disabled styling.
const DateInput = React.forwardRef<HTMLInputElement, DateInputProps>(
  ({
    value, onClick, placeholder, invalid,
  }, ref) => (
    <Form.Control
      value={value ?? ''}
      aria-invalid={invalid || undefined}
      onClick={onClick}
      onChange={() => {}}
      ref={ref as React.Ref<HTMLInputElement>}
      placeholder={placeholder}
      style={{ cursor: 'pointer' }}
    />
  ),
);

const SAVE_ERROR_FIELD_IDS: Record<string, string> = {
  displayName: 'program-title',
  targetAudience: 'program-target-audience',
  city: 'program-city',
  endDate: 'program-end-date',
};

const RequiredMark: React.FC = () => {
  const intl = useIntl();
  return (
    <>
      <span className="text-danger ml-1" aria-hidden="true">*</span>
      <span className="sr-only">{` ${intl.formatMessage(messages.required)}`}</span>
    </>
  );
};

// Label/value pair used in the read-only Program Summary card
const SummaryField: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label, value, mono = false,
}) => (
  <div className="mb-3">
    <p className="x-small text-uppercase text-muted font-weight-bold mb-1 letter-spacing-wider">{label}</p>
    <p className={`mb-0 ${mono ? 'text-monospace small' : ''}`}>{value}</p>
  </div>
);

// Studio's getPageHeadTitle reads SITE_NAME at build time, where it is empty on Tutor;
// the runtime config has it.
const programPageTitle = (tab: string, program?: string) => (
  [tab, program, getConfig().SITE_NAME].filter(Boolean).join(' | ')
);

const AudienceSelectInput = (props: InputProps) => (
  <selectComponents.Input
    {...props}
    aria-required="true"
    aria-describedby={classNames(
      (props as unknown as Record<string, string>)['aria-describedby'],
      'program-target-audience-help',
    )}
  />
);

// Defined outside the component so React doesn't see a new type on every render
const formatAudienceCreateLabel = (inputValue: string) => (
  <span>
    <strong style={{ color: '#0a58ca' }}>+ Add new audience type: </strong>
    <em>&ldquo;{inputValue}&rdquo;</em>
  </span>
);

const ProgramDetailPage: React.FC = () => {
  const { programId, '*': tabPath } = useParams<{ programId: string, '*': string }>();
  const navigate = useNavigate();
  const intl = useIntl();
  const [imageFile, setImageFile] = React.useState<File | null>(null);
  const { showToast } = useContext(ToastContext);
  const {
    capabilities,
    profile,
    isLoading: isAccessLoading,
  } = useProgramAccess();
  const isSuperAdmin = profile?.roles?.includes('super_admin') ?? false;

  const requestedTab = getActiveProgramTab(tabPath);
  const activeTab = isProgramTabVisible(requestedTab, capabilities) ? requestedTab : DEFAULT_PROGRAM_TAB;
  const isTabPathCanonical = tabPath?.split('/')[0] === activeTab;
  React.useEffect(() => {
    if (!isAccessLoading && !isTabPathCanonical) {
      navigate(`/programs/${programId}/${activeTab}`, { replace: true });
    }
  }, [isAccessLoading, isTabPathCanonical, activeTab, programId, navigate]);

  const { data, isLoading, isError } = useProgramDetail(
    programId ?? '',
    !isAccessLoading && capabilities.canAccessPrograms,
  );
  const { mutateAsync: updateProgram, isPending: isSaving } = useUpdateProgram();
  const {
    data: fetchedCities = [],
    isLoading: isCitiesLoading,
    isError: isCitiesError,
  } = useFbrCities(isSuperAdmin && capabilities.canEditProgram);
  const detailCities = data?.availableCities ?? [];
  const cities = fetchedCities.length ? fetchedCities : detailCities;

  const program = data?.program;
  const hasStarted = program?.status === 'active'
    && !!program.startDate
    && new Date(program.startDate) <= new Date();
  const availableAudiences = data?.availableAudiences ?? [];
  const audienceOptions = availableAudiences.map((a) => ({ value: a, label: a }));

  const formik = useFormik({
    initialValues: {
      displayName: program?.displayName ?? '',
      targetAudience: program?.targetAudience ?? '',
      city: program?.city ?? '',
      shortDescription: program?.shortDescription ?? '',
      longDescription: program?.longDescription ?? '',
      status: program?.status ?? 'draft',
      isFeatured: program?.isFeatured ?? false,
      startDate: program?.startDate ?? '',
      endDate: program?.endDate ?? '',
      image: program?.image ?? '',
    },
    enableReinitialize: true,
    validationSchema: Yup.object({
      displayName: Yup.string().trim().required(intl.formatMessage(messages.fieldTitleRequired)),
      targetAudience: Yup.string().trim().required(intl.formatMessage(messages.fieldAudienceRequired)),
      city: isSuperAdmin
        ? Yup.string().required(intl.formatMessage(messages.fieldCityRequired))
        : Yup.string().notRequired(),
      endDate: Yup.string().test(
        'end-after-start',
        intl.formatMessage(messages.fieldEndDateBeforeStart),
        (end, ctx) => !end || !ctx.parent.startDate || end >= ctx.parent.startDate,
      ),
    }),
    onSubmit: async (values) => {
      if (!capabilities.canEditProgram) {
        return;
      }

      try {
        const updateData = capabilities.canArchiveProgram
          ? values
          : {
            ...values,
            status: undefined,
          };
        await updateProgram({
          programId: programId ?? '',
          data: updateData,
          imageFile,
        });
        setImageFile(null);
        showToast(intl.formatMessage(messages.savedSuccess));
      } catch {
        showToast(intl.formatMessage(messages.savedError));
      }
    },
  });

  const handleSave = async () => {
    const errors = await formik.validateForm();
    formik.handleSubmit();
    const firstInvalid = Object.keys(SAVE_ERROR_FIELD_IDS).find((field) => errors[field]);
    if (firstInvalid) {
      document.getElementById(SAVE_ERROR_FIELD_IDS[firstInvalid])?.focus();
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      // Keep blob URL in formik only for preview — actual File is in imageFile state
      formik.setFieldValue('image', URL.createObjectURL(file));
    }
  };

  const selectedAudience = formik.values.targetAudience
    ? { value: formik.values.targetAudience, label: formik.values.targetAudience }
    : null;

  const statusBadgeVariant = STATUS_BADGE_VARIANT[formik.values.status ?? 'draft'] ?? 'secondary';
  const statusLabel = STATUS_OPTIONS.find((o) => o.value === formik.values.status)?.label ?? 'Draft';
  const cityName = program?.cityName
    || detailCities.find(city => String(city.id) === String(formik.values.city))?.name
    || '';

  const tabTitle = intl.formatMessage(TAB_TITLE_MESSAGES[activeTab]);
  useAccessibleOverflowTabs('.program-detail-page', !isAccessLoading && !isLoading);

  if (isAccessLoading || isLoading) {
    return (
      <>
        <Helmet><title>{programPageTitle(tabTitle)}</title></Helmet>
        <Header isHiddenMainMenu />
        <Container as="main" id="main" size="xl" className="p-4 mt-3 d-flex justify-content-center">
          <LoadingSpinner />
        </Container>
      </>
    );
  }

  if (!capabilities.canAccessPrograms) {
    return (
      <>
        <Header isHiddenMainMenu />
        <Container as="main" id="main" size="xl" className="p-4 mt-3">
          <PermissionDeniedAlert />
        </Container>
      </>
    );
  }

  if (isError || !program) {
    return (
      <>
        <Header isHiddenMainMenu />
        <Container as="main" id="main" size="xl" className="p-4 mt-3">
          <Alert variant="danger">{intl.formatMessage(messages.notFound)}</Alert>
        </Container>
      </>
    );
  }

  return (
    <>
      <Helmet>
        <title>
          {programPageTitle(tabTitle, program.displayName)}
        </title>
      </Helmet>
      <Header isHiddenMainMenu />
      <Container as="main" id="main" size="xl" className="program-detail-page p-4 mt-3">

        {/* ── Page header ─────────────────────────────────────────────── */}
        <div className="program-page-header mb-4">
          <div>
            <Link to="/programs" className="small text-muted text-decoration-none">
              {intl.formatMessage(messages.backToPrograms)}
            </Link>
            <h1 className="h2 mt-1 mb-0 d-flex align-items-center gap-2">
              {formik.values.displayName || program.displayName}
              {formik.values.isFeatured && (
                <Badge variant="primary" className="ml-2 align-middle" style={{ fontSize: '0.55em', verticalAlign: 'middle' }}>
                  Featured
                </Badge>
              )}
            </h1>
            <p className="text-muted small mb-0">
              {intl.formatMessage(
                capabilities.isReadOnly ? messages.viewSubtitle : messages.configureSubtitle,
              )}
            </p>
          </div>
          {capabilities.canEditProgram && (
            <StatefulButton
              state={isSaving ? 'pending' : 'default'}
              labels={{
                default: intl.formatMessage(messages.saveProgram),
                pending: intl.formatMessage(messages.saving),
              }}
              disabledStates={['pending']}
              onClick={handleSave}
              variant="primary"
            />
          )}
        </div>

        {/* ── Unsaved changes banner ──────────────────────────────────── */}
        {capabilities.canEditProgram && formik.dirty && !formik.isSubmitting && (
          <Alert variant="warning" className="mb-3">
            <div className="d-flex justify-content-between align-items-center">
              <span>
                <strong>{intl.formatMessage(messages.unsavedBannerMessage)}</strong>
                {' '}Save or discard before leaving.
              </span>
              <Stack direction="horizontal" gap={2}>
                <Button
                  variant="outline-secondary"
                  size="sm"
                  onClick={() => formik.resetForm()}
                  disabled={isSaving}
                >
                  {intl.formatMessage(messages.unsavedBannerDiscard)}
                </Button>
                <Button
                  variant="warning"
                  size="sm"
                  onClick={handleSave}
                  disabled={isSaving}
                >
                  {intl.formatMessage(messages.unsavedBannerSave)}
                </Button>
              </Stack>
            </div>
          </Alert>
        )}

        {/* ── Tabs ────────────────────────────────────────────────────── */}
        <Tabs
          variant="tabs"
          activeKey={activeTab}
          onSelect={(k) => navigate(`/programs/${programId}/${k ?? DEFAULT_PROGRAM_TAB}`)}
          className="program-detail-tabs"
        >
          {/* Program Details ─────────────────────────────────────────── */}
          <Tab eventKey="details" title={intl.formatMessage(messages.tabDetails)} className="pt-4">
            <Layout
              xs={[{ span: 12 }, { span: 12 }]}
              sm={[{ span: 12 }, { span: 12 }]}
              md={[{ span: 12 }, { span: 12 }]}
              lg={[{ span: 8 }, { span: 4 }]}
              xl={[{ span: 8 }, { span: 4 }]}
              className="mt-4"
            >
              {/* ── Left column: editable fields ──────────────────────── */}
              <Layout.Element>

                {/* Basic Information card */}
                <Card className="mb-4">
                  <Card.Header
                    title={<h2 className="program-heading-plain">{intl.formatMessage(messages.sectionBasicInfo)}</h2>}
                    subtitle={intl.formatMessage(messages.sectionBasicSubtitle)}
                  />
                  <Card.Section>
                    <Form onSubmit={formik.handleSubmit}>

                      {/* Program Title */}
                      <Form.Group
                        controlId="program-title"
                        isInvalid={formik.touched.displayName && !!formik.errors.displayName}
                        className="mb-4"
                      >
                        <Form.Label>{intl.formatMessage(messages.fieldTitle)}<RequiredMark /></Form.Label>
                        <Form.Control
                          name="displayName"
                          aria-required="true"
                          aria-invalid={Boolean(formik.touched.displayName && formik.errors.displayName)}
                          placeholder="e.g. Advanced Tax Assessment Program"
                          value={formik.values.displayName}
                          onChange={formik.handleChange}
                          onBlur={formik.handleBlur}
                          readOnly={!capabilities.canEditProgram}
                        />
                        {formik.touched.displayName && formik.errors.displayName && (
                          <Form.Control.Feedback type="invalid">
                            {formik.errors.displayName}
                          </Form.Control.Feedback>
                        )}
                      </Form.Group>

                      {/* Short Description */}
                      <Form.Group className="mb-4">
                        <Form.Label>{intl.formatMessage(messages.fieldShortDesc)}</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={3}
                          name="shortDescription"
                          aria-describedby="program-short-description-hint"
                          placeholder="Brief summary shown in listings and cards..."
                          value={formik.values.shortDescription ?? ''}
                          onChange={formik.handleChange}
                          onBlur={formik.handleBlur}
                          readOnly={!capabilities.canEditProgram}
                        />
                        <Form.Text muted id="program-short-description-hint">{intl.formatMessage(messages.fieldShortDescHint)}</Form.Text>
                      </Form.Group>

                      {/* Detailed Description */}
                      <Form.Group className="mb-4">
                        <Form.Label>{intl.formatMessage(messages.fieldDetailedDesc)}</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={6}
                          name="longDescription"
                          aria-describedby="program-long-description-hint"
                          placeholder="Comprehensive description for the program detail page..."
                          value={formik.values.longDescription ?? ''}
                          onChange={formik.handleChange}
                          onBlur={formik.handleBlur}
                          readOnly={!capabilities.canEditProgram}
                        />
                        <Form.Text muted id="program-long-description-hint">{intl.formatMessage(messages.fieldDetailedDescHint)}</Form.Text>
                      </Form.Group>

                      {/* Target Audience — creatable, case-insensitive */}
                      <Form.Group
                        controlId="program-target-audience"
                        isInvalid={formik.touched.targetAudience && !!formik.errors.targetAudience}
                        className="mb-4"
                      >
                        <Form.Label>{intl.formatMessage(messages.fieldAudience)}<RequiredMark /></Form.Label>
                        <CreatableSelect
                          inputId="program-target-audience"
                          aria-invalid={Boolean(formik.touched.targetAudience && formik.errors.targetAudience)}
                          components={{ Input: AudienceSelectInput }}
                          isClearable
                          isDisabled={!capabilities.canEditProgram}
                          options={audienceOptions}
                          value={selectedAudience}
                          onChange={(option) => {
                            formik.setFieldValue('targetAudience', option?.value ?? '');
                            formik.setFieldTouched('targetAudience', true, false);
                          }}
                          onCreateOption={(inputValue) => formik.setFieldValue('targetAudience', inputValue)}
                          onBlur={() => formik.setFieldTouched('targetAudience', true)}
                          isValidNewOption={(inputValue) => {
                            if (!inputValue.trim()) { return false; }
                            const normalized = inputValue.toLowerCase();
                            return !audienceOptions.some((o) => o.value.toLowerCase() === normalized);
                          }}
                          formatCreateLabel={formatAudienceCreateLabel}
                          placeholder={intl.formatMessage(messages.fieldAudiencePlaceholder)}
                          className={classNames('program-audience-select', {
                            'is-invalid': formik.touched.targetAudience && !!formik.errors.targetAudience,
                          })}
                          classNamePrefix="program-audience-select"
                        />
                        {formik.touched.targetAudience && formik.errors.targetAudience ? (
                          <Form.Control.Feedback type="invalid" id="program-target-audience-help">
                            {formik.errors.targetAudience}
                          </Form.Control.Feedback>
                        ) : (
                          <Form.Text muted id="program-target-audience-help">{intl.formatMessage(messages.fieldAudienceHint)}</Form.Text>
                        )}
                      </Form.Group>

                      {/* City */}
                      <Form.Group
                        controlId="program-city"
                        isInvalid={formik.touched.city && !!formik.errors.city}
                        className="mb-4"
                      >
                        <Form.Label>
                          {intl.formatMessage(messages.fieldCity)}
                          {isSuperAdmin && <RequiredMark />}
                        </Form.Label>
                        {isSuperAdmin ? (
                          <Form.Control
                            as="select"
                            name="city"
                            required
                            aria-required="true"
                            aria-invalid={Boolean(formik.touched.city && formik.errors.city)}
                            aria-describedby={classNames({
                              'program-city-loading': isCitiesLoading,
                              'program-city-error': isCitiesError && cities.length === 0,
                            }) || undefined}
                            value={formik.values.city ?? ''}
                            onChange={formik.handleChange}
                            onBlur={formik.handleBlur}
                            disabled={!capabilities.canEditProgram || isCitiesLoading}
                          >
                            <option value="">— Select city —</option>
                            {cities.map((c) => (
                              <option key={c.id} value={String(c.id)}>{c.name}</option>
                            ))}
                          </Form.Control>
                        ) : (
                          <Form.Control value={cityName} readOnly aria-describedby="program-city-readonly" />
                        )}
                        {formik.touched.city && formik.errors.city && (
                          <Form.Control.Feedback type="invalid">
                            {formik.errors.city}
                          </Form.Control.Feedback>
                        )}
                        {isSuperAdmin && isCitiesLoading && (
                          <Form.Text muted id="program-city-loading">{intl.formatMessage(messages.fieldCityLoading)}</Form.Text>
                        )}
                        {isSuperAdmin && isCitiesError && cities.length === 0 && (
                          <Form.Text className="text-danger" id="program-city-error">
                            {intl.formatMessage(messages.fieldCityError)}
                          </Form.Text>
                        )}
                        {!isSuperAdmin && (
                          <Form.Text muted id="program-city-readonly">{intl.formatMessage(messages.fieldCityReadOnly)}</Form.Text>
                        )}
                      </Form.Group>

                      {/* Start / End Dates */}
                      <Row className="mb-4">
                        <Col xs={12} md={6}>
                          <Form.Group>
                            <Form.Label>{intl.formatMessage(messages.fieldStartDate)}</Form.Label>
                            <DatePicker
                              selected={formik.values.startDate ? new Date(formik.values.startDate) : null}
                              onChange={(date) => {
                                formik.setFieldValue('startDate', date ? date.toISOString().split('T')[0] : '');
                                formik.setFieldTouched('endDate', true, false);
                              }}
                              customInput={<DateInput placeholder="Select start date" />}
                              disabled={!capabilities.canEditProgram}
                              dateFormat="MMMM d, yyyy"
                              popperPlacement="bottom-start"
                              showMonthDropdown
                              showYearDropdown
                              dropdownMode="select"
                              wrapperClassName="d-block mt-1"
                            />
                          </Form.Group>
                        </Col>
                        <Col xs={12} md={6}>
                          <Form.Group
                            controlId="program-end-date"
                            isInvalid={formik.touched.endDate && !!formik.errors.endDate}
                          >
                            <Form.Label>{intl.formatMessage(messages.fieldEndDate)}</Form.Label>
                            <DatePicker
                              selected={formik.values.endDate ? new Date(formik.values.endDate) : null}
                              onChange={(date) => {
                                formik.setFieldValue('endDate', date ? date.toISOString().split('T')[0] : '');
                                formik.setFieldTouched('endDate', true, false);
                              }}
                              customInput={(
                                <DateInput
                                  placeholder="Select end date"
                                  invalid={Boolean(formik.touched.endDate && formik.errors.endDate)}
                                />
                              )}
                              disabled={!capabilities.canEditProgram}
                              dateFormat="MMMM d, yyyy"
                              minDate={formik.values.startDate ? new Date(formik.values.startDate) : undefined}
                              popperPlacement="bottom-start"
                              showMonthDropdown
                              showYearDropdown
                              dropdownMode="select"
                              wrapperClassName="d-block mt-1"
                            />
                            {formik.touched.endDate && formik.errors.endDate && (
                              <Form.Control.Feedback type="invalid">
                                {formik.errors.endDate}
                              </Form.Control.Feedback>
                            )}
                          </Form.Group>
                        </Col>
                      </Row>

                      {/* Program Status */}
                      <Form.Group className="mb-4">
                        <Form.Label>{intl.formatMessage(messages.fieldStatus)}</Form.Label>
                        {capabilities.canArchiveProgram ? (
                          <Form.Control
                            as="select"
                            name="status"
                            value={formik.values.status ?? 'draft'}
                            onChange={formik.handleChange}
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </Form.Control>
                        ) : (
                          <Form.Control plaintext readOnly value={statusLabel} />
                        )}
                      </Form.Group>

                      {/* Is Featured */}
                      <Form.Group className="mb-0">
                        <div className="d-flex align-items-start">
                          <input
                            type="checkbox"
                            id="isFeatured"
                            checked={formik.values.isFeatured ?? false}
                            onChange={(e) => formik.setFieldValue('isFeatured', e.target.checked)}
                            disabled={!capabilities.canEditProgram}
                            className="mt-1 mr-2"
                            style={{
                              cursor: 'pointer', width: '16px', height: '16px', flexShrink: 0,
                            }}
                          />
                          <div>
                            {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
                            <label htmlFor="isFeatured" className="mb-0 font-weight-bold" style={{ cursor: 'pointer' }}>
                              {intl.formatMessage(messages.fieldFeatured)}
                            </label>
                            <p className="small text-muted mb-0">{intl.formatMessage(messages.fieldFeaturedHint)}</p>
                          </div>
                        </div>
                      </Form.Group>
                    </Form>
                  </Card.Section>
                </Card>

                {/* Program Card Image */}
                <Card className="mb-4">
                  <Card.Header
                    title={<h2 className="program-heading-plain">{intl.formatMessage(messages.sectionImage)}</h2>}
                    subtitle={intl.formatMessage(messages.sectionImageSubtitle)}
                  />
                  <Card.Section>
                    {formik.values.image && (
                      <div>
                        <img
                          src={formik.values.image}
                          alt="Program card"
                          style={{
                            width: '100%',
                            maxHeight: '220px',
                            objectFit: 'cover',
                            borderRadius: '8px',
                            display: 'block',
                          }}
                        />
                        {capabilities.canEditProgram && (
                          <Button
                            variant="outline-primary"
                            size="sm"
                            className="mt-3"
                            onClick={() => document.getElementById('program-image-input')?.click()}
                          >
                            {intl.formatMessage(messages.imageChange)}
                          </Button>
                        )}
                      </div>
                    )}
                    {!formik.values.image && capabilities.canEditProgram && (
                      <Button
                        variant="link"
                        className="w-100 p-0 text-left d-block"
                        onClick={() => document.getElementById('program-image-input')?.click()}
                      >
                        <div
                          style={{
                            border: '2px dashed #dee2e6',
                            borderRadius: '8px',
                            minHeight: '160px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            color: '#6c757d',
                            transition: 'border-color 0.15s',
                          }}
                        >
                          <span style={{ fontSize: '2.5em', lineHeight: 1 }}>🖼️</span>
                          <span className="small font-weight-bold">
                            {intl.formatMessage(messages.imageUploadPrompt)}
                          </span>
                          <span style={{ fontSize: '0.75em' }}>
                            {intl.formatMessage(messages.imageUploadHint)}
                          </span>
                        </div>
                      </Button>
                    )}
                    {!formik.values.image && !capabilities.canEditProgram && (
                      <p className="text-muted mb-0">No program image uploaded.</p>
                    )}
                    {capabilities.canEditProgram && (
                      <input
                        id="program-image-input"
                        type="file"
                        aria-label={intl.formatMessage(messages.sectionImage)}
                        accept="image/jpeg,image/png,image/webp"
                        className="d-none"
                        onChange={handleImageChange}
                      />
                    )}
                  </Card.Section>
                </Card>

              </Layout.Element>

              {/* ── Right column: read-only summary ───────────────────── */}
              <Layout.Element>
                <Card>
                  <Card.Header
                    title={<h2 className="program-heading-plain">{intl.formatMessage(messages.sectionSummary)}</h2>}
                  />
                  <Card.Section>

                    {/* Status + featured badges */}
                    <Stack direction="horizontal" gap={2} className="mb-4 flex-wrap">
                      <Badge variant={statusBadgeVariant as any}>{statusLabel}</Badge>
                      {formik.values.isFeatured && <Badge variant="primary">Featured</Badge>}
                    </Stack>

                    <SummaryField label={intl.formatMessage(messages.summaryOrg)} value={program.org} />
                    <SummaryField label={intl.formatMessage(messages.summaryType)} value={program.programType} />
                    <SummaryField label={intl.formatMessage(messages.summaryRun)} value={program.run} />
                    <SummaryField label={intl.formatMessage(messages.summaryId)} value={program.id} mono />

                    <Alert variant="info" className="small p-2 mb-0 mt-3">
                      {intl.formatMessage(messages.summaryNote)}
                    </Alert>

                  </Card.Section>
                </Card>
              </Layout.Element>
            </Layout>
          </Tab>

          <Tab eventKey="courses" title={intl.formatMessage(messages.tabCourses)}>
            <CoursesTab
              program={program}
              programId={programId ?? ''}
              canManage={capabilities.canManageCourses}
              hasStarted={hasStarted}
            />
          </Tab>

          <Tab eventKey="instructors" title={intl.formatMessage(messages.tabInstructors)}>
            <InstructorsTab
              program={program}
              programId={programId ?? ''}
              canManage={capabilities.canManageInstructors}
            />
          </Tab>

          <Tab eventKey="enrollment" title={intl.formatMessage(messages.tabEnrollment)}>
            <EnrollmentTab
              programId={programId ?? ''}
              canManage={capabilities.canManageEnrollment}
              hasStarted={hasStarted}
            />
          </Tab>

          <Tab eventKey="feedback" title={intl.formatMessage(messages.tabFeedback)}>
            <FeedbackTab programId={programId ?? ''} isActive={activeTab === 'feedback'} />
          </Tab>
          <Tab eventKey="trainee-results" title={intl.formatMessage(messages.tabTraineeResults)}>
            {
              activeTab === 'trainee-results' && (
                <ResultsTab
                  program={program}
                  programId={programId ?? ''}
                  canManage={capabilities.canEditProgram}
                  canEditFinalized={capabilities.canEditFinalizedResults}
                />
              )
            }
          </Tab>

          {capabilities.canManageCertificates && (
            <Tab eventKey="certificates" title={intl.formatMessage(messages.tabCertificates)}>
              <CertificatesTab
                programId={programId ?? ''}
                programName={program.displayName}
                isActive={activeTab === 'certificates'}
              />
            </Tab>
          )}

          {capabilities.canManageProgramOperations && (
            <Tab eventKey="calendar" title={intl.formatMessage(messages.tabCalendar)} className="pt-4">
              {activeTab === 'calendar' && <CalendarTab programId={programId ?? ''} />}
            </Tab>
          )}
          {capabilities.canManageProgramOperations && (
            <Tab eventKey="requests" title={intl.formatMessage(messages.tabRequests)} className="pt-4">
              {activeTab === 'requests' && <RequestsTab programId={programId ?? ''} />}
            </Tab>
          )}
          {capabilities.canManageProgramOperations && (
            <Tab eventKey="attendance" title={intl.formatMessage(messages.tabAttendance)} className="pt-4">
              {activeTab === 'attendance' && <AttendanceTab programId={programId ?? ''} />}
            </Tab>
          )}
          {capabilities.canManageProgramOperations && (
            <Tab eventKey="locations" title={intl.formatMessage(messages.tabLocations)} className="pt-4">
              {activeTab === 'locations' && <LocationsTab programId={programId ?? ''} />}
            </Tab>
          )}
          {capabilities.canManageProgramOperations && (
            <Tab eventKey="holidays" title={intl.formatMessage(messages.tabHolidays)} className="pt-4">
              {activeTab === 'holidays' && <HolidaysTab />}
            </Tab>
          )}

        </Tabs>

      </Container>
      <StudioFooterSlot />
    </>
  );
};

export default ProgramDetailPage;
