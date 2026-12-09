import { useCallback, useMemo, useState } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import type { MessageDescriptor } from 'react-intl';
import { DataTable, Pagination, SearchField } from '@openedx/paragon';

import messages from '../messages';
import { PAGE_SIZE } from '../types';
import type { Column } from '../types';

const StatsTable = <T extends object>({ rows, columns, countMessage, searchBy }: {
  rows: T[];
  columns: Column<T>[];
  countMessage: MessageDescriptor;
  /**
   * The text a row is searched against, usually its name column. Every row is already in hand, so the
   * filter is local: there is no request behind it and no spinner, unlike the learner tables below.
   * Omit it to leave the table unsearchable.
   */
  searchBy?: (row: T) => string;
}) => {
  const intl = useIntl();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const matching = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!searchBy || !needle) {
      return rows;
    }
    return rows.filter(row => searchBy(row).toLowerCase().includes(needle));
  }, [rows, search, searchBy]);

  const pageCount = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  // A refetch, or a search that narrows the table, can shrink it under the page the reader is on.
  const current = Math.min(page, pageCount);
  const visible = useMemo(
    () => matching.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
    [matching, current],
  );

  // Stable on purpose. Paragon's SearchField keeps `onChange` in the dependencies of the effect that
  // reports a change, so a new identity each render would re-fire it on every render -- and with it
  // the `setPage(1)` below, which would pin the table to its first page and strand every row after
  // the tenth.
  const onSearch = useCallback((value: string) => {
    setSearch(value);
    // Page 3 of the old result set is rarely page 3 of the new one.
    setPage(1);
  }, []);

  return (
    <>
      {searchBy && (
        <div className="reporting-toolbar">
          <SearchField
            onChange={onSearch}
            onSubmit={onSearch}
            onClear={() => onSearch('')}
            placeholder={intl.formatMessage(messages.statsSearchPlaceholder)}
            screenReaderText={{
              label: intl.formatMessage(messages.statsSearchLabel),
              clearButton: intl.formatMessage(messages.clearSearch),
              submitButton: intl.formatMessage(messages.statsSearchLabel),
            }}
          />
        </div>
      )}
      {matching.length === 0 && search.trim()
        ? <div className="reporting-empty">{intl.formatMessage(messages.emptyStatsSearch)}</div>
        : (
          <>
            <div className="reporting-table-scroll">
              <DataTable data={visible} columns={columns} itemCount={visible.length}>
                <DataTable.Table />
              </DataTable>
            </div>
            <div className="reporting-table-footer">
              <span className="reporting-total">
                {intl.formatMessage(countMessage, { count: matching.length })}
              </span>
              {pageCount > 1 && (
                <Pagination
                  variant="reduced"
                  paginationLabel={intl.formatMessage(messages.paginationLabel)}
                  pageCount={pageCount}
                  currentPage={current}
                  onPageSelect={setPage}
                />
              )}
            </div>
          </>
        )}
    </>
  );
};

export default StatsTable;
