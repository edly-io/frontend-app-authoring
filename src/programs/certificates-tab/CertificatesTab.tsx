import React, {
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  Alert,
  Button,
  ButtonGroup,
  Card,
  Icon,
  Spinner,
  Tab,
  Tabs,
  useToggle,
} from '@openedx/paragon';
import { EmojiEvents, Settings } from '@openedx/paragon/icons';
import { defineMessages, useIntl } from '@edx/frontend-platform/i18n';
import { AuditLogTable } from '@edly-io/frontend-component-fbr';
import { ToastContext } from '../../generic/toast-context';
import type {
  AwardResult,
  CertificateConfig,
  CertificateRosterKpis,
  CertificateRosterRow,
  StatusFilter,
} from '../data/types';
import {
  useAwardCertificates,
  useCertificateConfig,
  useCertificateRoster,
  useRevokeCertificate,
} from '../data/apiHooks';
import CertificateConfigPanel from './CertificateConfigPanel';
import CertificateModal from './CertificateModal';
import CertificateKpiCards from './CertificateKpiCards';
import CertificateRosterToolbar from './CertificateRosterToolbar';
import CertificateRosterTable from './CertificateRosterTable';
import { useDebouncedValue } from './useDebouncedValue';
import messages from './messages';
import './certificates-tab.scss';

const auditMessages = defineMessages({
  listTab: { id: 'programs.certificates.tab.list', defaultMessage: 'List' },
  auditLogTab: { id: 'programs.certificates.tab.audit-log', defaultMessage: 'Audit Log' },
});

const PAGE_SIZE = 25;
const SEARCH_DEBOUNCE_MS = 300;
const EMPTY_KPIS: CertificateRosterKpis = {
  total: 0, awarded: 0, notAwarded: 0, average: null,
};

interface CertificatesTabProps {
  programId: string;
  programName: string;
  isActive: boolean;
}

// Which award action is currently in flight, so each button can show its own
// spinner without the bulk button and a row's button both lighting up.
type AwardingScope = 'bulk' | { username: string };

const CertificatesTab: React.FC<CertificatesTabProps> = ({ programId, programName, isActive }) => {
  const intl = useIntl();
  const { showToast } = useContext(ToastContext);

  const [query, setQuery] = useState('');
  const search = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [modalSnapshot, setModalSnapshot] = useState<CertificateRosterRow | null>(null);
  const [isModalOpen, openModal, closeModal] = useToggle(false);
  const [page, setPage] = useState(1);
  const [awardingScope, setAwardingScope] = useState<AwardingScope | null>(null);
  const [awardsView, setAwardsView] = useState<'list' | 'audit-log'>('list');
  const [statusMessage, setStatusMessage] = useState('');

  // The server filters and pages the roster; KPIs always cover all of it.
  const {
    data: rosterPage,
    isLoading,
    isError,
  } = useCertificateRoster(programId, {
    page, pageSize: PAGE_SIZE, search, statusFilter,
  }, isActive);
  const { data: config } = useCertificateConfig(programId, isActive);
  const awardCertificates = useAwardCertificates(programId);
  const revokeCertificate = useRevokeCertificate(programId);

  const pageRows = rosterPage?.results ?? [];
  const kpis = rosterPage?.kpis ?? EMPTY_KPIS;
  const matchCount = rosterPage?.count ?? 0;

  const effectiveConfig: CertificateConfig = config ?? { issuedBy: '', signatories: [] };

  // The modal follows the live row so it reflects award/revoke mutations made
  // while it's open. A refetch can drop that row from the filtered page (e.g.
  // awarding under "Not awarded"), so the last live version is kept to show.
  const liveModalRow = modalSnapshot
    ? pageRows.find((row) => row.username === modalSnapshot.username)
    : undefined;
  useEffect(() => {
    if (liveModalRow) { setModalSnapshot(liveModalRow); }
  }, [liveModalRow]);
  const modalRow = liveModalRow ?? modalSnapshot;

  // Selection is per-page: reset to the first page and clear any selection
  // whenever the filtered set changes, so the bulk bar only reflects the
  // trainees currently visible.
  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [search, statusFilter]);

  const goToPage = (nextPage: number) => {
    setPage(nextPage);
    setSelected(new Set());
  };

  const pageCount = Math.max(1, Math.ceil(matchCount / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);

  // Only not-yet-awarded rows on the current page are selectable.
  const selectablePageRows = pageRows.filter((row) => !row.certificate);
  const allPageSelected = selectablePageRows.length > 0
    && selectablePageRows.every((row) => selected.has(row.username));
  const somePageSelected = selectablePageRows.some((row) => selected.has(row.username));

  const toggleSelected = (username: string) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(username)) { next.delete(username); } else { next.add(username); }
    return next;
  });

  const toggleSelectAllPage = () => setSelected((current) => {
    const next = new Set(current);
    if (allPageSelected) {
      selectablePageRows.forEach((row) => next.delete(row.username));
    } else {
      selectablePageRows.forEach((row) => next.add(row.username));
    }
    return next;
  });

  const clearSelection = () => setSelected(new Set());

  // The award endpoint returns HTTP 200 with an { ok, errors } envelope even for
  // rejected trainees (e.g. ineligible), so a resolved mutation is not proof of
  // success — the result has to be inspected to give the user honest feedback.
  const reportAwardResult = (result: AwardResult, scope: AwardingScope) => {
    const awardedCount = result.ok.length;
    const failedCount = result.errors.length;

    // Single row/modal award: the row's own pill flips to "Awarded" on success,
    // so we only speak up when it silently failed.
    if (scope !== 'bulk') {
      if (failedCount > 0 || awardedCount === 0) {
        showToast(intl.formatMessage(messages.awardError));
      } else {
        setStatusMessage(intl.formatMessage(messages.awardedOne));
      }
      return;
    }

    // Bulk award: always summarise, and never hide partial failures.
    if (awardedCount === 0) {
      showToast(intl.formatMessage(messages.awardError));
      return;
    }
    if (failedCount > 0) {
      showToast(intl.formatMessage(messages.awardedPartial, { awarded: awardedCount, failed: failedCount }));
      return;
    }
    showToast(awardedCount === 1
      ? intl.formatMessage(messages.awardedOne)
      : intl.formatMessage(messages.awardedMany, { count: awardedCount }));
  };

  // A row's Award and Revoke buttons replace each other, so after the action focus
  // goes to the row's new button instead of falling to the top of the page.
  const getFocusedRowAction = () => (document.activeElement as HTMLElement | null)?.dataset.rowAction;
  const focusRowAction = (rowKey: string | undefined) => {
    if (!rowKey) { return; }
    setTimeout(() => {
      document.querySelector<HTMLElement>(`[data-row-action="${CSS.escape(rowKey)}"]`)?.focus();
    });
  };

  const handleAward = (usernames: string[], scope: AwardingScope) => {
    const rowKey = getFocusedRowAction();
    setAwardingScope(scope);
    setStatusMessage('');
    awardCertificates.mutate(usernames, {
      onSuccess: (result) => {
        clearSelection();
        reportAwardResult(result, scope);
      },
      onError: () => showToast(intl.formatMessage(messages.awardError)),
      onSettled: () => {
        setAwardingScope(null);
        focusRowAction(rowKey);
      },
    });
  };

  const handleRevoke = (certificateNumber: string) => {
    const rowKey = getFocusedRowAction();
    setStatusMessage('');
    revokeCertificate.mutate(certificateNumber, {
      onSuccess: () => setStatusMessage(intl.formatMessage(messages.revokedStatus)),
      onError: () => showToast(intl.formatMessage(messages.revokeError)),
      onSettled: () => focusRowAction(rowKey),
    });
  };

  // Award/revoke mutations are only tracked by a single shared instance, so
  // only one of each may be in flight at a time — every trigger (row, bulk,
  // modal) disables while its mutation is pending. Which *specific* row/scope
  // shows the spinner is tracked separately below.
  const isAwardDisabled = awardCertificates.isPending;
  const isRevokeDisabled = revokeCertificate.isPending;
  const isBulkAwarding = awardCertificates.isPending && awardingScope === 'bulk';
  const isRowAwarding = (username: string) => awardCertificates.isPending
    && typeof awardingScope === 'object' && awardingScope?.username === username;
  const isRowRevoking = (certificateNumber: string) => revokeCertificate.isPending
    && revokeCertificate.variables === certificateNumber;

  const openRowModal = (row: CertificateRosterRow) => {
    setModalSnapshot(row);
    openModal();
  };

  const renderAwardsPanel = () => {
    const toggle = (
      <div className="d-flex justify-content-end mb-3">
        <ButtonGroup size="sm" className="program-view-toggle">
          <Button
            variant={awardsView === 'list' ? 'primary' : 'outline-primary'}
            size="sm"
            aria-pressed={awardsView === 'list'}
            onClick={() => setAwardsView('list')}
          >
            {intl.formatMessage(auditMessages.listTab)}
          </Button>
          <Button
            variant={awardsView === 'audit-log' ? 'primary' : 'outline-primary'}
            size="sm"
            aria-pressed={awardsView === 'audit-log'}
            onClick={() => setAwardsView('audit-log')}
          >
            {intl.formatMessage(auditMessages.auditLogTab)}
          </Button>
        </ButtonGroup>
      </div>
    );

    if (awardsView === 'audit-log') {
      return (
        <>
          {toggle}
          <AuditLogTable
            appLabel="program_certificates"
            models={['programcertificate', 'programcertificateconfig']}
            programKey={programId}
          />
        </>
      );
    }

    if (isLoading) {
      return (
        <>
          {toggle}
          <div className="d-flex justify-content-center py-5">
            <Spinner animation="border" screenReaderText={intl.formatMessage(messages.loading)} />
          </div>
        </>
      );
    }
    if (isError) {
      return (
        <>
          {toggle}
          <Alert variant="danger">{intl.formatMessage(messages.loadError)}</Alert>
        </>
      );
    }

    return (
      <>
        {toggle}
        <CertificateKpiCards stats={kpis} />
        <Card>
          <CertificateRosterToolbar
            query={query}
            onQueryChange={setQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            selectedCount={selected.size}
            onClearSelection={clearSelection}
            onBulkAward={() => handleAward([...selected], 'bulk')}
            isBulkAwarding={isBulkAwarding}
            isBulkAwardDisabled={isAwardDisabled}
          />
          <CertificateRosterTable
            rows={pageRows}
            selected={selected}
            onToggleSelected={toggleSelected}
            allPageSelected={allPageSelected}
            somePageSelected={somePageSelected}
            onToggleSelectAllPage={toggleSelectAllPage}
            hasSelectableRows={selectablePageRows.length > 0}
            onOpenRow={openRowModal}
            onAward={(username) => handleAward([username], { username })}
            onRevoke={handleRevoke}
            isAwardDisabled={isAwardDisabled}
            isRevokeDisabled={isRevokeDisabled}
            isRowAwarding={isRowAwarding}
            isRowRevoking={isRowRevoking}
            totalCount={matchCount}
            pageCount={pageCount}
            currentPage={currentPage}
            onPageSelect={goToPage}
          />
        </Card>
      </>
    );
  };

  return (
    <div className="certificates-tab-section">
      <div className="certificate-intro">
        <h2 className="certificate-intro__title">{intl.formatMessage(messages.pageTitle)}</h2>
        <p className="certificate-intro__subtitle">{intl.formatMessage(messages.pageDescription)}</p>
      </div>

      <Tabs variant="tabs" defaultActiveKey="awards">
        <Tab
          eventKey="awards"
          title={(
            <span className="d-inline-flex align-items-center">
              <Icon src={EmojiEvents} size="sm" className="mr-1" />
              {intl.formatMessage(messages.awardsTab)}
            </span>
          )}
          className="pt-3"
        >
          {renderAwardsPanel()}
        </Tab>
        <Tab
          eventKey="settings"
          title={(
            <span className="d-inline-flex align-items-center">
              <Icon src={Settings} size="sm" className="mr-1" />
              {intl.formatMessage(messages.settingsTab)}
            </span>
          )}
          className="pt-3"
        >
          <CertificateConfigPanel programId={programId} isActive={isActive} issuedCount={kpis.awarded} />
        </Tab>
      </Tabs>

      <div role="status" className="sr-only">{statusMessage}</div>

      <CertificateModal
        isOpen={isModalOpen}
        onClose={closeModal}
        row={modalRow}
        programId={programId}
        config={effectiveConfig}
        programName={programName}
        onAward={(username) => handleAward([username], { username })}
        onRevoke={handleRevoke}
        isAwarding={isAwardDisabled}
        isRevoking={isRevokeDisabled}
      />
    </div>
  );
};

export default CertificatesTab;
