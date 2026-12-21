import { camelCaseObject, getConfig, snakeCaseObject } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

// The sherab-custom-plugin course_from_recording app, on the Studio host.
const getApiBaseUrl = () => `${getConfig().STUDIO_BASE_URL}/api/course-from-recording/v1`;

export type JobStatus =
  | 'uploading'
  | 'queued'
  | 'cleaning'
  | 'finding_speakers'
  | 'needs_speaker_labels'
  | 'transcribing'
  | 'transcript_ready'
  | 'suggesting'
  | 'course_draft_ready'
  | 'cutting_audio'
  | 'writing_course'
  | 'course_ready'
  | 'failed'
  | 'cancelled';

export type TeacherLanguage = 'bo' | 'en';

export interface RecordingDetails {
  teacher: string;
  multipleSpeakers: boolean;
  teacherLanguage: TeacherLanguage;
  translatorLanguage?: string;
  text?: string;
  place?: string;
  year?: number;
}

export interface SpeakerGroup {
  group: string;
  minutes: number;
  samples: string[];
}

/**
 * The prayer a chanting line was matched to, from the author's prayer files: ``text`` is the prayer as written
 * for that line, ``score`` 0-1 how well what was heard matched it. A ``weak`` match is for the author to check;
 * the course leaves it out.
 */
export interface TranscriptPrayer {
  name: string;
  text: string;
  score: number;
  weak: boolean;
}

/** One line of the service's 3-transcript/transcript.json. ``text`` is null for a part not written down. */
export interface TranscriptLine {
  start: number;
  end: number;
  speaker: string;
  text: string | null;
  warnings: string[];
  /** Chanting only, when the author uploaded prayer texts and the line matched one of them. */
  prayer?: TranscriptPrayer;
}

/** A prayer text the author uploaded with the recording (the name comes from the file name). */
export interface PrayerTextSummary {
  id: string;
  name: string;
}

/** A practice question of a lesson: ``answer`` is the index of the right option. */
export interface DraftQuestion {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

/**
 * One lesson of the suggested course (a subsection in Studio). ``firstLine``/``lastLine`` are lines of the
 * transcript and ``start``/``end`` seconds of the recording; the author can't change them.
 */
export interface DraftLesson {
  id: string;
  title: string;
  include: boolean;
  firstLine: number;
  lastLine: number;
  start: number;
  end: number;
  minutes: number;
  summary: string;
  keyPoints: string[];
  mcq: DraftQuestion[];
  reflection: string[];
}

export interface DraftSection {
  id: string;
  title: string;
  lessons: DraftLesson[];
}

/** The course the service suggested, as the author last saved it. */
export interface CourseDraft {
  version: number;
  courseTitle: string;
  sections: DraftSection[];
  /**
   * The author's choice: add the recording as one section, titled ``courseTitle``, instead of the suggested
   * sections (which stay in the draft, to switch back to).
   */
  singleSection?: boolean;
}

/** What the course already had when the suggestion was asked for (empty for a new course). */
export interface CourseContext {
  courseName?: string;
  sections?: { title: string; lessons: { title: string; summary: string }[] }[];
}

/**
 * The author's latest request for subsections to be written again by SherabAI: two neighbouring ones combined into
 * one, one split in two, or two with the line between them moved. "writing" while the service writes (the ones it
 * replaces stay as they are meanwhile), "done" once written (``result``, for the page to put in their place),
 * "applied" once the page has them, or "failed" (``error``).
 */
export interface LessonRewrite {
  id: string;
  kind: 'combine' | 'split' | 'move';
  /** The subsections it replaces, in order. */
  lessons: string[];
  /** Those subsections as they were when the author asked. */
  originals: DraftLesson[];
  /** For a split or a move: the transcript line the second subsection starts with. */
  line?: number | null;
  state: 'writing' | 'done' | 'applied' | 'failed';
  error: string;
  result: DraftLesson[] | null;
}

export interface Job {
  id: string;
  courseId: string;
  status: JobStatus;
  statusLabel: string;
  progress: number;
  error: string;
  details: RecordingDetails;
  originalFilename: string;
  fileSize: number;
  durationSeconds: number | null;
  downloads: Record<string, string>;
  speakerGroups: SpeakerGroup[];
  speakerLabels: Record<string, string>;
  /** Minutes already sent for transcription (and paid for). */
  transcribedMinutes: number;
  /** A job the author started over: its recording is still there, to start again without uploading it. */
  recordingKept: boolean;
  /** The author's corrections of the transcript: line number -> text. */
  transcriptEdits: Record<string, string>;
  /** The suggested course, once there is one (an empty object before). */
  courseDraft: Partial<CourseDraft>;
  /** The author has confirmed the teacher reviewed the outline, and asked for the course to be made. */
  courseApproved: boolean;
  /** The sections written into the course. */
  courseSections: string[];
  /**
   * Once the course is written: where each of those sections is in the course outline today (1 for the first),
   * or null for one deleted since. Null before, or when Studio couldn't read the outline.
   */
  sectionNumbers?: (number | null)[] | null;
  /** What the course already had, so the new sections are numbered on from it. */
  courseContext?: CourseContext;
  /** Subsections being written again (combined or split), or the last ones; null when none ever were. */
  lessonRewrite?: LessonRewrite | null;
  /** What SherabAI wrote for the subsections it wrote again (combined, split or moved), to reset one to. */
  rewrittenTexts?: {
    id: string;
    text: Pick<DraftLesson, 'title' | 'summary' | 'keyPoints' | 'mcq' | 'reflection'>;
  }[];
  /** Which save of the draft this is; the page sends it with its next change, so an older copy can't overwrite. */
  draftRevision?: number;
  /** The prayers recited in the recording, from the author's files: the chanting is matched to them. */
  prayerTexts?: PrayerTextSummary[];
  created: string;
  modified: string;
}

export interface UploadTarget {
  method: string;
  url: string;
  headers: Record<string, string>;
}

/** Prayer texts to go with a new job: files to upload, and ids of an earlier job's prayers to keep. */
export interface PrayerUpload {
  files?: File[];
  keep?: string[];
}

export interface NewJob {
  courseId: string;
  file: File;
  contentType: string;
  details: RecordingDetails;
  prayers?: PrayerUpload;
}

/** The largest prayer file and how many (kept and new together) Studio accepts. */
export const PRAYER_LIMITS = { files: 5, megabytes: 5, extensions: ['.txt', '.docx'] };

export interface LatestJob {
  /** The course's latest job, or null if it has none yet. */
  job: Job | null;
  /** The course's name in Studio, or null if Studio couldn't read it. */
  courseName: string | null;
  /** The largest recording Studio accepts (its COURSE_FROM_RECORDING_MAX_UPLOAD_MB setting). */
  maxUploadMb: number;
}

/** The course's latest job, its name, and Studio's upload limit. */
export async function getLatestJob(courseId: string): Promise<LatestJob> {
  const { data } = await getAuthenticatedHttpClient().get(`${getApiBaseUrl()}/jobs/`, {
    params: { course_id: courseId },
  });
  return {
    job: data.job ? camelCaseObject(data.job) : null,
    courseName: data.course_name || null,
    maxUploadMb: data.max_upload_mb,
  };
}

const detailsPayload = (details: RecordingDetails) => ({
  teacher: details.teacher,
  multiple_speakers: details.multipleSpeakers,
  teacher_language: details.teacherLanguage,
  translator_language: details.translatorLanguage,
  text: details.text,
  place: details.place,
  year: details.year,
});

/**
 * POST ``body`` with the prayer texts: kept ones as ``keep_prayers``; with files the request is multipart, the body
 * as JSON in its "data" field and each file as "prayer_files" (Studio reads and checks them before anything else).
 */
const postWithPrayers = (url: string, body: Record<string, unknown>, prayers: PrayerUpload = {}) => {
  const payload = prayers.keep?.length ? { ...body, keep_prayers: prayers.keep } : body;
  if (!prayers.files?.length) {
    return getAuthenticatedHttpClient().post(url, payload);
  }
  const form = new FormData();
  form.append('data', JSON.stringify(payload));
  prayers.files.forEach((prayerFile) => form.append('prayer_files', prayerFile, prayerFile.name));
  return getAuthenticatedHttpClient().post(url, form);
};

/** Create the job; the answer includes a signed link to upload the recording straight to S3. */
export async function createJob({
  courseId, file, contentType, details, prayers,
}: NewJob): Promise<{ job: Job; upload: UploadTarget }> {
  const { data } = await postWithPrayers(`${getApiBaseUrl()}/jobs/`, {
    course_id: courseId,
    filename: file.name,
    content_type: contentType,
    size: file.size,
    consent: true,
    details: detailsPayload(details),
  }, prayers);
  // The upload headers must be sent exactly as signed, so they are not camel-cased.
  return { job: camelCaseObject(data.job), upload: data.upload };
}

/**
 * PUT the file to S3 with a plain request: S3 needs no Open edX login (the link is signed), and an
 * XMLHttpRequest, unlike fetch, reports upload progress. ``onProgress`` gets 0-100; ``signal`` stops it.
 */
export function uploadFile(
  target: UploadTarget,
  file: File,
  onProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(target.method, target.url);
    Object.entries(target.headers).forEach(([name, value]) => request.setRequestHeader(name, value));
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () => (
      request.status >= 200 && request.status < 300
        ? resolve()
        : reject(new Error(`Upload failed with status ${request.status}`))
    );
    request.onerror = () => reject(new Error('Upload failed'));
    // E.g. the computer slept, or a proxy cut the connection: without these the upload would wait forever.
    request.onabort = () => reject(new Error('Upload stopped'));
    request.ontimeout = () => reject(new Error('Upload timed out'));
    signal?.addEventListener('abort', () => request.abort(), { once: true });
    request.send(file);
  });
}

/** Tell Studio the upload is done; it checks the file is in S3 and queues the job. */
export async function startJob(jobId: string): Promise<Job> {
  const { data } = await getAuthenticatedHttpClient().post(`${getApiBaseUrl()}/jobs/${jobId}/start/`);
  return camelCaseObject(data.job);
}

export type SpeakerLabel = 'teacher' | 'translator' | 'chanting' | 'other';

/**
 * Save the author's tag for every voice; Studio puts the job back on the queue. ``sampleLabels`` has a tag for each
 * sample of the voices whose samples the author tagged one by one; ``labels`` still has one tag for every voice.
 */
export async function tagVoices(
  jobId: string,
  labels: Record<string, SpeakerLabel>,
  sampleLabels: Record<string, SpeakerLabel[]> = {},
): Promise<Job> {
  const body = Object.keys(sampleLabels).length ? { labels, sample_labels: sampleLabels } : { labels };
  const { data } = await getAuthenticatedHttpClient().post(`${getApiBaseUrl()}/jobs/${jobId}/speakers/`, body);
  return camelCaseObject(data.job);
}

/** Queue a failed job again; the service continues from the step that failed. */
export async function retryJob(jobId: string): Promise<Job> {
  const { data } = await getAuthenticatedHttpClient().post(`${getApiBaseUrl()}/jobs/${jobId}/retry/`);
  return camelCaseObject(data.job);
}

/**
 * Save the author's correction of one transcript line, or with ``text: null`` undo it.
 * Returns all of the job's corrections.
 */
export async function saveTranscriptEdit(
  jobId: string,
  line: number,
  text: string | null,
): Promise<Record<string, string>> {
  const { data } = await getAuthenticatedHttpClient().post(`${getApiBaseUrl()}/jobs/${jobId}/transcript-edits/`, {
    line, text,
  });
  return data.transcript_edits;
}

/**
 * Stop the job and delete everything made from the recording so far. With ``keepRecording`` the
 * recording itself stays, to start again without uploading it; otherwise it is deleted too.
 */
export async function startOver(jobId: string, keepRecording: boolean): Promise<Job> {
  const { data } = await getAuthenticatedHttpClient().post(`${getApiBaseUrl()}/jobs/${jobId}/start-over/`, {
    keep_recording: keepRecording,
  });
  return camelCaseObject(data.job);
}

/** Start a new job with the recording a started-over job kept; it is queued straight away. */
export async function reuseRecording(jobId: string, details: RecordingDetails, prayers?: PrayerUpload): Promise<Job> {
  const { data } = await postWithPrayers(`${getApiBaseUrl()}/jobs/${jobId}/reuse-recording/`, {
    consent: true,
    details: detailsPayload(details),
  }, prayers);
  return camelCaseObject(data.job);
}

/** Once the transcript reads well: the service suggests a course from it. */
export async function suggestCourse(jobId: string): Promise<Job> {
  const { data } = await getAuthenticatedHttpClient().post(`${getApiBaseUrl()}/jobs/${jobId}/suggest/`);
  return camelCaseObject(data.job);
}

/**
 * Save the author's changes to the suggested course (the whole draft). ``revision``: the save the page's copy
 * follows; Studio refuses (409, ``stale``) a copy older than its latest. Returns the draft as saved and its revision.
 */
export async function saveCourseDraft(
  jobId: string,
  draft: CourseDraft,
  revision?: number,
): Promise<{ courseDraft: CourseDraft; draftRevision: number }> {
  const { data } = await getAuthenticatedHttpClient().put(
    `${getApiBaseUrl()}/jobs/${jobId}/course-draft/`,
    { ...snakeCaseObject(draft), revision },
  );
  return { courseDraft: camelCaseObject(data.course_draft), draftRevision: data.draft_revision };
}

/**
 * Ask SherabAI to write two neighbouring subsections of a section (``lessons``, in order) as one. ``draft`` is the
 * author's latest, saved with the request. Returns the job, whose ``lessonRewrite`` is "writing".
 */
export async function combineLessons(
  jobId: string,
  lessons: [string, string],
  draft: CourseDraft,
  revision?: number,
): Promise<Job> {
  const { data } = await getAuthenticatedHttpClient().post(`${getApiBaseUrl()}/jobs/${jobId}/combine/`, {
    lessons,
    course_draft: snakeCaseObject(draft),
    revision,
  });
  return camelCaseObject(data.job);
}

/**
 * Ask SherabAI to write a subsection again as two, the second starting with transcript line ``line``. ``draft`` is
 * the author's latest, saved with the request. Returns the job, whose ``lessonRewrite`` is "writing".
 */
export async function splitLesson(
  jobId: string,
  lesson: string,
  line: number,
  draft: CourseDraft,
  revision?: number,
): Promise<Job> {
  const { data } = await getAuthenticatedHttpClient().post(`${getApiBaseUrl()}/jobs/${jobId}/split/`, {
    lesson,
    line,
    course_draft: snakeCaseObject(draft),
    revision,
  });
  return camelCaseObject(data.job);
}

/**
 * Ask SherabAI to write a subsection and the next one again with the line between them moved, so the next starts at
 * transcript line ``line``. ``draft`` is the author's latest, saved with the request. Returns the job, whose
 * ``lessonRewrite`` is "writing".
 */
export async function moveLine(
  jobId: string,
  lesson: string,
  line: number,
  draft: CourseDraft,
  revision?: number,
): Promise<Job> {
  const { data } = await getAuthenticatedHttpClient().post(`${getApiBaseUrl()}/jobs/${jobId}/move-line/`, {
    lesson,
    line,
    course_draft: snakeCaseObject(draft),
    revision,
  });
  return camelCaseObject(data.job);
}

/** The page has put the subsections SherabAI wrote (request ``requestId``) in its draft: they are the page's now. */
export async function markRewriteSeen(jobId: string, requestId: string): Promise<void> {
  await getAuthenticatedHttpClient().post(`${getApiBaseUrl()}/jobs/${jobId}/rewrite-seen/`, { id: requestId });
}

/** The teacher has reviewed the outline: cut the lesson audio and add the course to Studio as a draft. */
export async function buildCourse(jobId: string): Promise<Job> {
  const { data } = await getAuthenticatedHttpClient().post(`${getApiBaseUrl()}/jobs/${jobId}/build/`, {
    approved: true,
  });
  return camelCaseObject(data.job);
}

/**
 * The message to show for a failed API call: Studio's own ``error``, or the first field error
 * (e.g. ``{"details": {"teacher_language": ["..."]}}``), or ``fallback``. Only a JSON answer counts:
 * a text one is an error page (e.g. a proxy's "502 Bad Gateway" HTML), not a message for the author.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (!data || typeof data !== 'object') { return fallback; }
  // Depth first, skipping the empty ``{}`` Django REST framework puts in a list for each item that was fine,
  // e.g. ``{"sections": [{}, {"lessons": [{"summary": ["..."]}]}]}``.
  const first = (value: unknown): string | undefined => {
    if (typeof value === 'string') { return value; }
    if (!value || typeof value !== 'object') { return undefined; }
    return (Array.isArray(value) ? value : Object.values(value)).map(first).find(Boolean);
  };
  if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
    return data.error;
  }
  return first(data) ?? fallback;
}
