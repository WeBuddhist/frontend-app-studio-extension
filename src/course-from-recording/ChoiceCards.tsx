import type { ComponentType, ReactNode } from 'react';
import { Icon } from '@openedx/paragon';

export interface Choice<Value extends string> {
  value: Value;
  label: string;
  icon?: ComponentType;
  /** What choosing it means, under its label. */
  help?: string;
}

interface ChoiceCardsProps<Value extends string> {
  /** The radio buttons' name; each one's id is this and its value ("recording-speakers-one"). */
  name: string;
  /** The question over the cards; or, when it is already on the page, the id of the element that asks it. */
  legend?: string;
  labelledBy?: string;
  choices: readonly Choice<Value>[];
  /** The chosen one; '' while nothing is. */
  value: Value | '';
  onChange: (value: Value) => void;
  disabled?: boolean;
  /** What is wrong with the answer, under the cards. */
  error?: ReactNode;
  /** A remark that goes with the question, under the cards. */
  note?: string;
  /** Short answers side by side, each as wide as it needs. */
  inline?: boolean;
  /** With inline: lower cards, for a line that has other things on it. */
  compact?: boolean;
}

/**
 * A question with a few answers, all in view: one card per answer. Each card is the label
 * of a real radio button, so the keyboard and screen readers work as usual.
 */
const ChoiceCards = <Value extends string>({
  name, legend = undefined, labelledBy = undefined, choices, value, onChange, disabled = false, error = null,
  note = undefined, inline = false, compact = false,
}: ChoiceCardsProps<Value>) => {
  const errorId = `${name}-error`;
  const noteId = `${name}-note`;
  const describedBy = [note && noteId, error && errorId].filter(Boolean).join(' ') || undefined;
  return (
    <fieldset
      className={`recording-choice${inline ? ' recording-choice--inline' : ''}${compact ? ' recording-choice--compact' : ''}`}
      disabled={disabled}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
    >
      {legend && <legend className="recording-choice__legend">{legend}</legend>}
      <div className="recording-choice__cards">
        {choices.map((choice) => {
          const id = `${name}-${choice.value}`;
          const selected = value === choice.value;
          const state = `${selected ? ' recording-choice__card--selected' : ''}${error ? ' recording-choice__card--invalid' : ''}`;
          return (
            <label key={choice.value} htmlFor={id} className={`recording-choice__card${state}`}>
              {choice.icon && <span className="recording-choice__icon"><Icon src={choice.icon} /></span>}
              <span className="recording-choice__text">
                <span id={`${id}-label`} className="recording-choice__title">{choice.label}</span>
                {choice.help && (
                  <span id={`${id}-help`} className="recording-choice__help">{choice.help}</span>
                )}
              </span>
              <input
                id={id}
                type="radio"
                name={name}
                value={choice.value}
                checked={selected}
                onChange={() => onChange(choice.value)}
                aria-labelledby={`${id}-label`}
                aria-describedby={choice.help ? `${id}-help` : undefined}
                className="recording-radio"
              />
            </label>
          );
        })}
      </div>
      {note && <p id={noteId} className="recording-choice__note">{note}</p>}
      {error && <div id={errorId}>{error}</div>}
    </fieldset>
  );
};

export default ChoiceCards;
