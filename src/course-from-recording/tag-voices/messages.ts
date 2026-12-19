import { defineMessages } from '@edx/frontend-platform/i18n';

const messages = defineMessages({
  title: {
    id: 'studio-extension.courseFromRecording.tagVoices.title',
    defaultMessage: 'Who is speaking?',
    description: 'Title of the screen where the author tags each voice.',
  },
  stepListen: {
    id: 'studio-extension.courseFromRecording.tagVoices.stepListen',
    defaultMessage: '{count, plural, one {Listen to the voice} other {Listen to the # voices}}',
    description: 'First of the short steps under the title: the voices the service found.',
  },
  stepListenNote: {
    id: 'studio-extension.courseFromRecording.tagVoices.stepListenNote',
    defaultMessage: 'Numbers on its line play samples',
    description: 'Under the first step, when voices have more than one sample: the numbered marks on their lanes.',
  },
  stepChoose: {
    id: 'studio-extension.courseFromRecording.tagVoices.stepChoose',
    defaultMessage: 'Choose who each one is',
    description: 'Second of the short steps under the title.',
  },
  stepChooseNote: {
    id: 'studio-extension.courseFromRecording.tagVoices.stepChooseNote',
    defaultMessage: 'Only the teacher is written down',
    description: 'Under the second step: what is transcribed.',
  },
  stepChooseNoteWithPrayers: {
    id: 'studio-extension.courseFromRecording.tagVoices.stepChooseNoteWithPrayers',
    defaultMessage: 'The teacher and the chanting are written down',
    description: 'Under the second step when the author uploaded prayer texts: the chanting is transcribed too, to match it to them.',
  },
  stepEach: {
    id: 'studio-extension.courseFromRecording.tagVoices.stepEach',
    defaultMessage: 'Samples sound different?',
    description: 'Third of the short steps under the title, when voices have more than one sample.',
  },
  stepEachNote: {
    id: 'studio-extension.courseFromRecording.tagVoices.stepEachNote',
    defaultMessage: 'Then tag each sample',
    description: 'Under the third step: the voice can be tagged sample by sample ("Tag each sample", under its answers).',
  },
  voiceName: {
    id: 'studio-extension.courseFromRecording.tagVoices.voiceName',
    defaultMessage: 'Voice {number}',
    description: 'Name of one voice the service found.',
  },
  durationSeconds: {
    id: 'studio-extension.courseFromRecording.tagVoices.durationSeconds',
    defaultMessage: '{seconds} s',
    description: 'How long a voice speaks, for a short voice.',
  },
  durationMinutes: {
    id: 'studio-extension.courseFromRecording.tagVoices.durationMinutes',
    defaultMessage: '{minutes} min',
    description: 'How long a voice speaks.',
  },
  playVoice: {
    id: 'studio-extension.courseFromRecording.tagVoices.playVoice',
    defaultMessage: 'Play a sample of {voice}',
    description: 'Accessible name of the play button of one voice.',
  },
  pauseVoice: {
    id: 'studio-extension.courseFromRecording.tagVoices.pauseVoice',
    defaultMessage: 'Pause {voice}',
    description: 'Accessible name of the play button while its sample plays.',
  },
  samplesOf: {
    id: 'studio-extension.courseFromRecording.tagVoices.samplesOf',
    defaultMessage: 'Samples of {voice}',
    description: 'Accessible name of the numbered buttons that play a voice’s samples.',
  },
  sampleAt: {
    id: 'studio-extension.courseFromRecording.tagVoices.sampleAt',
    defaultMessage: 'Sample {number}, at {time}',
    description: 'Tooltip of a sample’s numbered mark on a voice’s lane: where in the recording it was cut from.',
  },
  otherSamples: {
    id: 'studio-extension.courseFromRecording.tagVoices.otherSamples',
    defaultMessage: '{count, plural, one {Listen to sample {samples} too} other {Listen to samples {samples} too}}',
    description: 'Hint over a voice’s other sample marks when its first sample starts, the first few times: "Listen to samples 2 and 3 too".',
  },
  playSampleFrom: {
    id: 'studio-extension.courseFromRecording.tagVoices.playSampleFrom',
    defaultMessage: 'Play sample {number} of {voice}, from {time}',
    description: 'Accessible name of a sample’s numbered mark on a voice’s lane: it plays the sample cut from that time.',
  },
  playSample: {
    id: 'studio-extension.courseFromRecording.tagVoices.playSample',
    defaultMessage: 'Play sample {number} of {voice}',
    description: 'Accessible name of the button that plays one of a voice’s samples.',
  },
  holdForSpeed: {
    id: 'studio-extension.courseFromRecording.tagVoices.holdForSpeed',
    defaultMessage: 'Hold for 2× speed',
    description: 'Tooltip of the play buttons, read out by screen readers, and the hint that shows over a play button for a few seconds the first times a sample plays: holding the button down plays twice as fast.',
  },
  doubleSpeed: {
    id: 'studio-extension.courseFromRecording.tagVoices.doubleSpeed',
    defaultMessage: '2×',
    description: 'On a play button while it is held down and the sample plays twice as fast.',
  },
  pauseSample: {
    id: 'studio-extension.courseFromRecording.tagVoices.pauseSample',
    defaultMessage: 'Pause sample {number} of {voice}',
    description: 'Accessible name of a sample’s play button while the sample plays, when each sample is tagged.',
  },
  sampleNumber: {
    id: 'studio-extension.courseFromRecording.tagVoices.sampleNumber',
    defaultMessage: 'Sample {number}',
    description: 'On the play button of one sample, when the author tags each sample.',
  },
  eachSampleHelp: {
    id: 'studio-extension.courseFromRecording.tagVoices.eachSampleHelp',
    defaultMessage: 'Listen to each sample and say who it is. The rest of {voice} goes with the sample it sounds most like.',
    description: 'Over the samples of a voice the author tags sample by sample.',
  },
  whoIsThisVoice: {
    id: 'studio-extension.courseFromRecording.tagVoices.whoIsThisVoice',
    defaultMessage: 'Who is {voice}?',
    description: 'Accessible name of the tag choices of one voice.',
  },
  laneLabel: {
    id: 'studio-extension.courseFromRecording.tagVoices.laneLabel',
    defaultMessage: '{voice} speaks {times, plural, one {once} other {# times}}, from {first} to {last}',
    description: 'Read out by screen readers for the drawing of where a voice speaks in the recording.',
  },
  timeWritten: {
    id: 'studio-extension.courseFromRecording.tagVoices.timeWritten',
    defaultMessage: '{time}, written down',
    description: 'Under a voice’s name once it is tagged: how long it speaks, and that it is transcribed.',
  },
  timeNotWritten: {
    id: 'studio-extension.courseFromRecording.tagVoices.timeNotWritten',
    defaultMessage: '{time}, left out',
    description: 'Under a voice’s name once it is tagged: how long it speaks, and that it is not transcribed.',
  },
  timePartlyWritten: {
    id: 'studio-extension.courseFromRecording.tagVoices.timePartlyWritten',
    defaultMessage: '{time}, partly written down',
    description: 'Under a voice’s name when some of its samples are tagged to be transcribed and some are not.',
  },
  tagEachSample: {
    id: 'studio-extension.courseFromRecording.tagVoices.tagEachSample',
    defaultMessage: 'Tag each sample',
    description: 'Button under a voice’s samples, for when they don’t all sound alike: answer for each sample on its own.',
  },
  oneAnswer: {
    id: 'studio-extension.courseFromRecording.tagVoices.oneAnswer',
    defaultMessage: 'One answer for all',
    description: 'Button that goes back from tagging each sample to one answer for the whole voice.',
  },
  whoIsSample: {
    id: 'studio-extension.courseFromRecording.tagVoices.whoIsSample',
    defaultMessage: 'Who is sample {number} of {voice}?',
    description: 'Accessible name of the tag choices of one sample, when the author tags each sample.',
  },
  errorUntaggedSamples: {
    id: 'studio-extension.courseFromRecording.tagVoices.errorUntaggedSamples',
    defaultMessage: 'Say who each sample is.',
    description: 'Error under a voice whose samples are tagged one by one, when one has no tag.',
  },
  errorUntaggedSample: {
    id: 'studio-extension.courseFromRecording.tagVoices.errorUntaggedSample',
    defaultMessage: 'Say who this sample is.',
    description: 'Read out by screen readers for one sample that has no tag yet.',
  },
  prayersNote: {
    id: 'studio-extension.courseFromRecording.tagVoices.prayersNote',
    defaultMessage: 'Will be matched to: {names}',
    description: 'Under a voice tagged as chanting: the author’s prayer texts it will be matched to.',
  },
  noChantingWarning: {
    id: 'studio-extension.courseFromRecording.tagVoices.noChantingWarning',
    defaultMessage: 'You uploaded prayer texts, but no voice is tagged as “Chanting or prayers”, so nothing will be matched to them. If a voice is chanting, tag it that way.',
    description: 'Shown when the author uploaded prayer texts but tagged no voice as chanting.',
  },
  teacherChantingSummary: {
    id: 'studio-extension.courseFromRecording.tagVoices.teacherChantingSummary',
    defaultMessage: 'About {duration} of teaching and {chanting} of chanting will be written down. Nothing is deleted from the original.',
    description: 'How much will be transcribed when the author uploaded prayer texts and tagged chanting.',
  },
  teacherSummary: {
    id: 'studio-extension.courseFromRecording.tagVoices.teacherSummary',
    defaultMessage: 'About {duration} of teaching will be written down. Nothing is deleted from the original.',
    description: 'How much will be transcribed, shown next to the continue button.',
  },
  noTeacherYet: {
    id: 'studio-extension.courseFromRecording.tagVoices.noTeacherYet',
    defaultMessage: 'Tag the teacher’s voice to continue.',
    description: 'Shown next to the continue button until a voice is tagged as the teacher.',
  },
  stillToTag: {
    id: 'studio-extension.courseFromRecording.tagVoices.stillToTag',
    defaultMessage: '{count, plural, one {# voice} other {# voices}} still to tag.',
    description: 'After the summary next to the continue button: how many voices have no answer yet.',
  },
  labelTeacher: {
    id: 'studio-extension.courseFromRecording.tagVoices.labelTeacher',
    defaultMessage: 'Teacher',
    description: 'Tag for the teacher’s voice.',
  },
  labelTranslator: {
    id: 'studio-extension.courseFromRecording.tagVoices.labelTranslator',
    defaultMessage: 'Translator',
    description: 'Tag for the translator’s voice.',
  },
  labelChanting: {
    id: 'studio-extension.courseFromRecording.tagVoices.labelChanting',
    defaultMessage: 'Chanting or prayers',
    description: 'Tag for chanting or prayers.',
  },
  labelOther: {
    id: 'studio-extension.courseFromRecording.tagVoices.labelOther',
    defaultMessage: 'Something else',
    description: 'Tag for any other voice or sound.',
  },
  splitTip: {
    id: 'studio-extension.courseFromRecording.tagVoices.splitTip',
    defaultMessage: 'One person is sometimes found as two voices. Then give both the same answer.',
    description: 'Tip under the voices.',
  },
  submit: {
    id: 'studio-extension.courseFromRecording.tagVoices.submit',
    defaultMessage: 'Transcribe',
    description: 'Button that saves the tags and continues processing: the next step, Transcribe, in the step bar.',
  },
  saving: {
    id: 'studio-extension.courseFromRecording.tagVoices.saving',
    defaultMessage: 'Saving…',
    description: 'Shown on the button while the tags are saved.',
  },
  errorUntagged: {
    id: 'studio-extension.courseFromRecording.tagVoices.errorUntagged',
    defaultMessage: 'Say who this is.',
    description: 'Error under a voice that has no tag.',
  },
  errorNoTeacher: {
    id: 'studio-extension.courseFromRecording.tagVoices.errorNoTeacher',
    defaultMessage: 'Tag at least one voice as the teacher.',
    description: 'Error when no voice is tagged as the teacher.',
  },
  errorSave: {
    id: 'studio-extension.courseFromRecording.tagVoices.errorSave',
    defaultMessage: 'The tags could not be saved. Try again in a few minutes.',
    description: 'Error when saving the tags failed.',
  },
});

export default messages;
