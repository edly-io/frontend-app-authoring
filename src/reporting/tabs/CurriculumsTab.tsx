import { useMemo, useState } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';

import { useAllCurriculums } from '../data/apiHooks';
import { getCurriculumAssignmentsCsvUrl } from '../data/api';
import messages from '../messages';
import RequestError from '../components/RequestError';
import CsvDownloadButton from '../components/CsvDownloadButton';
import ReportPicker from '../components/ReportPicker';
import CurriculumRetentionSection from '../sections/CurriculumRetentionSection';
import AssignmentsTable from './AssignmentsTable';

const CurriculumsTab = () => {
  const intl = useIntl();
  const { data: curriculums, isError, error } = useAllCurriculums();
  const [selectedCurriculum, setSelectedCurriculum] = useState('');
  const [search, setSearch] = useState('');
  const options = useMemo(
    () => (curriculums ?? []).map(c => ({ value: c.uuid, label: c.title })),
    [curriculums],
  );

  // Course staff get a 403 here every time, so an empty dropdown would be the only thing they ever saw.
  if (isError) {
    return <RequestError error={error} />;
  }

  if (curriculums && curriculums.length === 0) {
    return (
      <div className="reporting-empty">
        {intl.formatMessage(messages.noCurriculums)}
      </div>
    );
  }

  return (
    <>
      <CurriculumRetentionSection />
      <h3 className="reporting-section-title">{intl.formatMessage(messages.curriculumProgressHeading)}</h3>
      <div className="reporting-selector-row">
        <ReportPicker
          inputId="reporting-curriculum-select"
          options={options}
          value={selectedCurriculum}
          onChange={(uuid) => {
            setSelectedCurriculum(uuid);
            setSearch('');
          }}
          label={messages.curriculumSelectLabel}
          placeholder={messages.curriculumSelectPlaceholder}
        />
        {selectedCurriculum && (
          <CsvDownloadButton
            csvUrl={getCurriculumAssignmentsCsvUrl(selectedCurriculum, search)}
            filename={`curriculum_${selectedCurriculum}.csv`}
          />
        )}
      </div>
      {selectedCurriculum && (
        <AssignmentsTable
          key={selectedCurriculum}
          curriculumUuid={selectedCurriculum}
          search={search}
          onSearch={setSearch}
        />
      )}
    </>
  );
};

export default CurriculumsTab;
