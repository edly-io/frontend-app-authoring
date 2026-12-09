import type { ComponentType } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import type { MessageDescriptor } from 'react-intl';
import Select from 'react-select';

import messages from '../messages';

export interface PickerOption {
  value: string;
  label: string;
}

/** The react-select props this component uses. */
interface PlainSelectProps {
  inputId: string;
  'aria-label': string;
  options: PickerOption[];
  value: PickerOption | null;
  onChange: (picked: PickerOption | null) => void;
  placeholder: string;
  noOptionsMessage: () => string;
  isClearable: boolean;
  menuPlacement: 'auto';
  maxMenuHeight: number;
  className: string;
  classNamePrefix: string;
}

// The content tags drawer augments react-select's Props with its own required fields (a global
// augmentation, see ContentTagsCollapsible.d.ts), which would otherwise be demanded here too.
const PlainSelect = Select as unknown as ComponentType<PlainSelectProps>;

/**
 * The picker that chooses which course or learning path the report below it is drawn for.
 *
 * A combobox rather than a native `<select>`: these lists run to hundreds of entries, and a native
 * dropdown is drawn by the browser, which gives it the full window height on a long list and offers
 * no way to search it. This one is a list in the page, capped and scrollable, that narrows as you
 * type. Built on react-select, which the app already uses for content tags and curriculum editing.
 *
 * It is keyed on the course id or path uuid throughout, never on the title: two courses can share a
 * display name, and picking the second has to mean something different from picking the first.
 */
const ReportPicker = ({ inputId, options, value, onChange, label, placeholder }: {
  inputId: string;
  options: PickerOption[];
  /** The id of the chosen option, or '' for none. */
  value: string;
  onChange: (id: string) => void;
  label: MessageDescriptor;
  placeholder: MessageDescriptor;
}) => {
  const intl = useIntl();
  const selected = options.find(option => option.value === value) ?? null;

  return (
    <div className="reporting-selector">
      <PlainSelect
        inputId={inputId}
        // The placeholder carries the visible wording; the label is for screen readers.
        aria-label={intl.formatMessage(label)}
        options={options}
        value={selected}
        onChange={picked => onChange(picked?.value ?? '')}
        placeholder={intl.formatMessage(placeholder)}
        noOptionsMessage={() => intl.formatMessage(messages.emptyStatsSearch)}
        // Clearing is how a reader gets back to "no report at all", which the native select did with
        // its own placeholder option.
        isClearable
        menuPlacement="auto"
        // The whole point of leaving the native dropdown behind: a hundred courses stay on one screen.
        maxMenuHeight={320}
        className="reporting-picker"
        classNamePrefix="reporting-picker"
      />
    </div>
  );
};

export default ReportPicker;
