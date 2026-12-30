import { getConfig } from '@edx/frontend-platform';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Button, Icon } from '@openedx/paragon';
import { Add, CheckCircle } from '@openedx/paragon/icons';

import type { DraftLesson, Job } from '../data/api';
import {
  keptSections, lessonMinutes, totalMinutes, writtenSections,
} from '../data/draft';
import messages from './messages';

interface CourseReadyScreenProps {
  job: Job;
  courseId: string;
  /** Upload another recording, to add more sections to the course. */
  onAddAnother: () => void;
}

/**
 * The course has been added to Studio as a draft (design step 7): what was added, and the way to the course
 * outline, where the author keeps editing and publishes.
 */
const CourseReadyScreen = ({ job, courseId, onAddAnother }: CourseReadyScreenProps) => {
  const intl = useIntl();
  // Only the sections still in the course, numbered as in its outline today.
  const sections = writtenSections(job);
  const deleted = keptSections(job.courseDraft).length - sections.length;
  const lessons = sections.flatMap(({ section }) => section.lessons);

  /** How much audio these have: ``minutes``, or in seconds when it is less than one (a minute, or none, if rounded). */
  const lengthOf = (some: DraftLesson[], minutes: number) => {
    const seconds = Math.round(some.reduce((total, { start, end }) => total + end - start, 0));
    return seconds < 60
      ? intl.formatMessage(messages.seconds, { seconds })
      : intl.formatMessage(messages.minutes, { minutes });
  };

  // Studio's outline opens at the section it is asked to show: the first one added, under all the course had before.
  const outline = `${getConfig().STUDIO_BASE_URL}/course/${courseId}`;
  const firstAdded = sections[0]?.block;

  return (
    <section className="recording-ready" aria-labelledby="recording-ready-title">
      <header className="recording-ready__header">
        <span className="recording-ready__badge" aria-hidden="true">
          <Icon src={CheckCircle} className="recording-ready__icon" />
        </span>
        <div>
          <h2 id="recording-ready-title" className="recording-ready__title">{intl.formatMessage(messages.title)}</h2>
          <p className="recording-ready__intro">{intl.formatMessage(messages.intro)}</p>
        </div>
      </header>

      <div className="recording-ready__added">
        <h3 id="recording-ready-added" className="recording-ready__heading">
          {intl.formatMessage(messages.outlineHeading)}
        </h3>
        <p className="recording-ready__note">
          {intl.formatMessage(messages.counts, {
            sections: sections.length,
            lessons: lessons.length,
            length: lengthOf(lessons, totalMinutes(lessons)),
          })}
        </p>
      </div>
      <ol className="recording-ready__outline" aria-labelledby="recording-ready-added">
        {sections.map(({ section, number }) => (
          <li key={section.id} className="recording-ready__section">
            <p className="recording-ready__section-title">
              {intl.formatMessage(messages.sectionTitle, {
                number,
                title: <span lang="bo">{section.title}</span>,
              })}
            </p>
            <ul className="recording-ready__lessons">
              {section.lessons.map((lesson) => (
                <li key={lesson.id} className="recording-ready__lesson">
                  <span className="recording-ready__lesson-title" lang="bo">{lesson.title}</span>
                  <span className="recording-ready__length">{lengthOf([lesson], lessonMinutes(lesson))}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {deleted > 0 && (
        <p className="recording-ready__note recording-ready__deleted">
          {intl.formatMessage(messages.someDeleted, { count: deleted })}
        </p>
      )}

      <div className="recording-ready__footer">
        <p className="recording-ready__note">{intl.formatMessage(messages.editThere)}</p>
        <div className="recording-ready__actions">
          <Button variant="outline-primary" iconBefore={Add} onClick={onAddAnother}>
            {intl.formatMessage(messages.addAnother)}
          </Button>
          <Button variant="primary" href={firstAdded ? `${outline}?show=${encodeURIComponent(firstAdded)}` : outline}>
            {intl.formatMessage(messages.openOutline)}
          </Button>
        </div>
      </div>
    </section>
  );
};

export default CourseReadyScreen;
