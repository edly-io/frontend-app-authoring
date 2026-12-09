import { useMemo, useState } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import type { MessageDescriptor } from 'react-intl';
import { Form } from '@openedx/paragon';

export interface PickerOption {
  id: string;
  label: string;
}

/**
 * The picker that chooses which course or learning path the report below it is drawn for.
 *
 * A combobox rather than a native `<select>`: these lists run to hundreds of entries, and a native
 * dropdown is drawn by the browser, which gives it the full window height on a long list and offers
 * no way to search it. Paragon's own dropdown is a real list in the page, capped and scrollable, and
 * it narrows as the reader types.
 */
const ReportPicker = ({ controlId, options, value, onChange, label, placeholder }: {
  controlId: string;
  options: PickerOption[];
  /** The id of the chosen option, or '' for none. */
  value: string;
  onChange: (id: string) => void;
  label: MessageDescriptor;
  placeholder: MessageDescriptor;
}) => {
  const intl = useIntl();
  const selected = useMemo(() => options.find(option => option.id === value), [options, value]);
  // Half-typed text is left in the box when focus goes elsewhere, which would then disagree with the
  // report underneath it. The combobox only re-reads its value when that value changes identity, so
  // leaving the box bumps this counter to send the same choice back in and put its name on screen.
  const [resyncs, setResyncs] = useState(0);
  // For the same reason this cannot be a fresh object every render: that would re-run the combobox's
  // effect constantly and overwrite whatever is being typed.
  const current = useMemo(
    () => (selected
      ? { userProvidedText: selected.label, selectionValue: selected.label, selectionId: selected.id }
      : null),
    // `resyncs` belongs here precisely because it is unused: it is what gives a new identity.
    [selected, resyncs],
  );

  return (
    <Form.Group controlId={controlId} className="reporting-selector mb-0">
      <Form.Autosuggest
        aria-label={intl.formatMessage(label)}
        placeholder={intl.formatMessage(placeholder)}
        value={current}
        onBlur={() => setResyncs(n => n + 1)}
        onChange={(next: { userProvidedText: string; selectionId: string; }) => {
          // Half-typed text reports no selection: the report only changes when a row is picked, or
          // when the box is emptied, which takes the report away again.
          if (next.selectionId) {
            onChange(next.selectionId);
          } else if (!next.userProvidedText) {
            onChange('');
          }
        }}
      >
        {options.map(option => (
          <Form.AutosuggestOption key={option.id} id={option.id}>{option.label}</Form.AutosuggestOption>
        ))}
      </Form.Autosuggest>
    </Form.Group>
  );
};

export default ReportPicker;
