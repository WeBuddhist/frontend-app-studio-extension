import type { CSSProperties, ReactNode } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Icon } from '@openedx/paragon';
import { DragIndicator } from '@openedx/paragon/icons';
import {
  closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core';
import type { UniqueIdentifier } from '@dnd-kit/core';
import {
  SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';

import messages from './messages';

interface SortableListProps {
  /** One id per row, in order. */
  ids: string[];
  /** What each row is called, for screen readers: "Key point 2". */
  names: string[];
  /** Called once a row is dropped somewhere else: from its place to its new one. */
  onMove: (from: number, to: number) => void;
  children: ReactNode;
}

/**
 * Rows the author reorders by dragging a row's handle, by mouse or touch, or from the keyboard: Space on the
 * handle picks the row up, the arrow keys move it and Space drops it (Escape puts it back). What happens is
 * read out to screen readers, with the row's name and place.
 */
export const SortableList = ({
  ids, names, onMove, children,
}: SortableListProps) => {
  const intl = useIntl();
  const sensors = useSensors(
    // A few pixels of movement first, so a click on the handle isn't a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const at = (id: UniqueIdentifier) => ids.indexOf(String(id));
  const said = (id: UniqueIdentifier) => ({ item: names[at(id)], total: ids.length });
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      accessibility={{
        screenReaderInstructions: { draggable: intl.formatMessage(messages.dragHelp) },
        announcements: {
          onDragStart: ({ active }) => intl.formatMessage(messages.dragPicked, {
            ...said(active.id), place: at(active.id) + 1,
          }),
          onDragOver: ({ active, over }) => (over ? intl.formatMessage(messages.dragOver, {
            ...said(active.id), place: at(over.id) + 1,
          }) : undefined),
          onDragEnd: ({ active, over }) => (over ? intl.formatMessage(messages.dragDropped, {
            ...said(active.id), place: at(over.id) + 1,
          }) : undefined),
          onDragCancel: ({ active }) => intl.formatMessage(messages.dragCancelled, {
            ...said(active.id), place: at(active.id) + 1,
          }),
        },
      }}
      onDragEnd={({ active, over }) => {
        if (over && active.id !== over.id) { onMove(at(active.id), at(over.id)); }
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
};

interface SortableRowProps {
  id: string;
  name: string;
  className: string;
  /** The row's content, given the drag handle to put where it belongs. */
  children: (handle: ReactNode) => ReactNode;
}

/** One row of a ``SortableList``: it moves as it is dragged, by its handle only (the rest is for typing in). */
export const SortableRow = ({
  id, name, className, children,
}: SortableRowProps) => {
  const intl = useIntl();
  const {
    attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging,
  } = useSortable({ id });
  const style: CSSProperties = { transform: CSS.Translate.toString(transform), transition };
  const handle = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      className="recording-shape__grip"
      {...attributes}
      {...listeners}
      aria-label={intl.formatMessage(messages.drag, { item: name })}
    >
      <Icon src={DragIndicator} />
    </button>
  );
  return (
    <div ref={setNodeRef} style={style} className={`${className}${isDragging ? ' recording-shape__dragging' : ''}`}>
      {children(handle)}
    </div>
  );
};
