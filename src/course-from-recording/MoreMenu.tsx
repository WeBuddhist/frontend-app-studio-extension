import type { ComponentType, SVGProps } from 'react';
import { Dropdown, Icon, IconButton } from '@openedx/paragon';
import { MoreHoriz } from '@openedx/paragon/icons';

export interface MoreMenuItem {
  label: string;
  /** What it does, in a few words, under its label. */
  description?: string;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  /** The icon upside down, e.g. arrows that should point down, to what comes after. */
  flipIcon?: boolean;
  /** It deletes work: shown in red, as a warning. */
  danger?: boolean;
  onClick: () => void;
  disabled?: boolean;
}

interface MoreMenuProps {
  /** For the dropdown's toggle and menu to refer to each other. */
  id: string;
  /** The ⋯ button's accessible name, e.g. "More for this lesson". */
  label: string;
  items: MoreMenuItem[];
  className?: string;
}

/**
 * A ⋯ button that opens a short menu: where the tool keeps the rare actions that undo work (Start over, Reset to
 * SherabAI's suggestion), out of the way of everyday editing. Each still asks before it discards anything.
 */
const MoreMenu = ({
  id, label, items, className,
}: MoreMenuProps) => (
  <Dropdown className={`recording-more${className ? ` ${className}` : ''}`}>
    <Dropdown.Toggle
      id={id}
      as={IconButton}
      src={MoreHoriz}
      iconAs={Icon}
      alt={label}
      className="recording-more__toggle"
    />
    <Dropdown.Menu align="end" className="recording-more__menu">
      {items.map((item, index) => (
        <Dropdown.Item
          key={item.label}
          as="button"
          type="button"
          className={`recording-more__item${item.danger ? ' recording-more__item--danger' : ''}`}
          disabled={item.disabled}
          // Named by its label alone; what it does is read as its description.
          aria-label={item.label}
          aria-describedby={item.description ? `${id}-${index}-description` : undefined}
          onClick={item.onClick}
        >
          {item.icon && (
            <span className={`recording-more__icon${item.flipIcon ? ' recording-more__icon--flipped' : ''}`}>
              <Icon src={item.icon} />
            </span>
          )}
          <span className="recording-more__text">
            <span className="recording-more__label">{item.label}</span>
            {item.description && (
              <span id={`${id}-${index}-description`} className="recording-more__description">{item.description}</span>
            )}
          </span>
        </Dropdown.Item>
      ))}
    </Dropdown.Menu>
  </Dropdown>
);

export default MoreMenu;
