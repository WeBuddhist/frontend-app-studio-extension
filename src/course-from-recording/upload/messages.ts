import { defineMessages } from '@edx/frontend-platform/i18n';

const messages = defineMessages({
  title: {
    id: 'studio-extension.courseFromRecording.upload.title',
    defaultMessage: 'Upload the recording',
    description: 'Title of the upload screen.',
  },
  intro: {
    id: 'studio-extension.courseFromRecording.upload.intro',
    defaultMessage: 'The teaching is written down from it, then shaped into a course outline for you to check.',
    description: 'Under the title: what the tool does with the recording.',
  },
  dropPrompt: {
    id: 'studio-extension.courseFromRecording.upload.dropPrompt',
    defaultMessage: 'Drop the recording anywhere on this page',
    description: 'Inside the area for the audio file, on the page that only asks for it.',
  },
  dropPromptHere: {
    id: 'studio-extension.courseFromRecording.upload.dropPromptHere',
    defaultMessage: 'Drop the recording here',
    description: 'Inside the area for the audio file, when the questions are on the page too.',
  },
  browse: {
    id: 'studio-extension.courseFromRecording.upload.browse',
    defaultMessage: 'Choose a file',
    description: 'Button inside the drop area that opens the file picker.',
  },
  nextUp: {
    id: 'studio-extension.courseFromRecording.upload.nextUp',
    defaultMessage: 'Next: who speaks, and in which language.',
    description: 'Under the drop area, before a recording is chosen: what the page asks then.',
  },
  fileRules: {
    id: 'studio-extension.courseFromRecording.upload.fileRules',
    defaultMessage: 'MP3, WAV, M4A, FLAC or OGG, up to {maxSize}',
    description: 'Which audio files can be uploaded.',
  },
  replaceFile: {
    id: 'studio-extension.courseFromRecording.upload.replaceFile',
    defaultMessage: 'Choose a different file',
    description: 'Button beside the chosen recording: pick another one instead.',
  },
  playRecording: {
    id: 'studio-extension.courseFromRecording.upload.playRecording',
    defaultMessage: 'Play the recording',
    description: 'Accessible name of the play button beside the chosen recording.',
  },
  pauseRecording: {
    id: 'studio-extension.courseFromRecording.upload.pauseRecording',
    defaultMessage: 'Pause the recording',
    description: 'Accessible name of the pause button beside the chosen recording.',
  },
  seekRecording: {
    id: 'studio-extension.courseFromRecording.upload.seekRecording',
    defaultMessage: 'Position in the recording',
    description: 'Accessible name of the bar that moves through the chosen recording.',
  },
  recordingTime: {
    id: 'studio-extension.courseFromRecording.upload.recordingTime',
    defaultMessage: '{time} / {total}',
    description: 'Time played of the chosen recording and its length, e.g. "0:12 / 1:30:00".',
  },
  recordingTimeSpoken: {
    id: 'studio-extension.courseFromRecording.upload.recordingTimeSpoken',
    defaultMessage: '{time} of {total}',
    description: 'The same, read out by screen readers.',
  },
  unplayable: {
    id: 'studio-extension.courseFromRecording.upload.unplayable',
    defaultMessage: 'This browser can’t play this kind of file. You can still upload it.',
    description: 'Instead of the player, when the browser cannot play the chosen recording.',
  },
  moreHeading: {
    id: 'studio-extension.courseFromRecording.upload.moreHeading',
    defaultMessage: 'More about the teaching',
    description: 'Heading above the optional details: text, place and year.',
  },
  moreHelp: {
    id: 'studio-extension.courseFromRecording.upload.moreHelp',
    defaultMessage: 'SherabAI takes these into account when it suggests the course.',
    description: 'Under "More about the teaching": what the details are for.',
  },
  teacherHeading: {
    id: 'studio-extension.courseFromRecording.upload.teacherHeading',
    defaultMessage: 'The teacher',
    description: 'Heading beside the teacher’s name and language.',
  },
  teacherLabel: {
    id: 'studio-extension.courseFromRecording.upload.teacherLabel',
    defaultMessage: 'Name',
    description: 'Label of the teacher name field, under the heading "The teacher".',
  },
  speakersLabel: {
    id: 'studio-extension.courseFromRecording.upload.speakersLabel',
    defaultMessage: 'Who speaks?',
    description: 'Question about whether the recording has one speaker or more.',
  },
  speakersHelp: {
    id: 'studio-extension.courseFromRecording.upload.speakersHelp',
    defaultMessage: 'With others in it, you’ll first say which voice is the teacher.',
    description: 'Under "Who speaks?".',
  },
  oneSpeaker: {
    id: 'studio-extension.courseFromRecording.upload.oneSpeaker',
    defaultMessage: 'Only the teacher',
    description: 'Answer: the recording has one speaker.',
  },
  oneSpeakerHelp: {
    id: 'studio-extension.courseFromRecording.upload.oneSpeakerHelp',
    defaultMessage: 'Everything is written down.',
    description: 'Under "Only the teacher".',
  },
  multipleSpeakers: {
    id: 'studio-extension.courseFromRecording.upload.multipleSpeakers',
    defaultMessage: 'The teacher and others',
    description: 'Answer: the recording has several speakers.',
  },
  multipleSpeakersHelp: {
    id: 'studio-extension.courseFromRecording.upload.multipleSpeakersHelp',
    defaultMessage: 'A translator, students or chanting.',
    description: 'Under "The teacher and others".',
  },
  teacherLanguageLabel: {
    id: 'studio-extension.courseFromRecording.upload.teacherLanguageLabel',
    defaultMessage: 'Language spoken',
    description: 'Question about the language the teacher speaks.',
  },
  teacherLanguageHelp: {
    id: 'studio-extension.courseFromRecording.upload.teacherLanguageHelp',
    defaultMessage: 'Other languages aren’t supported yet.',
    description: 'Under the languages to choose from, Tibetan and English.',
  },
  languageTibetan: {
    id: 'studio-extension.courseFromRecording.upload.languageTibetan',
    defaultMessage: 'Tibetan',
    description: 'Language option.',
  },
  languageEnglish: {
    id: 'studio-extension.courseFromRecording.upload.languageEnglish',
    defaultMessage: 'English',
    description: 'Language option.',
  },
  translatorLanguageLabel: {
    id: 'studio-extension.courseFromRecording.upload.translatorLanguageLabel',
    defaultMessage: 'Translated into',
    description: 'Label of the field for the language the translator speaks.',
  },
  translatorLanguageHelp: {
    id: 'studio-extension.courseFromRecording.upload.translatorLanguageHelp',
    defaultMessage: 'Names the translation’s audio in the course.',
    description: 'Under the language of the translation: what it is used for.',
  },
  translatorLanguagePlaceholder: {
    id: 'studio-extension.courseFromRecording.upload.translatorLanguagePlaceholder',
    defaultMessage: 'For example, Ladakhi',
    description: 'Example in the empty field for the language of the translation.',
  },
  textLabel: {
    id: 'studio-extension.courseFromRecording.upload.textLabel',
    defaultMessage: 'Text being taught',
    description: 'Label of the field for the text the teaching is about.',
  },
  placeLabel: {
    id: 'studio-extension.courseFromRecording.upload.placeLabel',
    defaultMessage: 'Place',
    description: 'Label of the field for where the teaching was given.',
  },
  yearLabel: {
    id: 'studio-extension.courseFromRecording.upload.yearLabel',
    defaultMessage: 'Year',
    description: 'Label of the field for the year of the teaching.',
  },
  optional: {
    id: 'studio-extension.courseFromRecording.upload.optional',
    defaultMessage: '(optional)',
    description: 'Shown after the label of an optional field.',
  },
  consentHeading: {
    id: 'studio-extension.courseFromRecording.upload.consentHeading',
    defaultMessage: 'Permission',
    description: 'Heading beside the tick box about permission.',
  },
  consentLabel: {
    id: 'studio-extension.courseFromRecording.upload.consentLabel',
    defaultMessage: 'I have permission to use this recording to make a course.',
    description: 'Tick box the author must tick before uploading.',
  },
  backgroundNote: {
    id: 'studio-extension.courseFromRecording.upload.backgroundNote',
    defaultMessage: 'Once the upload has finished you can close this page. Long recordings take a while.',
    description: 'Note beside the submit button.',
  },
  cancel: {
    id: 'studio-extension.courseFromRecording.upload.cancel',
    defaultMessage: 'Cancel',
    description: 'Button that goes back to the course outline.',
  },
  submit: {
    id: 'studio-extension.courseFromRecording.upload.submit',
    defaultMessage: 'Upload and start',
    description: 'Button that uploads the recording and starts processing it.',
  },
  uploadingTitle: {
    id: 'studio-extension.courseFromRecording.upload.uploadingTitle',
    defaultMessage: 'Uploading your recording',
    description: 'Title while the recording uploads.',
  },
  uploadedSoFar: {
    id: 'studio-extension.courseFromRecording.upload.uploadedSoFar',
    defaultMessage: '{percent}% of {size}',
    description: 'How much of the recording is uploaded, e.g. "64% of 412 MB".',
  },
  startingTitle: {
    id: 'studio-extension.courseFromRecording.upload.startingTitle',
    defaultMessage: 'Starting',
    description: 'Title once the recording is uploaded and processing is being started.',
  },
  keepOpen: {
    id: 'studio-extension.courseFromRecording.upload.keepOpen',
    defaultMessage: 'Keep this page open until the upload finishes.',
    description: 'Hint while uploading.',
  },
  minutesLeft: {
    id: 'studio-extension.courseFromRecording.upload.minutesLeft',
    defaultMessage: '{minutes, plural, =0 {Less than a minute left} one {About # minute left} other {About # minutes left}}',
    description: 'How long the rest of the upload should take at its speed so far.',
  },
  cancelUpload: {
    id: 'studio-extension.courseFromRecording.upload.cancelUpload',
    defaultMessage: 'Cancel upload',
    description: 'Button that stops the upload and goes back to the form.',
  },
  errorFileMissing: {
    id: 'studio-extension.courseFromRecording.upload.errorFileMissing',
    defaultMessage: 'Choose a recording first.',
    description: 'Error when no file was chosen.',
  },
  errorFileType: {
    id: 'studio-extension.courseFromRecording.upload.errorFileType',
    defaultMessage: '{filename} can’t be used. Choose an MP3, WAV, M4A, FLAC or OGG file.',
    description: 'Error when the chosen file is not one of the supported audio types.',
  },
  errorFileSize: {
    id: 'studio-extension.courseFromRecording.upload.errorFileSize',
    defaultMessage: '{filename} is larger than {maxSize}.',
    description: 'Error when the chosen file is too large.',
  },
  errorTeacher: {
    id: 'studio-extension.courseFromRecording.upload.errorTeacher',
    defaultMessage: 'Enter the teacher’s name.',
    description: 'Error when the teacher field is empty.',
  },
  errorSpeakers: {
    id: 'studio-extension.courseFromRecording.upload.errorSpeakers',
    defaultMessage: 'Say who speaks in the recording.',
    description: 'Error when the question about speakers is not answered.',
  },
  errorLanguage: {
    id: 'studio-extension.courseFromRecording.upload.errorLanguage',
    defaultMessage: 'Choose the teacher’s language.',
    description: 'Error when no teacher language was chosen.',
  },
  errorYear: {
    id: 'studio-extension.courseFromRecording.upload.errorYear',
    defaultMessage: 'Enter a year between 1900 and 2100.',
    description: 'Error when the year is not valid.',
  },
  errorConsent: {
    id: 'studio-extension.courseFromRecording.upload.errorConsent',
    defaultMessage: 'Confirm you have permission to use this recording.',
    description: 'Error when the consent checkbox is not ticked.',
  },
  errorUpload: {
    id: 'studio-extension.courseFromRecording.upload.errorUpload',
    defaultMessage: 'The upload stopped. Check your connection and try again.',
    description: 'Error when the upload to storage failed.',
  },
  tryAgain: {
    id: 'studio-extension.courseFromRecording.upload.tryAgain',
    defaultMessage: 'Try again',
    description: 'Button in the message that the upload stopped: upload again.',
  },
  errorGeneric: {
    id: 'studio-extension.courseFromRecording.upload.errorGeneric',
    defaultMessage: 'Something went wrong. Try again in a few minutes.',
    description: 'Error when Studio could not create or start the job.',
  },
  startedOver: {
    id: 'studio-extension.courseFromRecording.upload.startedOver',
    defaultMessage: 'You started over. The details from last time are filled in: correct anything that was wrong, then upload the recording.',
    description: 'Shown above the upload form after starting over with a different recording.',
  },
  startedOverKept: {
    id: 'studio-extension.courseFromRecording.upload.startedOverKept',
    defaultMessage: 'You started over. The details from last time are filled in: correct anything that was wrong, then start again.',
    description: 'Shown above the upload form after starting over with the same recording.',
  },
  alreadyUploaded: {
    id: 'studio-extension.courseFromRecording.upload.alreadyUploaded',
    defaultMessage: '{size}, already uploaded',
    description: 'Under the name of a recording kept when starting over: its size, and that it needs no upload.',
  },
  useDifferentRecording: {
    id: 'studio-extension.courseFromRecording.upload.useDifferentRecording',
    defaultMessage: 'Use a different recording',
    description: 'Button beside a recording kept when starting over.',
  },
  discardQuestion: {
    id: 'studio-extension.courseFromRecording.upload.discardQuestion',
    defaultMessage: 'Delete the uploaded recording? To use it later, you’d have to upload it again.',
    description: 'Asked before the kept recording is deleted.',
  },
  discardConfirm: {
    id: 'studio-extension.courseFromRecording.upload.discardConfirm',
    defaultMessage: 'Delete recording',
    description: 'Button that deletes the kept recording.',
  },
  discardCancel: {
    id: 'studio-extension.courseFromRecording.upload.discardCancel',
    defaultMessage: 'Keep it',
    description: 'Button that keeps the recording after all.',
  },
  submitUploaded: {
    id: 'studio-extension.courseFromRecording.upload.submitUploaded',
    defaultMessage: 'Try starting again',
    description: 'Submit button after the recording uploaded but processing could not be started.',
  },
  notStartedTitle: {
    id: 'studio-extension.courseFromRecording.upload.notStartedTitle',
    defaultMessage: 'Uploaded, but not started',
    description: 'Title when the recording is uploaded and starting it failed.',
  },
  uploadedNotStarted: {
    id: 'studio-extension.courseFromRecording.upload.uploadedNotStarted',
    defaultMessage: 'Nothing has to be uploaded again.',
    description: 'Beside the button that tries to start the uploaded recording again.',
  },
  submitKept: {
    id: 'studio-extension.courseFromRecording.upload.submitKept',
    defaultMessage: 'Start again',
    description: 'Submit button when the recording is already uploaded.',
  },
  prayersHeading: {
    id: 'studio-extension.courseFromRecording.upload.prayersHeading',
    defaultMessage: 'Prayers recited',
    description: 'Heading above the picker for the texts of the prayers chanted in the recording.',
  },
  prayersHelp: {
    id: 'studio-extension.courseFromRecording.upload.prayersHelp',
    defaultMessage: 'If prayers are chanted, add their texts. The chanting is matched to them, so the course shows each prayer as written.',
    description: 'Under "Prayers recited": what the texts are for.',
  },
  prayersRules: {
    id: 'studio-extension.courseFromRecording.upload.prayersRules',
    defaultMessage: '.txt or .docx, up to {count} files of {size} MB each',
    description: 'Which prayer files can be uploaded.',
  },
  prayersAdd: {
    id: 'studio-extension.courseFromRecording.upload.prayersAdd',
    defaultMessage: 'Add prayer texts',
    description: 'Button that opens the file picker for prayer texts.',
  },
  prayerFromLastTime: {
    id: 'studio-extension.courseFromRecording.upload.prayerFromLastTime',
    defaultMessage: 'From last time',
    description: 'Shown next to a prayer text uploaded with the recording before the author started over.',
  },
  removePrayer: {
    id: 'studio-extension.courseFromRecording.upload.removePrayer',
    defaultMessage: 'Remove the prayer text {name}',
    description: 'Accessible label of the button that removes a prayer text.',
  },
  errorPrayerType: {
    id: 'studio-extension.courseFromRecording.upload.errorPrayerType',
    defaultMessage: '{filename}: upload prayer texts as .txt or .docx files.',
    description: 'A prayer file of another type was chosen.',
  },
  errorPrayerSize: {
    id: 'studio-extension.courseFromRecording.upload.errorPrayerSize',
    defaultMessage: '{filename} is larger than {size} MB.',
    description: 'A prayer file over the size limit was chosen.',
  },
  errorPrayerCount: {
    id: 'studio-extension.courseFromRecording.upload.errorPrayerCount',
    defaultMessage: 'Upload at most {count} prayer texts.',
    description: 'More prayer files were chosen than allowed.',
  },
});

export default messages;
