import { useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent, MutableRefObject } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Button } from '@openedx/paragon';

import messages from './messages';

interface LineEditorProps {
  /** The line as it is now. */
  text: string;
  /** Its time, e.g. "4:20". */
  time: string;
  /** Kept at what is typed so far, for the screen to save when the author goes to another line. */
  draft: MutableRefObject<string>;
  saving: boolean;
  error: string;
  onSave: (text: string) => void;
  onCancel: () => void;
}

/** A line being corrected. What is typed stays here, so the long transcript isn't drawn again with every letter. */
const LineEditor = ({
  text, time, draft, saving, error, onSave, onCancel,
}: LineEditorProps) => {
  const intl = useIntl();
  const box = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState(text);

  // As high as its text: nothing to scroll in the box, and no empty lines under it.
  useLayoutEffect(() => {
    if (!box.current) { return; }
    box.current.style.height = 'auto';
    box.current.style.height = `${box.current.scrollHeight + 2}px`; // and its borders
  }, [value]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') { onCancel(); }
    // ⌘ or Ctrl and Enter saves. Not the Enter that confirms a syllable in an input method.
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) {
      event.preventDefault();
      onSave(value);
    }
  };

  return (
    <form
      className="recording-transcript__edit"
      onSubmit={(event: FormEvent) => { event.preventDefault(); onSave(value); }}
    >
      <textarea
        ref={box}
        className="recording-transcript__textarea"
        lang="bo"
        value={value}
        rows={1}
        aria-label={intl.formatMessage(messages.lineText, { time })}
        aria-invalid={Boolean(error)}
        onChange={(event) => {
          setValue(event.target.value);
          // eslint-disable-next-line no-param-reassign
          draft.current = event.target.value;
        }}
        onKeyDown={onKeyDown}
        disabled={saving}
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
      />
      {error && <p className="recording-transcript__error" role="alert">{error}</p>}
      <div className="recording-transcript__edit-actions">
        <Button variant="tertiary" size="sm" onClick={onCancel} disabled={saving}>
          {intl.formatMessage(messages.cancel)}
        </Button>
        <Button type="submit" variant="outline-primary" size="sm" disabled={saving}>
          {intl.formatMessage(saving ? messages.saving : messages.save)}
        </Button>
      </div>
    </form>
  );
};

export default LineEditor;
