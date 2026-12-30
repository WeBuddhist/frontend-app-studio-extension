import { getConfig } from '@edx/frontend-platform';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Helmet } from 'react-helmet';

import type { Job } from './data/api';
import messages from './messages';
import { RUNNING_STATUSES, currentStep } from './steps';
import { STEP_NAMES } from './ToolSteps';

/**
 * How the recording is doing, in the browser tab's title: an author who works on something else meanwhile sees there
 * how far it is, and when it is their turn.
 */
const TabTitle = ({ job }: { job: Job }) => {
  const intl = useIntl();
  const key = currentStep(job);
  const step = key ? intl.formatMessage(STEP_NAMES[key]) : '';
  const percent = Math.round(job.progress);

  let status = intl.formatMessage(messages.tabYourTurn, { step });
  if (job.status === 'failed') {
    status = intl.formatMessage(messages.tabStopped);
  } else if (job.status === 'course_ready') {
    status = intl.formatMessage(messages.tabReady);
  } else if (job.status === 'queued') {
    status = intl.formatMessage(messages.tabWaiting);
  } else if (RUNNING_STATUSES.includes(job.status)) {
    // No "100%": the last part comes after the last percentage (ProgressScreen).
    status = percent > 0 && percent < 100 ? intl.formatMessage(messages.tabProgress, { percent, step }) : step;
  }

  return (
    // Not deferred: Helmet would wait for the next frame, and a tab in the background has none.
    <Helmet defer={false}>
      <title>{intl.formatMessage(messages.tabTitle, { status, siteName: getConfig().SITE_NAME })}</title>
    </Helmet>
  );
};

export default TabTitle;
