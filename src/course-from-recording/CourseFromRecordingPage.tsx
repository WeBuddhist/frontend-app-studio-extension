import { useEffect, useRef, useState } from 'react';
import { useIntl } from '@edx/frontend-platform/i18n';
import {
  Alert, Container, Icon, Spinner,
} from '@openedx/paragon';
import { DeleteSweep, GraphicEq } from '@openedx/paragon/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useSearchParams } from 'react-router-dom';

import { useCourseHeader } from '../course-header';
import { apiErrorMessage, getLatestJob } from './data/api';
import type { Job, LatestJob } from './data/api';
import { allSectionsDeleted } from './data/draft';
import FailedScreen from './failed/FailedScreen';
import messages from './messages';
import MoreMenu from './MoreMenu';
import ProgressScreen from './progress/ProgressScreen';
import StartOverScreen from './start-over/StartOverScreen';
import type { RecordingChoice } from './start-over/StartOverScreen';
import startOverMessages from './start-over/messages';
import CourseReadyScreen from './course-ready/CourseReadyScreen';
import ShapeCourseScreen from './shape-course/ShapeCourseScreen';
import type { SaveHandoff } from './shape-course/ShapeCourseScreen';
import {
  FREE_STATUSES, RUNNING_STATUSES, currentStep, stepsFor,
} from './steps';
import TabTitle from './TabTitle';
import TagVoicesScreen from './tag-voices/TagVoicesScreen';
import TranscriptScreen from './transcript/TranscriptScreen';
import ToolSteps from './ToolSteps';
import UploadScreen from './upload/UploadScreen';

const POLL_MILLISECONDS = 5000;
// With the tab in the background, only its title shows how it goes (TabTitle).
const HIDDEN_POLL_MILLISECONDS = 15000;
/** Under the steps: where a screen puts what goes beside it (ShapeCourseScreen's outline). */
export const ASIDE_ID = 'course-from-recording-aside';
// While SherabAI writes subsections again (combined or split): a little more often, as the author is waiting.
const COMBINE_POLL_MILLISECONDS = 3000;

/**
 * The course-from-recording tool: turns a teaching recording into this course's outline.
 * One route for the whole tool, its course named in Studio's header. Under the tool's name the steps run down the left;
 * beside it, each step has its own screen, and the page opens the one the course's latest job has reached.
 */
const CourseFromRecordingPage = () => {
  const intl = useIntl();
  const { courseId = '' } = useParams<{ courseId: string }>();
  const queryClient = useQueryClient();
  const jobKey = ['course-from-recording', 'latest-job', courseId];
  const latestJob = useQuery({
    queryKey: jobKey,
    queryFn: () => getLatestJob(courseId),
    // Ask Studio again every few seconds while the service is working, and stop once it no longer is.
    refetchInterval: (query) => {
      const polled = query.state.data?.job;
      if (!polled) { return false; }
      if (RUNNING_STATUSES.includes(polled.status)) {
        return document.hidden ? HIDDEN_POLL_MILLISECONDS : POLL_MILLISECONDS;
      }
      return polled.status === 'course_draft_ready' && polled.lessonRewrite?.state === 'writing'
        ? COMBINE_POLL_MILLISECONDS : false;
    },
    // Also while the author is on another tab, so this one's title can say when it is their turn.
    refetchIntervalInBackground: true,
  });
  // The start over confirmation is open, with this recording choice selected first.
  const [confirmStartOver, setConfirmStartOver] = useState<RecordingChoice | null>(null);
  // Adding another recording to the course: from "Course ready", or from Studio's link (?add=1).
  const [searchParams, setSearchParams] = useSearchParams();
  const [addingAnother, setAddingAnother] = useState(searchParams.get('add') === '1');
  useEffect(() => {
    // Read once: a reload later shows the course's latest job again.
    if (searchParams.has('add')) {
      setSearchParams({}, { replace: true });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // On the upload screen, the step bar follows the author's answer to "How many people speak?".
  const [uploadMultipleSpeakers, setUploadMultipleSpeakers] = useState(false);
  // A screen's answer from Studio is the newest state of the job. A refetch still under way (e.g. after the
  // window got focus) started earlier, so it is dropped rather than allowed to land after this and undo it.
  const updateLatest = (update: (latest: LatestJob | undefined) => LatestJob | undefined) => {
    queryClient.cancelQueries({ queryKey: jobKey });
    queryClient.setQueryData<LatestJob>(jobKey, update);
  };
  // The shaping screen's save still under way when it last closed (e.g. for Start over), for the next one to wait for.
  const shapeHandoff = useRef<{ jobId: string; ended: Promise<SaveHandoff> } | null>(null);
  // Changes from the shaping screen, only into the same job: by the time they come, the page may hold a newer one.
  const updateShapedJob = (jobId: string, change: (job: Job) => Partial<Job>) => updateLatest((latest) => (
    latest?.job?.id === jobId ? { ...latest, job: { ...latest.job, ...change(latest.job) } } : latest
  ));
  const showJob = (job: Job) => {
    setConfirmStartOver(null);
    setAddingAnother(false);
    updateLatest((latest) => latest && { ...latest, job });
  };

  const job = latestJob.data?.job ?? null;
  // Studio's link asks for a new recording, but the course's latest one may still be on its way in: then that
  // one is shown, and stays shown as it finishes or fails (not swapped for an empty form). Decided once, on the
  // job as the page first loads it.
  useEffect(() => {
    if (!latestJob.isPending && job && !FREE_STATUSES.includes(job.status)) {
      setAddingAnother(false);
    }
  }, [latestJob.isPending]); // eslint-disable-line react-hooks/exhaustive-deps
  // No job yet, an upload that never finished (its page was closed), or a job the author started over.
  const uploading = !job || job.status === 'uploading' || job.status === 'cancelled';
  // Another recording, once the last one is no longer on its way into the course. Also when the last one's
  // sections have all been deleted from the course since: "Course ready" would show what isn't there.
  const addingNew = (addingAnother || (job !== null && allSectionsDeleted(job)))
    && (!job || FREE_STATUSES.includes(job.status));
  const showUpload = uploading || addingNew;

  let content;
  if (latestJob.isPending) {
    content = <Spinner animation="border" screenReaderText={intl.formatMessage(messages.loading)} />;
  } else if (latestJob.isError) {
    content = (
      <Alert variant="danger">
        {apiErrorMessage(latestJob.error, intl.formatMessage(messages.loadError))}
      </Alert>
    );
  } else if (showUpload || !job) {
    const previous = !addingNew && job?.status === 'cancelled' ? job : null;
    let formKey = 'new';
    if (previous) {
      formKey = `${previous.id}-${previous.recordingKept}`;
    } else if (addingNew) {
      formKey = 'another';
    }
    content = (
      <UploadScreen
        // A new form when the job changes, e.g. once the kept recording is deleted.
        key={formKey}
        courseId={courseId}
        maxUploadMb={latestJob.data.maxUploadMb}
        previous={previous}
        onStarted={showJob}
        onPreviousChange={showJob}
        onSpeakersChange={setUploadMultipleSpeakers}
      />
    );
  } else if (confirmStartOver) {
    content = (
      <StartOverScreen
        job={job}
        initialChoice={confirmStartOver}
        onCancel={() => setConfirmStartOver(null)}
        onStartedOver={showJob}
      />
    );
  } else if (job.status === 'failed') {
    content = <FailedScreen job={job} onRetried={showJob} onUploadAnother={() => setConfirmStartOver('different')} />;
  } else if (RUNNING_STATUSES.includes(job.status)) {
    content = <ProgressScreen job={job} />;
  } else if (job.status === 'needs_speaker_labels') {
    content = <TagVoicesScreen job={job} onTagged={showJob} onSamplesExpired={() => latestJob.refetch()} />;
  } else if (job.status === 'transcript_ready') {
    content = <TranscriptScreen job={job} onLinksExpired={() => latestJob.refetch()} onSuggested={showJob} />;
  } else if (job.status === 'course_draft_ready') {
    content = (
      <ShapeCourseScreen
        key={job.id}
        job={job}
        onLinksExpired={() => latestJob.refetch()}
        onBuilt={showJob}
        onRewriteAsked={showJob}
        // Only into the same job: by the time the screen closes, the page may hold a newer one.
        onDraftChange={(courseDraft, draftRevision, ended) => {
          updateShapedJob(job.id, () => ({ courseDraft, draftRevision }));
          shapeHandoff.current = { jobId: job.id, ended };
          // Once its last save is done, the revision it reached.
          ended.then(({ revision }) => updateShapedJob(job.id, () => ({ draftRevision: revision })));
        }}
        onRewriteApplied={(requestId) => updateShapedJob(job.id, (shaped) => (
          shaped.lessonRewrite?.id === requestId ? { lessonRewrite: { ...shaped.lessonRewrite, state: 'applied' } } : {}
        ))}
        handoff={shapeHandoff.current?.jobId === job.id ? shapeHandoff.current.ended : null}
      />
    );
  } else if (job.status === 'course_ready') {
    content = <CourseReadyScreen job={job} courseId={courseId} onAddAnother={() => setAddingAnother(true)} />;
  } else {
    content = (
      <p className="course-from-recording__placeholder">
        {intl.formatMessage(messages.jobStatus, { status: job.statusLabel })}
      </p>
    );
  }

  const loaded = !latestJob.isPending && !latestJob.isError;
  // The course in Studio's header, as on Studio's course pages: its name once Studio has given it (its id when
  // Studio couldn't read the name).
  useCourseHeader(loaded ? { id: courseId, title: latestJob.data?.courseName || courseId } : null);

  return (
    <Container size="lg" className="course-from-recording">
      {loaded && job && !showUpload && <TabTitle job={job} />}
      <header className="course-from-recording__header">
        <span className="course-from-recording__mark" aria-hidden="true">
          <Icon src={GraphicEq} />
        </span>
        <div className="course-from-recording__heading">
          <h1 className="course-from-recording__title">{intl.formatMessage(messages.title)}</h1>
        </div>
        {/* On every step after the upload: delete what was made so far and begin again. Not once the course is
            written: the next recording is added with "Add another recording". */}
        {loaded && !showUpload && !confirmStartOver && job?.status !== 'course_ready' && (
          <MoreMenu
            id="course-from-recording-more"
            label={intl.formatMessage(messages.moreActions)}
            className="course-from-recording__more"
            items={[{
              label: intl.formatMessage(startOverMessages.startOver),
              description: intl.formatMessage(messages.startOverDescription),
              icon: DeleteSweep,
              danger: true,
              onClick: () => setConfirmStartOver('keep'),
            }]}
          />
        )}
      </header>
      <div className="course-from-recording__body">
        {loaded && (
          // The steps, and under them a place a screen can fill (the course outline, on Shape course).
          <div className="course-from-recording__aside">
            <ToolSteps
              steps={stepsFor(showUpload || !job ? uploadMultipleSpeakers : job.details.multipleSpeakers)}
              current={showUpload ? 'upload' : currentStep(job)}
              finished={!showUpload && job?.status === 'course_ready'}
            />
            <div id={ASIDE_ID} className="course-from-recording__aside-slot" />
          </div>
        )}
        <div className="course-from-recording__screen">{content}</div>
      </div>
    </Container>
  );
};

export default CourseFromRecordingPage;
