import { useMemo, useState } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';

import { useStaffCourses } from '../data/apiHooks';
import { getCourseEnrollmentsCsvUrl } from '../data/api';
import messages from '../messages';
import RequestError from '../components/RequestError';
import CsvDownloadButton from '../components/CsvDownloadButton';
import ReportPicker from '../components/ReportPicker';
import KnowledgeGainSection from '../sections/KnowledgeGainSection';
import RetentionSection from '../sections/RetentionSection';
import EnrollmentsTable from './EnrollmentsTable';

const CoursesTab = () => {
  const intl = useIntl();
  const { data: courses, isError: coursesFailed, error: coursesError } = useStaffCourses();
  const [selectedCourse, setSelectedCourse] = useState('');
  // Lifted out of the table so the CSV link exports the same rows the search is showing.
  const [search, setSearch] = useState('');
  const options = useMemo(
    () => (courses ?? []).map(c => ({ id: c.courseId, label: c.displayName })),
    [courses],
  );

  return (
    <>
      {/* Knowledge gain is a course-level measure, so it lives on this tab above the per-course picker. */}
      <KnowledgeGainSection />
      <RetentionSection />
      <h3 className="reporting-section-title">{intl.formatMessage(messages.courseProgressHeading)}</h3>
      {/* Without this the picker would just be empty, which reads as "you have no courses". */}
      {coursesFailed && <RequestError error={coursesError} />}
      <div className="reporting-selector-row">
        <ReportPicker
          controlId="reporting-course-select"
          options={options}
          value={selectedCourse}
          onChange={(courseId) => {
            setSelectedCourse(courseId);
            setSearch('');
          }}
          // The placeholder carries the visible wording; the label is for screen readers.
          label={messages.courseSelectLabel}
          placeholder={messages.courseSelectPlaceholder}
        />
        {selectedCourse && (
          <CsvDownloadButton
            csvUrl={getCourseEnrollmentsCsvUrl(selectedCourse, search)}
            filename={`enrollments_${selectedCourse}.csv`}
          />
        )}
      </div>
      {selectedCourse && (
        <EnrollmentsTable key={selectedCourse} courseId={selectedCourse} search={search} onSearch={setSearch} />
      )}
    </>
  );
};

export default CoursesTab;
