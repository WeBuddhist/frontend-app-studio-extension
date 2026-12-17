import { defineMessages } from '@edx/frontend-platform/i18n';

const messages = defineMessages({
  queuedTitle: {
    id: 'studio-extension.courseFromRecording.progress.queuedTitle',
    defaultMessage: 'Waiting for its turn',
    description: 'Title while the recording waits in the queue.',
  },
  queuedIntro: {
    id: 'studio-extension.courseFromRecording.progress.queuedIntro',
    defaultMessage: 'Recordings are processed one at a time, and yours starts as soon as the one before it is done.',
    description: 'Under "Waiting for its turn": explains the queue.',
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
  recordingLength: {
    id: 'studio-extension.courseFromRecording.progress.recordingLength',
    defaultMessage: '{minutes} min',
    description: 'The length of the recording being processed, under its name.',
  },
  notStarted: {
    id: 'studio-extension.courseFromRecording.progress.notStarted',
    defaultMessage: 'Not started yet',
    description: 'Under the progress line, while the recording waits for its turn.',
  },
  starting: {
    id: 'studio-extension.courseFromRecording.progress.starting',
    defaultMessage: 'Starting…',
    description: 'Under the progress line, before the first progress arrives.',
  },
  finishing: {
    id: 'studio-extension.courseFromRecording.progress.finishing',
    defaultMessage: 'Almost done',
    description: 'Under the progress line, when only the last part of the step is left.',
  },
  percent: {
    id: 'studio-extension.courseFromRecording.progress.percent',
    defaultMessage: '{percent}%',
    description: 'How far the current step is.',
  },
  minutesLeft: {
    id: 'studio-extension.courseFromRecording.progress.minutesLeft',
    defaultMessage: '{minutes, plural, =0 {Less than a minute left in this step} one {About # minute left in this step} other {About # minutes left in this step}}',
    description: 'How long the rest of the step should take at its speed so far.',
  },
  placeInRecording: {
    id: 'studio-extension.courseFromRecording.progress.placeInRecording',
    defaultMessage: 'about {done} of {total} min',
    description: 'Beside the part that goes through the recording: how far into it it has come.',
  },
  thisStep: {
    id: 'studio-extension.courseFromRecording.progress.thisStep',
    defaultMessage: 'This step',
    description: 'Heading beside the parts of the step being worked on.',
  },
  yourTurn: {
    id: 'studio-extension.courseFromRecording.progress.yourTurn',
    defaultMessage: 'Your turn next',
    description: 'Heading beside what the author does once the service is done, and on which step.',
  },
  nextTagVoices: {
    id: 'studio-extension.courseFromRecording.progress.nextTagVoices',
    defaultMessage: 'You listen to each voice and say who it is. This page moves on by itself.',
    description: 'After finding the voices: what the author does on the step Tag voices.',
  },
  nextTranscript: {
    id: 'studio-extension.courseFromRecording.progress.nextTranscript',
    defaultMessage: 'Once the teaching is written down, you read it and correct it. This page moves on by itself.',
    description: 'After cleaning and transcribing: what the author does on the step Transcript.',
  },
  nextShape: {
    id: 'studio-extension.courseFromRecording.progress.nextShape',
    defaultMessage: 'You go through the suggested course and change what you like. This page moves on by itself.',
    description: 'After a course is suggested: what the author does on the step Shape course.',
  },
  nextCourse: {
    id: 'studio-extension.courseFromRecording.progress.nextCourse',
    defaultMessage: 'The new sections are in your course in Studio, as a draft.',
    description: 'After the course is built: where the author finds it.',
  },
  canClose: {
    id: 'studio-extension.courseFromRecording.progress.canClose',
    defaultMessage: 'You can close this page.',
    description: 'In bold, in a notice under the title while the service works. “inBackground” follows it.',
  },
  inBackground: {
    id: 'studio-extension.courseFromRecording.progress.inBackground',
    defaultMessage: 'The work runs in the background. Come back any time.',
    description: 'After “You can close this page.”: why, and that nothing is lost.',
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
