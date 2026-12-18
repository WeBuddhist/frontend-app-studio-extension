import { defineMessages } from '@edx/frontend-platform/i18n';

const messages = defineMessages({
  title: {
    id: 'studio-extension.courseFromRecording.transcript.title',
    defaultMessage: 'Check the written teaching',
    description: 'Title of the transcript screen.',
  },
  intro: {
    id: 'studio-extension.courseFromRecording.transcript.intro',
    defaultMessage: 'Click a line to hear it. Use the pencil to correct it.',
    description: 'Explains the transcript screen.',
  },
  download: {
    id: 'studio-extension.courseFromRecording.transcript.download',
    defaultMessage: 'Download',
    description: 'Button that downloads the transcript as a text file.',
  },
  player: {
    id: 'studio-extension.courseFromRecording.transcript.player',
    defaultMessage: 'Position in the recording',
    description: 'Accessible name of the bar that moves through the cleaned recording.',
  },
  playRecording: {
    id: 'studio-extension.courseFromRecording.transcript.playRecording',
    defaultMessage: 'Play the recording',
    description: 'Accessible name of the play button of the player over the transcript.',
  },
  pauseRecording: {
    id: 'studio-extension.courseFromRecording.transcript.pauseRecording',
    defaultMessage: 'Pause the recording',
    description: 'Accessible name of the same button while it plays.',
  },
  time: {
    id: 'studio-extension.courseFromRecording.transcript.time',
    defaultMessage: '{time} / {total}',
    description: 'Time played of the recording and its length, e.g. "12:04 / 49:46".',
  },
  timeSpoken: {
    id: 'studio-extension.courseFromRecording.transcript.timeSpoken',
    defaultMessage: '{time} of {total}',
    description: 'The same, read out by screen readers.',
  },
  loading: {
    id: 'studio-extension.courseFromRecording.transcript.loading',
    defaultMessage: 'Loading the transcript…',
    description: 'Shown while the transcript loads.',
  },
  loadError: {
    id: 'studio-extension.courseFromRecording.transcript.loadError',
    defaultMessage: 'The transcript could not be loaded. Reload the page to try again.',
    description: 'Error when the transcript file could not be loaded.',
  },
  playFrom: {
    id: 'studio-extension.courseFromRecording.transcript.playFrom',
    defaultMessage: 'Play from {time}',
    description: 'Accessible name of a line’s time, which plays the recording from there.',
  },
  pause: {
    id: 'studio-extension.courseFromRecording.transcript.pause',
    defaultMessage: 'Pause at {time}',
    description: 'Accessible name of a line’s play button while that line is being heard.',
  },
  checkEmpty: {
    id: 'studio-extension.courseFromRecording.transcript.checkEmpty',
    defaultMessage: 'Nothing was written down here.',
    description: 'Why a line may be wrong.',
  },
  checkMissing: {
    id: 'studio-extension.courseFromRecording.transcript.checkMissing',
    defaultMessage: 'Some words may be missing.',
    description: 'Why a line may be wrong.',
  },
  checkInvented: {
    id: 'studio-extension.courseFromRecording.transcript.checkInvented',
    defaultMessage: 'There may be words that were not said.',
    description: 'Why a line may be wrong.',
  },
  checkRepeats: {
    id: 'studio-extension.courseFromRecording.transcript.checkRepeats',
    defaultMessage: 'A phrase repeats, which may be a mistake.',
    description: 'Why a line may be wrong.',
  },
  checkSplitWord: {
    id: 'studio-extension.courseFromRecording.transcript.checkSplitWord',
    defaultMessage: 'A word at the start or end may be cut.',
    description: 'Why a line may be wrong.',
  },
  checkPrayerWeak: {
    id: 'studio-extension.courseFromRecording.transcript.checkPrayerWeak',
    defaultMessage: 'The chanting only partly matches this prayer, so it won’t be shown in the course.',
    description: 'Why a line of chanting may be wrong.',
  },
  checkPrayerNone: {
    id: 'studio-extension.courseFromRecording.transcript.checkPrayerNone',
    defaultMessage: 'It matches none of your prayer texts. Learners will hear it without its text.',
    description: 'Why a line of chanting may be wrong.',
  },
  prayerMatched: {
    id: 'studio-extension.courseFromRecording.transcript.prayerMatched',
    defaultMessage: 'From your prayer text “{name}”',
    description: 'Over a line of chanting: the prayer text it was matched to, shown as the author wrote it.',
  },
  prayerNotMatched: {
    id: 'studio-extension.courseFromRecording.transcript.prayerNotMatched',
    defaultMessage: 'Chanting',
    description: 'Over a line of chanting that matched none of the prayer texts.',
  },
  showHeard: {
    id: 'studio-extension.courseFromRecording.transcript.showHeard',
    defaultMessage: 'Show what was heard',
    description: 'Under a prayer that only partly matches: shows what speech-to-text heard.',
  },
  hideHeard: {
    id: 'studio-extension.courseFromRecording.transcript.hideHeard',
    defaultMessage: 'Hide what was heard',
    description: 'Button that hides what speech-to-text wrote down for a chanting line.',
  },
  notWrittenDown: {
    id: 'studio-extension.courseFromRecording.transcript.notWrittenDown',
    defaultMessage: '{speaker}, {duration}',
    description: 'A part of the recording that was not transcribed: who speaks, and how long.',
  },
  speakerTranslator: {
    id: 'studio-extension.courseFromRecording.transcript.speakerTranslator',
    defaultMessage: 'Translator',
    description: 'Who speaks in a part that was not written down.',
  },
  speakerChanting: {
    id: 'studio-extension.courseFromRecording.transcript.speakerChanting',
    defaultMessage: 'Chanting or prayers',
    description: 'Who speaks in a part that was not written down.',
  },
  speakerOther: {
    id: 'studio-extension.courseFromRecording.transcript.speakerOther',
    defaultMessage: 'Something else',
    description: 'Who speaks in a part that was not written down.',
  },
  speakerSilence: {
    id: 'studio-extension.courseFromRecording.transcript.speakerSilence',
    defaultMessage: 'Silence',
    description: 'A part of the recording where no one speaks.',
  },
  edit: {
    id: 'studio-extension.courseFromRecording.transcript.edit',
    defaultMessage: 'Edit',
    description: 'Button on every line that opens it for editing.',
  },
  editLine: {
    id: 'studio-extension.courseFromRecording.transcript.editLine',
    defaultMessage: 'Edit the line at {time}',
    description: 'Accessible name of a line’s Edit button.',
  },
  lineText: {
    id: 'studio-extension.courseFromRecording.transcript.lineText',
    defaultMessage: 'Text at {time}',
    description: 'Accessible name of the box for correcting a line.',
  },
  save: {
    id: 'studio-extension.courseFromRecording.transcript.save',
    defaultMessage: 'Save',
    description: 'Saves a corrected line.',
  },
  saving: {
    id: 'studio-extension.courseFromRecording.transcript.saving',
    defaultMessage: 'Saving…',
    description: 'Shown on the Save button while a line is saved.',
  },
  cancel: {
    id: 'studio-extension.courseFromRecording.transcript.cancel',
    defaultMessage: 'Cancel',
    description: 'Closes a line without saving the change.',
  },
  right: {
    id: 'studio-extension.courseFromRecording.transcript.right',
    defaultMessage: 'It’s right',
    description: 'Button under a line that may be wrong: it is right as it is.',
  },
  rightLabel: {
    id: 'studio-extension.courseFromRecording.transcript.rightLabel',
    defaultMessage: 'The line at {time} is right',
    description: 'Accessible name of that button.',
  },
  checked: {
    id: 'studio-extension.courseFromRecording.transcript.checked',
    defaultMessage: 'You said this is right',
    description: 'Under a line the author said is right.',
  },
  corrected: {
    id: 'studio-extension.courseFromRecording.transcript.corrected',
    defaultMessage: 'You corrected this',
    description: 'Under a line the author corrected.',
  },
  undo: {
    id: 'studio-extension.courseFromRecording.transcript.undo',
    defaultMessage: 'Undo',
    description: 'Puts a corrected line back as it was written down.',
  },
  saveError: {
    id: 'studio-extension.courseFromRecording.transcript.saveError',
    defaultMessage: 'The correction could not be saved. Try again in a few minutes.',
    description: 'Error when saving a corrected line failed.',
  },
  emptyError: {
    id: 'studio-extension.courseFromRecording.transcript.emptyError',
    defaultMessage: 'A line can’t be empty. Use Cancel to keep it as it was.',
    description: 'Error when the author tries to save an empty line.',
  },
  nextStep: {
    id: 'studio-extension.courseFromRecording.transcript.nextStep',
    defaultMessage: 'SherabAI suggests a course from this text. It can’t be corrected after that.',
    description: 'Beside the button "Suggest a course".',
  },
  mayBeWrong: {
    id: 'studio-extension.courseFromRecording.transcript.mayBeWrong',
    defaultMessage: '{count, plural, =0 {Nothing left to check.} one {# line may be wrong.} other {# lines may be wrong.}}',
    description: 'At the bottom: how many lines the computer was unsure about are still to be checked.',
  },
  checkThem: {
    id: 'studio-extension.courseFromRecording.transcript.checkThem',
    defaultMessage: 'Check them',
    description: 'Button after it: goes to the first of those lines and plays it.',
  },
  checkNext: {
    id: 'studio-extension.courseFromRecording.transcript.checkNext',
    defaultMessage: 'Next one',
    description: 'The same button once the author is going through them.',
  },
  suggest: {
    id: 'studio-extension.courseFromRecording.transcript.suggest',
    defaultMessage: 'Suggest a course',
    description: 'Button: the service suggests a course from the checked transcript.',
  },
  suggesting: {
    id: 'studio-extension.courseFromRecording.transcript.suggesting',
    defaultMessage: 'Starting…',
    description: 'Shown on the "Suggest a course" button while the request is sent.',
  },
  suggestError: {
    id: 'studio-extension.courseFromRecording.transcript.suggestError',
    defaultMessage: 'The course could not be suggested just now. Try again in a few minutes.',
    description: 'Error when asking for a course to be suggested failed.',
  },
});

export default messages;
