import { defineMessages } from '@edx/frontend-platform/i18n';

const messages = defineMessages({
  queuedTitle: {
    id: 'studio-extension.courseFromRecording.progress.queuedTitle',
    defaultMessage: 'Waiting for its turn',
    description: 'Title while the recording waits in the queue.',
  },
  queuedIntro: {
    id: 'studio-extension.courseFromRecording.progress.queuedIntro',
    defaultMessage: 'Recordings are processed one at a time. Yours starts as soon as the one before it has finished.',
    description: 'Explains the queue.',
  },
  findSpeakersTitle: {
    id: 'studio-extension.courseFromRecording.progress.findSpeakersTitle',
    defaultMessage: 'Finding who is speaking',
    description: 'Title while the voices are being found.',
  },
  cleanTitle: {
    id: 'studio-extension.courseFromRecording.progress.cleanTitle',
    defaultMessage: 'Cleaning the audio',
    description: 'Title while background noise is being removed.',
  },
  transcribeTitle: {
    id: 'studio-extension.courseFromRecording.progress.transcribeTitle',
    defaultMessage: 'Writing down the teaching',
    description: 'Title while the teacher is being transcribed.',
  },
  suggestTitle: {
    id: 'studio-extension.courseFromRecording.progress.suggestTitle',
    defaultMessage: 'Suggesting a course',
    description: 'Title while a course is suggested from the transcript.',
  },
  buildTitle: {
    id: 'studio-extension.courseFromRecording.progress.buildTitle',
    defaultMessage: 'Building your draft course',
    description: 'Title while the subsection audio is cut and the course is added to Studio.',
  },
  recordingWithLength: {
    id: 'studio-extension.courseFromRecording.progress.recordingWithLength',
    defaultMessage: '{filename} · {minutes} min',
    description: 'The recording being processed and its length.',
  },
  starting: {
    id: 'studio-extension.courseFromRecording.progress.starting',
    defaultMessage: 'Starting…',
    description: 'Shown next to the progress bar before the first progress arrives.',
  },
  percent: {
    id: 'studio-extension.courseFromRecording.progress.percent',
    defaultMessage: '{percent}%',
    description: 'How far the current stage is.',
  },
  closeTab: {
    id: 'studio-extension.courseFromRecording.progress.closeTab',
    defaultMessage: 'This keeps going after you close the tab. Long recordings can take a while; come back any time.',
    description: 'Explains that processing continues without the page open.',
  },
  stagePrepare: {
    id: 'studio-extension.courseFromRecording.progress.stagePrepare',
    defaultMessage: 'Getting the recording ready',
    description: 'First part of a step: downloading and reading the uploaded recording.',
  },
  stageListenVoices: {
    id: 'studio-extension.courseFromRecording.progress.stageListenVoices',
    defaultMessage: 'Listening for different voices',
    description: 'Part of finding who is speaking.',
  },
  stageGroupVoices: {
    id: 'studio-extension.courseFromRecording.progress.stageGroupVoices',
    defaultMessage: 'Grouping the voices',
    description: 'Part of finding who is speaking.',
  },
  stageVoiceSamples: {
    id: 'studio-extension.courseFromRecording.progress.stageVoiceSamples',
    defaultMessage: 'Cutting a short sample of each voice',
    description: 'Part of finding who is speaking.',
  },
  stageLearnNoise: {
    id: 'studio-extension.courseFromRecording.progress.stageLearnNoise',
    defaultMessage: 'Learning the background noise',
    description: 'Part of cleaning the audio.',
  },
  stageRemoveNoise: {
    id: 'studio-extension.courseFromRecording.progress.stageRemoveNoise',
    defaultMessage: 'Removing hum and static',
    description: 'Part of cleaning the audio.',
  },
  stageTeacherParts: {
    id: 'studio-extension.courseFromRecording.progress.stageTeacherParts',
    defaultMessage: 'Picking out the teacher’s parts',
    description: 'Part of transcribing, for recordings with more than one speaker.',
  },
  stageTranscribe: {
    id: 'studio-extension.courseFromRecording.progress.stageTranscribe',
    defaultMessage: 'Transcribing the teaching',
    description: 'Part of transcribing.',
  },
  stageTopicBreaks: {
    id: 'studio-extension.courseFromRecording.progress.stageTopicBreaks',
    defaultMessage: 'Reading the teaching and finding its natural topic breaks',
    description: 'Part of suggesting a course: where one subsection ends and the next begins.',
  },
  stageDraftLessons: {
    id: 'studio-extension.courseFromRecording.progress.stageDraftLessons',
    defaultMessage: 'Writing each subsection’s content and questions',
    description: 'Part of suggesting a course.',
  },
  stageCutAudio: {
    id: 'studio-extension.courseFromRecording.progress.stageCutAudio',
    defaultMessage: 'Cutting each subsection’s audio',
    description: 'Part of building the course: the chanting, Tibetan and translator tracks of each subsection.',
  },
  stageWriteCourse: {
    id: 'studio-extension.courseFromRecording.progress.stageWriteCourse',
    defaultMessage: 'Adding it to Studio as a draft',
    description: 'Part of building the course: writing the sections and subsections into the course.',
  },
  stageSpelling: {
    id: 'studio-extension.courseFromRecording.progress.stageSpelling',
    defaultMessage: 'Checking Tibetan spellings',
    description: 'Part of transcribing Tibetan recordings.',
  },
  stageTeacherAndChantingParts: {
    id: 'studio-extension.courseFromRecording.progress.stageTeacherAndChantingParts',
    defaultMessage: 'Picking out the teacher’s parts and the chanting',
    description: 'Part of transcribing, when the author uploaded prayer texts.',
  },
  stageTranscribeWithChanting: {
    id: 'studio-extension.courseFromRecording.progress.stageTranscribeWithChanting',
    defaultMessage: 'Transcribing the teaching and the chanting',
    description: 'Part of transcribing, when the author uploaded prayer texts.',
  },
  stageMatchPrayers: {
    id: 'studio-extension.courseFromRecording.progress.stageMatchPrayers',
    defaultMessage: 'Matching the chanting to your prayer texts',
    description: 'Last part of transcribing, when the author uploaded prayer texts.',
  },
  prayerTextCount: {
    id: 'studio-extension.courseFromRecording.progress.prayerTextCount',
    defaultMessage: '{count, plural, one {# prayer text} other {# prayer texts}}',
    description: 'Next to the recording being processed: how many prayer texts the author uploaded with it.',
  },
});

export default messages;
