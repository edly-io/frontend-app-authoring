import React, { useRef, useState } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import {
  Badge, Button, Form, Icon, Spinner, Tooltip,
} from '@openedx/paragon';
import { DismissibleOverlay } from '@edly-io/frontend-component-fbr';
import { InfoOutline } from '@openedx/paragon/icons';
import { useUpdateAttendanceSettings } from './data/apiHooks';
import type { AttendanceSettings } from './data/types';
import messages from './messages';

interface AttendanceSettingRowProps {
  field: keyof AttendanceSettings;
  /** The stored value; `undefined` until settings (or the `/config/` echo of them) load. */
  savedValue: number | undefined;
  label: string;
  tip: string;
  unit: string;
  ariaLabel: string;
  max?: number;
}

/** One global attendance setting: a number field with Save shown only once it differs from the stored value. */
const AttendanceSettingRow = ({
  field, savedValue, label, tip, unit, ariaLabel, max,
}: AttendanceSettingRowProps) => {
  const intl = useIntl();
  const updateSettings = useUpdateAttendanceSettings();
  const [draft, setDraft] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const value = draft ?? savedValue ?? 0;
  const isChanged = savedValue !== undefined && value !== savedValue;
  const isOutOfRange = value < 0 || (max !== undefined && value > max);
  const errorId = `${field}-error`;
  let rangeError = '';
  if (isOutOfRange) {
    rangeError = max !== undefined
      ? intl.formatMessage(messages.settingRangeError, { max })
      : intl.formatMessage(messages.settingMinError);
  }

  const handleSave = () => updateSettings.mutate({ [field]: value }, {
    onSuccess: () => setDraft(null),
    onSettled: () => inputRef.current?.focus(),
  });

  return (
    <div className="attendance-report__setting-row mb-2">
      <div className="attendance-report__setting-label">
        <span>{label}</span>
        <DismissibleOverlay placement="top" overlay={<Tooltip id={`tip-${field}`}>{tip}</Tooltip>}>
          <Button
            variant="link"
            size="inline"
            className="attendance-report__info-tip"
            aria-label={tip}
          >
            <Icon src={InfoOutline} className="attendance-report__info-icon" />
          </Button>
        </DismissibleOverlay>
      </div>
      <div className="attendance-report__setting-field">
        <Form.Control
          ref={inputRef}
          type="number"
          min={0}
          max={max}
          value={value}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            updateSettings.reset();
            setDraft(Number(e.target.value));
          }}
          className="attendance-report__setting-input"
          aria-label={ariaLabel}
          aria-invalid={isOutOfRange}
          aria-describedby={rangeError ? errorId : undefined}
          isInvalid={isOutOfRange}
          readOnly={updateSettings.isPending}
        />
        <span>{unit}</span>
      </div>
      {isChanged && (
        <Button
          variant="outline-primary"
          size="sm"
          onClick={handleSave}
          disabled={updateSettings.isPending || isOutOfRange}
        >
          {updateSettings.isPending ? <Spinner animation="border" size="sm" /> : intl.formatMessage(messages.save)}
        </Button>
      )}
      {rangeError && <small id={errorId} className="text-danger">{rangeError}</small>}
      <span role="status">
        {updateSettings.isSuccess && <Badge variant="success">{intl.formatMessage(messages.settingSaved)}</Badge>}
        {updateSettings.isError && <Badge variant="danger">{intl.formatMessage(messages.settingSaveError)}</Badge>}
      </span>
    </div>
  );
};

export default AttendanceSettingRow;
