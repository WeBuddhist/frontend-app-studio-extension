import type { HTMLAttributes, ReactNode } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';

import messages from './messages';

interface FormRowProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** The heading's id: it names the row, and can name the question in it. */
  id: string;
  title: string;
  help?: string;
  optional?: boolean;
  children: ReactNode;
}

/**
 * One subject of a screen: what it is about on the left, what there is to fill in or to know on the right (under it on
 * a phone).
 */
const FormRow = ({
  id, title, help = undefined, optional = false, children, className = '', ...rest
}: FormRowProps) => {
  const intl = useIntl();
  return (
    <section className={`recording-upload__row ${className}`.trim()} aria-labelledby={id} {...rest}>
      <div className="recording-upload__about">
        <h3 className="recording-upload__heading" id={id}>
          {title}
          {optional && (
            <>{' '}<span className="recording-upload__optional">{intl.formatMessage(messages.optional)}</span></>
          )}
        </h3>
        {help && <p className="recording-upload__help">{help}</p>}
      </div>
      <div className="recording-upload__fields">{children}</div>
    </section>
  );
};

export default FormRow;
