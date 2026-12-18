import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { getConfig } from '@edx/frontend-platform';
import { useIntl } from '@edx/frontend-platform/i18n';
import {
  Alert, Button, Form, Icon,
} from '@openedx/paragon';
import { Error as ErrorIcon, Groups, Person } from '@openedx/paragon/icons';

import ChoiceCards from '../ChoiceCards';
import {
  apiErrorMessage, createJob, reuseRecording, startJob, startOver, uploadFile,
} from '../data/api';
import type {
  Job, PrayerTextSummary, PrayerUpload, RecordingDetails, TeacherLanguage,
} from '../data/api';
import { checkFile, contentTypeOf, formatLimit } from '../data/files';
import FormRow from './FormRow';
import messages from './messages';
import NotStartedPanel from './NotStartedPanel';
import PrayerTexts, { PRAYER_ERROR_ID } from './PrayerTexts';
import RecordingSlot, { FILE_INPUT_ID } from './RecordingSlot';
import UploadingPanel from './UploadingPanel';

type Speakers = '' | 'one' | 'many';
type Field = 'file' | 'teacher' | 'speakers' | 'language' | 'year' | 'consent';
type Phase = 'form' | 'uploading' | 'starting';

/** Each question's control, in the order they are on the page: the first one with a problem gets the focus. */
const CONTROLS: [Field, string][] = [
  ['file', FILE_INPUT_ID],
  ['speakers', 'recording-speakers-one'],
  ['teacher', 'recording-teacher'],
  ['language', 'recording-language-bo'],
  ['year', 'recording-year'],
  ['consent', 'recording-consent'],
];

interface UploadScreenProps {
  courseId: string;
  /** Studio's upload limit, in MB. */
  maxUploadMb: number;
  /** Called with the queued job once the recording is uploaded and processing has started. */
  onStarted: (job: Job) => void;
  /** Called when the author answers how many people speak, so the step bar can show the right steps. */
  onSpeakersChange?: (multipleSpeakers: boolean) => void;
  /** A job the author started over: the form starts with its details, and its recording if it was kept. */
  previous?: Job | null;
  /** Called with the started-over job once its kept recording is deleted, to use a different one. */
  onPreviousChange?: (job: Job) => void;
}

const courseYear = (year: string): boolean => {
  const number = Number(year);
  return Number.isInteger(number) && number >= 1900 && number <= 2100;
};

/**
 * Step 1 of the tool: pick the recording, then say who speaks and in which language, then upload it
 * straight to S3 and start processing. One thing at a time: the questions come once there is a recording.
 */
const UploadScreen = ({
  courseId, maxUploadMb, onStarted, onSpeakersChange, previous = null, onPreviousChange,
}: UploadScreenProps) => {
  const intl = useIntl();
  const submitProblem = useRef<HTMLDivElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const upload = useRef<AbortController | null>(null);
  const before = previous?.details;
  // The recording of the started-over job, still in S3: used again without uploading it.
  const keptRecording = previous?.recordingKept ? previous : null;

  const [file, setFile] = useState<File | null>(null);
  const [teacher, setTeacher] = useState(before?.teacher ?? '');
  const speakersBefore: Speakers = before?.multipleSpeakers ? 'many' : 'one';
  const [speakers, setSpeakers] = useState<Speakers>(before ? speakersBefore : '');
  const [language, setLanguage] = useState<'' | TeacherLanguage>(before?.teacherLanguage ?? '');
  const [translatorLanguage, setTranslatorLanguage] = useState(before?.translatorLanguage ?? '');
  const [text, setText] = useState(before?.text ?? '');
  const [place, setPlace] = useState(before?.place ?? '');
  const [year, setYear] = useState(before?.year ? String(before.year) : '');
  // Permission was already given for a kept recording.
  const [consent, setConsent] = useState(Boolean(keptRecording));
  // Prayer texts: new files, and those of the started-over job (kept unless the author removes them).
  const [prayerFiles, setPrayerFiles] = useState<File[]>([]);
  const [keptPrayers, setKeptPrayers] = useState<PrayerTextSummary[]>(previous?.prayerTexts ?? []);
  const [prayerError, setPrayerError] = useState('');
  const [discarding, setDiscarding] = useState(false);

  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [submitError, setSubmitError] = useState('');
  // The upload itself stopped, so the same again may well work: offered right in the message.
  const [stopped, setStopped] = useState(false);
  const [phase, setPhase] = useState<Phase>('form');
  const [progress, setProgress] = useState(0);
  // What has just come onto the page because of what the author did, so that it comes in with a little motion.
  // Not what was there when the form opened, or opened again after an upload that stopped.
  const [arriving, setArriving] = useState<'' | 'questions' | 'others'>('');
  // The job whose recording is in S3 but could not be started (e.g. Redis was down): trying again only
  // starts it, instead of uploading the whole recording again.
  const [uploaded, setUploaded] = useState<Job | null>(null);
  const maxSize = formatLimit(maxUploadMb);

  // The step bar follows the details filled in from last time.
  useEffect(() => {
    if (before) { onSpeakersChange?.(before.multipleSpeakers); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving the page mid-upload loses the upload, so the browser asks first.
  useEffect(() => {
    if (phase === 'form') { return undefined; }
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [phase]);

  // A file dropped beside the drop areas would open in the browser's tab, and everything filled in be lost.
  useEffect(() => {
    const ignore = (event: Event) => event.preventDefault();
    window.addEventListener('dragover', ignore);
    window.addEventListener('drop', ignore);
    return () => {
      window.removeEventListener('dragover', ignore);
      window.removeEventListener('drop', ignore);
    };
  }, []);

  // Where the author goes on from: what went wrong, which may be far from the button they pressed; or, back from a
  // cancelled upload, that button.
  const sent = useRef(false);
  useEffect(() => {
    if (phase !== 'form') {
      sent.current = true;
      return;
    }
    if (submitError) {
      submitProblem.current?.focus();
    } else if (sent.current) {
      (document.getElementById(PRAYER_ERROR_ID) ?? submitButton.current)?.focus();
    }
    sent.current = false;
  }, [phase, submitError]);

  const clearError = (field: Field) => setErrors(({ [field]: _removed, ...rest }) => rest);

  const fileError = (candidate: File): string | undefined => {
    const problem = checkFile(candidate, maxUploadMb);
    const { name: filename } = candidate;
    if (problem === 'type') { return intl.formatMessage(messages.errorFileType, { filename }); }
    if (problem === 'size') { return intl.formatMessage(messages.errorFileSize, { filename, maxSize }); }
    return undefined;
  };

  const chooseFile = (candidate: File | undefined) => {
    if (!candidate) { return; }
    const problem = fileError(candidate);
    // A file that can't be used doesn't take the place of one that can.
    if (!problem) {
      if (!file && !previous) { setArriving('questions'); }
      setFile(candidate);
    }
    setErrors((current) => ({ ...current, file: problem }));
  };

  const yearError = () => (!year || courseYear(year) ? undefined : intl.formatMessage(messages.errorYear));

  const validate = (): boolean => {
    // A kept recording needs no file.
    const missingFile = keptRecording ? undefined : intl.formatMessage(messages.errorFileMissing);
    const found: Partial<Record<Field, string>> = {
      file: file ? fileError(file) : missingFile,
      teacher: teacher.trim() ? undefined : intl.formatMessage(messages.errorTeacher),
      speakers: speakers ? undefined : intl.formatMessage(messages.errorSpeakers),
      language: language ? undefined : intl.formatMessage(messages.errorLanguage),
      year: yearError(),
      consent: consent ? undefined : intl.formatMessage(messages.errorConsent),
    };
    const remaining = Object.fromEntries(Object.entries(found).filter(([, message]) => message));
    setErrors(remaining);
    const firstProblem = CONTROLS.find(([field]) => field in remaining);
    if (!firstProblem) { return true; }
    const control = document.getElementById(firstProblem[1]);
    control?.focus({ preventScroll: true });
    control?.scrollIntoView?.({ block: 'center' });
    return false;
  };

  const details = (): RecordingDetails => ({
    teacher: teacher.trim(),
    multipleSpeakers: speakers === 'many',
    teacherLanguage: language as TeacherLanguage,
    translatorLanguage: speakers === 'many' ? translatorLanguage.trim() : undefined,
    text: text.trim() || undefined,
    place: place.trim() || undefined,
    year: year ? Number(year) : undefined,
  });

  // Only chanting the author tags can be matched, and there are no tags with one speaker.
  const prayers = (): PrayerUpload | undefined => (
    speakers === 'many' && (prayerFiles.length || keptPrayers.length)
      ? { files: prayerFiles, keep: keptPrayers.map((prayer) => prayer.id) }
      : undefined
  );

  // Studio's answer to a request that failed: a problem with a prayer file is shown next to the prayer texts.
  const showError = (error: unknown) => {
    const message = apiErrorMessage(error, intl.formatMessage(messages.errorGeneric));
    const data = (error as { response?: { data?: { field?: string } } })?.response?.data;
    if (data && typeof data === 'object' && data.field === 'prayer_files') {
      setPrayerError(message);
    } else {
      setSubmitError(message);
    }
  };

  // Start again with the kept recording: nothing to upload.
  const startWithKeptRecording = async (kept: Job) => {
    setPhase('starting');
    try {
      onStarted(await reuseRecording(kept.id, details(), prayers()));
    } catch (error) {
      showError(error);
      setPhase('form');
    }
  };

  // Delete the kept recording, to upload a different one.
  const discardKeptRecording = async (kept: Job) => {
    setDiscarding(true);
    setSubmitError('');
    try {
      onPreviousChange?.(await startOver(kept.id, false));
    } catch (error) {
      setSubmitError(apiErrorMessage(error, intl.formatMessage(messages.errorGeneric)));
    }
    setDiscarding(false);
  };

  const start = async (job: Job) => {
    setPhase('starting');
    try {
      onStarted(await startJob(job.id));
    } catch (error) {
      setUploaded(job);
      setSubmitError(apiErrorMessage(error, intl.formatMessage(messages.errorGeneric)));
      setPhase('form');
    }
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError('');
    setStopped(false);
    setPrayerError('');
    if (!validate()) { return; }
    setArriving('');
    if (keptRecording) {
      await startWithKeptRecording(keptRecording);
      return;
    }
    if (!file) { return; }

    const controller = new AbortController();
    upload.current = controller;
    setPhase('uploading');
    setProgress(0);
    let created;
    try {
      created = await createJob({
        courseId,
        file,
        contentType: contentTypeOf(file),
        details: details(),
        prayers: prayers(),
      });
    } catch (error) {
      if (controller.signal.aborted) { return; }
      showError(error);
      setPhase('form');
      return;
    }
    // Cancelled before it began: the job stays "uploading", which Studio lets a new one replace.
    if (controller.signal.aborted) { return; }

    try {
      await uploadFile(created.upload, file, setProgress, controller.signal);
    } catch {
      if (controller.signal.aborted) { return; }
      setStopped(true);
      setSubmitError(intl.formatMessage(messages.errorUpload));
      setPhase('form');
      return;
    }

    await start(created.job);
  };

  const cancelUpload = () => {
    upload.current?.abort();
    setPhase('form');
  };

  const courseUrl = `${getConfig().STUDIO_BASE_URL}/course/${courseId}`;

  if (phase !== 'form') {
    return (
      <UploadingPanel
        filename={keptRecording?.originalFilename ?? file?.name ?? ''}
        size={file?.size ?? 0}
        percent={progress}
        starting={phase === 'starting'}
        onCancel={cancelUpload}
      />
    );
  }

  if (uploaded) {
    return (
      <NotStartedPanel
        filename={file?.name ?? ''}
        reason={submitError}
        courseUrl={courseUrl}
        onRetry={() => start(uploaded)}
      />
    );
  }

  // After starting over the details are there already, to be corrected, also before there is a recording.
  const asking = Boolean(file || previous);
  const feedback = (field: Field) => errors[field] && (
    <Form.Control.Feedback type="invalid" icon={<Icon src={ErrorIcon} className="recording-upload__error-icon" />}>
      {errors[field]}
    </Form.Control.Feedback>
  );

  return (
    <Form className="recording-upload" onSubmit={onSubmit} noValidate>
      <div className="recording-upload__intro">
        <h2 className="recording-upload__title">{intl.formatMessage(messages.title)}</h2>
        <p className="recording-upload__lead">{intl.formatMessage(messages.intro)}</p>
      </div>
      {submitError && (
        <div ref={submitProblem} tabIndex={-1} className="recording-upload__problem">
          <Alert variant="danger" className="mb-0">
            <div className="recording-upload__problem-text">
              <span>{submitError}</span>
              {stopped && (
                <Button type="submit" variant="outline-primary" size="sm">{intl.formatMessage(messages.tryAgain)}</Button>
              )}
            </div>
          </Alert>
        </div>
      )}
      {previous && (
        <p className="recording-upload__again" role="status">
          {intl.formatMessage(keptRecording ? messages.startedOverKept : messages.startedOver)}
        </p>
      )}

      <RecordingSlot
        file={file}
        kept={keptRecording}
        alone={!asking}
        arriving={arriving === 'questions'}
        maxSize={maxSize}
        error={errors.file}
        discarding={discarding}
        onChoose={chooseFile}
        onDiscardKept={discardKeptRecording}
      />

      {asking && (
        <div
          className={`recording-upload__questions${arriving === 'questions' ? ' recording-upload__questions--arriving' : ''}`}
        >
          <FormRow
            id="recording-speakers-heading"
            title={intl.formatMessage(messages.speakersLabel)}
            help={intl.formatMessage(messages.speakersHelp)}
          >
            <ChoiceCards<'one' | 'many'>
              name="recording-speakers"
              labelledBy="recording-speakers-heading"
              choices={[
                {
                  value: 'one',
                  icon: Person,
                  label: intl.formatMessage(messages.oneSpeaker),
                  help: intl.formatMessage(messages.oneSpeakerHelp),
                },
                {
                  value: 'many',
                  icon: Groups,
                  label: intl.formatMessage(messages.multipleSpeakers),
                  help: intl.formatMessage(messages.multipleSpeakersHelp),
                },
              ]}
              value={speakers}
              onChange={(answer) => {
                setSpeakers(answer);
                setArriving(answer === 'many' ? 'others' : '');
                onSpeakersChange?.(answer === 'many');
                clearError('speakers');
              }}
              error={feedback('speakers')}
            />
          </FormRow>

          <FormRow id="recording-teacher-heading" title={intl.formatMessage(messages.teacherHeading)}>
            <Form.Group controlId="recording-teacher" isInvalid={!!errors.teacher}>
              <Form.Label>{intl.formatMessage(messages.teacherLabel)}</Form.Label>
              <Form.Control
                value={teacher}
                onChange={(event: ChangeEvent<HTMLInputElement>) => { setTeacher(event.target.value); clearError('teacher'); }}
              />
              {feedback('teacher')}
            </Form.Group>
            <div>
              <p id="recording-language-label" className="recording-upload__label">
                {intl.formatMessage(messages.teacherLanguageLabel)}
              </p>
              <ChoiceCards<TeacherLanguage>
                name="recording-language"
                labelledBy="recording-language-label"
                choices={[
                  { value: 'bo', label: intl.formatMessage(messages.languageTibetan) },
                  { value: 'en', label: intl.formatMessage(messages.languageEnglish) },
                ]}
                value={language}
                onChange={(answer) => { setLanguage(answer); clearError('language'); }}
                note={intl.formatMessage(messages.teacherLanguageHelp)}
                error={feedback('language')}
              />
            </div>
            {speakers === 'many' && (
              <Form.Group
                controlId="recording-translator-language"
                className={arriving === 'others' ? 'recording-upload__added' : undefined}
              >
                <Form.Label>
                  {intl.formatMessage(messages.translatorLanguageLabel)}{' '}
                  <span className="recording-upload__optional">{intl.formatMessage(messages.optional)}</span>
                </Form.Label>
                <Form.Control
                  value={translatorLanguage}
                  placeholder={intl.formatMessage(messages.translatorLanguagePlaceholder)}
                  onChange={(event: ChangeEvent<HTMLInputElement>) => setTranslatorLanguage(event.target.value)}
                />
                <Form.Text>{intl.formatMessage(messages.translatorLanguageHelp)}</Form.Text>
              </Form.Group>
            )}
          </FormRow>

          {speakers === 'many' && (
            <PrayerTexts
              files={prayerFiles}
              kept={keptPrayers}
              onFilesChange={setPrayerFiles}
              onKeptChange={setKeptPrayers}
              error={prayerError}
              onError={setPrayerError}
              arriving={arriving === 'others'}
            />
          )}

          <FormRow
            id="recording-more-heading"
            title={intl.formatMessage(messages.moreHeading)}
            help={intl.formatMessage(messages.moreHelp)}
            optional
          >
            <div className="recording-upload__line">
              <Form.Group controlId="recording-text">
                <Form.Label>{intl.formatMessage(messages.textLabel)}</Form.Label>
                <Form.Control
                  value={text}
                  onChange={(event: ChangeEvent<HTMLInputElement>) => setText(event.target.value)}
                />
              </Form.Group>
              <Form.Group controlId="recording-place">
                <Form.Label>{intl.formatMessage(messages.placeLabel)}</Form.Label>
                <Form.Control
                  value={place}
                  onChange={(event: ChangeEvent<HTMLInputElement>) => setPlace(event.target.value)}
                />
              </Form.Group>
              <Form.Group controlId="recording-year" isInvalid={!!errors.year}>
                <Form.Label>{intl.formatMessage(messages.yearLabel)}</Form.Label>
                <Form.Control
                  value={year}
                  inputMode="numeric"
                  maxLength={4}
                  onChange={(event: ChangeEvent<HTMLInputElement>) => { setYear(event.target.value); clearError('year'); }}
                  // Said once the author has typed it and moves on, not only at the end.
                  onBlur={() => setErrors((current) => ({ ...current, year: yearError() }))}
                />
                {feedback('year')}
              </Form.Group>
            </div>
          </FormRow>

          <FormRow id="recording-consent-heading" title={intl.formatMessage(messages.consentHeading)}>
            <Form.Group isInvalid={!!errors.consent}>
              <Form.Checkbox
                id="recording-consent"
                checked={consent}
                onChange={(event: ChangeEvent<HTMLInputElement>) => { setConsent(event.target.checked); clearError('consent'); }}
              >
                {intl.formatMessage(messages.consentLabel)}
              </Form.Checkbox>
              {feedback('consent')}
            </Form.Group>
          </FormRow>
        </div>
      )}

      <div className="recording-upload__actions">
        <p className="recording-upload__note">
          {intl.formatMessage(asking ? messages.backgroundNote : messages.nextUp)}
        </p>
        <Button variant="tertiary" href={courseUrl}>{intl.formatMessage(messages.cancel)}</Button>
        {asking && (
          <Button type="submit" variant="primary" ref={submitButton} disabled={discarding}>
            {intl.formatMessage(keptRecording ? messages.submitKept : messages.submit)}
          </Button>
        )}
      </div>
    </Form>
  );
};

export default UploadScreen;
