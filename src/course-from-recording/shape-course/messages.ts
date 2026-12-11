import { defineMessages } from '@edx/frontend-platform/i18n';

const messages = defineMessages({
  title: {
    id: 'studio-extension.courseFromRecording.shape.title',
    defaultMessage: 'Shape your course',
    description: 'Title of the screen where the author shapes the suggested course.',
  },
  intro: {
    id: 'studio-extension.courseFromRecording.shape.intro',
    defaultMessage: 'SherabAI divided the teaching into lessons at its natural breaks and wrote each one’s content and questions. Review every lesson before creating the course: correct anything that isn’t right, rename lessons, and switch off any you don’t want. Each lesson becomes four pages in the course: Listen, Key points, Check and Reflect.',
    description: 'Explains the Shape your course screen.',
  },
  sectionLabel: {
    id: 'studio-extension.courseFromRecording.shape.sectionLabel',
    defaultMessage: 'Section {number}',
    description: 'Label above a section’s title: its number in the course outline.',
  },
  sectionNotAdded: {
    id: 'studio-extension.courseFromRecording.shape.sectionNotAdded',
    defaultMessage: 'Section · not added, no lesson kept',
    description: 'Label above the title of a section whose lessons are all switched off.',
  },
  addedAfter: {
    id: 'studio-extension.courseFromRecording.shape.addedAfter',
    defaultMessage: 'This course already has {count, plural, one {# section} other {# sections}}. These are added after {count, plural, one {it} other {them}}.',
    description: 'Shown when the recording is added to a course that already has sections.',
  },
  splitInto: {
    id: 'studio-extension.courseFromRecording.shape.splitInto',
    defaultMessage: 'SherabAI split this recording into {count} sections by theme.',
    description: 'Above the sections: how many sections the AI suggested for the recording.',
  },
  oneSection: {
    id: 'studio-extension.courseFromRecording.shape.oneSection',
    defaultMessage: 'Make it one section',
    description: 'Switch: add every lesson of the recording to one section instead of the suggested ones.',
  },
  oneSectionTooBig: {
    id: 'studio-extension.courseFromRecording.shape.oneSectionTooBig',
    defaultMessage: 'One section can hold at most {max} lessons. Switch some off to make it one section.',
    description: 'Why the recording can’t be made one section.',
  },
  include: {
    id: 'studio-extension.courseFromRecording.shape.include',
    defaultMessage: 'Include the lesson “{title}”',
    description: 'Accessible name of the switch that keeps a lesson in the course.',
  },
  lessonTitle: {
    id: 'studio-extension.courseFromRecording.shape.lessonTitle',
    defaultMessage: 'Title of lesson {number}',
    description: 'Accessible name of a lesson’s title box.',
  },
  minutes: {
    id: 'studio-extension.courseFromRecording.shape.minutes',
    defaultMessage: '{minutes} min',
    description: 'How long a lesson’s audio is.',
  },
  review: {
    id: 'studio-extension.courseFromRecording.shape.review',
    defaultMessage: 'Review',
    description: 'Opens a lesson’s content and questions, written by SherabAI, for the author to check.',
  },
  close: {
    id: 'studio-extension.courseFromRecording.shape.close',
    defaultMessage: 'Close',
    description: 'Closes a lesson’s content and questions.',
  },
  reviewLesson: {
    id: 'studio-extension.courseFromRecording.shape.reviewLesson',
    defaultMessage: 'Review the lesson “{title}”',
    description: 'Accessible name of a lesson’s Review button.',
  },
  mainContent: {
    id: 'studio-extension.courseFromRecording.shape.mainContent',
    defaultMessage: 'Main content',
    description: 'Heading of a lesson’s main text: what the lesson teaches, written out (not a summary of it).',
  },
  keyPoints: {
    id: 'studio-extension.courseFromRecording.shape.keyPoints',
    defaultMessage: 'Key points',
    description: 'Heading of a lesson’s key points.',
  },
  questionsNote: {
    id: 'studio-extension.courseFromRecording.shape.questionsNote',
    defaultMessage: 'The practice questions: multiple choice, not graded. Mark the right answer of each.',
    description: 'Under the Check page heading: what the page holds and what to do.',
  },
  reflectionNote: {
    id: 'studio-extension.courseFromRecording.shape.reflectionNote',
    defaultMessage: 'Questions for the learner to think over. Nothing is submitted.',
    description: 'Under the Reflect page heading: what the page holds.',
  },
  unitListen: {
    id: 'studio-extension.courseFromRecording.shape.unitListen',
    defaultMessage: 'Listen page',
    description: 'Heading of the first page (unit) of a lesson in the course.',
  },
  unitKeyPoints: {
    id: 'studio-extension.courseFromRecording.shape.unitKeyPoints',
    defaultMessage: 'Key points page',
    description: 'Heading of the second page (unit) of a lesson in the course.',
  },
  unitCheck: {
    id: 'studio-extension.courseFromRecording.shape.unitCheck',
    defaultMessage: 'Check page',
    description: 'Heading of the third page (unit) of a lesson in the course: the practice questions.',
  },
  unitReflect: {
    id: 'studio-extension.courseFromRecording.shape.unitReflect',
    defaultMessage: 'Reflect page',
    description: 'Heading of the fourth page (unit) of a lesson in the course: the reflection questions.',
  },
  listenUnitNote: {
    id: 'studio-extension.courseFromRecording.shape.listenUnitNote',
    defaultMessage: 'The teacher’s Tibetan and the translation as two recordings, then the teacher’s words written out.',
    description: 'Under the Listen page heading: what the page holds.',
  },
  trackTeacher: {
    id: 'studio-extension.courseFromRecording.shape.trackTeacher',
    defaultMessage: 'Teacher, in Tibetan',
    description: 'One of a lesson’s two recordings on its Listen page: the teacher’s parts (and any chanting).',
  },
  trackTranslator: {
    id: 'studio-extension.courseFromRecording.shape.trackTranslator',
    defaultMessage: 'Translator',
    description: 'One of a lesson’s two recordings on its Listen page: the translator’s parts.',
  },
  trackWhole: {
    id: 'studio-extension.courseFromRecording.shape.trackWhole',
    defaultMessage: 'Teacher and translator',
    description: 'The lesson as recorded, when the transcript (which tells the voices apart) can’t be loaded.',
  },
  playTrack: {
    id: 'studio-extension.courseFromRecording.shape.playTrack',
    defaultMessage: 'Play “{track}”, {time} of {total}',
    description: 'Accessible name of a recording’s play button on a lesson’s Listen page, with where it is.',
  },
  pauseTrack: {
    id: 'studio-extension.courseFromRecording.shape.pauseTrack',
    defaultMessage: 'Pause “{track}”, {time} of {total}',
    description: 'Accessible name of a recording’s button while it plays.',
  },
  seekTrack: {
    id: 'studio-extension.courseFromRecording.shape.seekTrack',
    defaultMessage: 'Where in “{track}”',
    description: 'Accessible name of a recording’s position bar, moved to play from another place.',
  },
  trackTime: {
    id: 'studio-extension.courseFromRecording.shape.trackTime',
    defaultMessage: '{time} / {total}',
    description: 'Beside a recording: the time played and its length, e.g. "0:12 / 0:38".',
  },
  trackTimeSpoken: {
    id: 'studio-extension.courseFromRecording.shape.trackTimeSpoken',
    defaultMessage: '{time} of {total}',
    description: 'Read out by screen readers for a recording’s position bar, e.g. "0:12 of 0:38".',
  },
  tracksNote: {
    id: 'studio-extension.courseFromRecording.shape.tracksNote',
    defaultMessage: 'In the course, each part starts and ends at a natural pause, so it may differ by a second.',
    description: 'Under a lesson’s two recordings: how they are played before the course is made.',
  },
  tracksLoading: {
    id: 'studio-extension.courseFromRecording.shape.tracksLoading',
    defaultMessage: 'Loading the recordings…',
    description: 'While the transcript, which tells the two recordings apart, loads.',
  },
  keyPointsUnitNote: {
    id: 'studio-extension.courseFromRecording.shape.keyPointsUnitNote',
    defaultMessage: 'The lesson’s main content, then its key points.',
    description: 'Under the Key points page heading: what the page holds.',
  },
  unitLeftOut: {
    id: 'studio-extension.courseFromRecording.shape.unitLeftOut',
    defaultMessage: 'Empty, so this page won’t be in the course.',
    description: 'On a page (unit) of a lesson with nothing on it: it is left out of the course.',
  },
  partCount: {
    id: 'studio-extension.courseFromRecording.shape.partCount',
    defaultMessage: '{count} of {max}',
    description: 'Beside a page’s or list’s heading: how many it has, of the most Studio takes, e.g. "4 of 10".',
  },
  keyPoint: {
    id: 'studio-extension.courseFromRecording.shape.keyPoint',
    defaultMessage: 'Key point {number}',
    description: 'Accessible name of a key point’s box.',
  },
  addKeyPoint: {
    id: 'studio-extension.courseFromRecording.shape.addKeyPoint',
    defaultMessage: 'Add a key point',
    description: 'Adds an empty key point to a lesson.',
  },
  question: {
    id: 'studio-extension.courseFromRecording.shape.question',
    defaultMessage: 'Question {number}',
    description: 'Accessible name of a question’s text box.',
  },
  option: {
    id: 'studio-extension.courseFromRecording.shape.option',
    defaultMessage: 'Question {question}, option {number}',
    description: 'Accessible name of an option’s text box.',
  },
  rightAnswer: {
    id: 'studio-extension.courseFromRecording.shape.rightAnswer',
    defaultMessage: 'Option {number} is the right answer',
    description: 'Accessible name of the button that marks an option as the right answer.',
  },
  explanation: {
    id: 'studio-extension.courseFromRecording.shape.explanation',
    defaultMessage: 'Why it’s right (question {number})',
    description: 'Accessible name of the box for why the right answer is right.',
  },
  explanationPlaceholder: {
    id: 'studio-extension.courseFromRecording.shape.explanationPlaceholder',
    defaultMessage: 'Optional',
    description: 'Placeholder of the box for why the right answer is right.',
  },
  explanationLabel: {
    id: 'studio-extension.courseFromRecording.shape.explanationLabel',
    defaultMessage: 'Why it’s right',
    description: 'Shown before the box for why the right answer is right.',
  },
  removeQuestion: {
    id: 'studio-extension.courseFromRecording.shape.removeQuestion',
    defaultMessage: 'Remove question {number}',
    description: 'Removes a question from a lesson.',
  },
  reflectionQuestion: {
    id: 'studio-extension.courseFromRecording.shape.reflectionQuestion',
    defaultMessage: 'Reflection question {number}',
    description: 'Accessible name of a reflection question’s box.',
  },
  addReflection: {
    id: 'studio-extension.courseFromRecording.shape.addReflection',
    defaultMessage: 'Add a reflection question',
    description: 'Adds an empty reflection question to a lesson.',
  },
  remove: {
    id: 'studio-extension.courseFromRecording.shape.remove',
    defaultMessage: 'Remove {item}',
    description: 'Accessible name of the button that removes a key point or reflection question.',
  },
  count: {
    id: 'studio-extension.courseFromRecording.shape.count',
    defaultMessage: '{lessons, plural, one {# lesson} other {# lessons}} · {minutes} min of audio',
    description: 'How many lessons are kept and how much audio they have.',
  },
  saving: {
    id: 'studio-extension.courseFromRecording.shape.saving',
    defaultMessage: 'Saving…',
    description: 'Shown while the author’s changes are saved.',
  },
  saved: {
    id: 'studio-extension.courseFromRecording.shape.saved',
    defaultMessage: 'All changes saved',
    description: 'Shown once the author’s changes are saved.',
  },
  saveError: {
    id: 'studio-extension.courseFromRecording.shape.saveError',
    defaultMessage: 'Your latest changes could not be saved yet. They are kept here, and we’ll try again in a few seconds.',
    description: 'Error when saving the author’s changes failed.',
  },
  problemSectionTitle: {
    id: 'studio-extension.courseFromRecording.shape.problemSectionTitle',
    defaultMessage: 'Every section needs a title.',
    description: 'Why changes can’t be saved yet.',
  },
  problemOneSectionTooBig: {
    id: 'studio-extension.courseFromRecording.shape.problemOneSectionTooBig',
    defaultMessage: 'One section can hold at most 50 lessons. Switch some off, or turn off “Make it one section”.',
    description: 'Why changes can’t be saved yet.',
  },
  problemLessonTitle: {
    id: 'studio-extension.courseFromRecording.shape.problemLessonTitle',
    defaultMessage: 'Every lesson needs a title.',
    description: 'Why changes can’t be saved yet.',
  },
  problemQuestion: {
    id: 'studio-extension.courseFromRecording.shape.problemQuestion',
    defaultMessage: 'Every question needs its text, and options that are all different.',
    description: 'Why changes can’t be saved yet.',
  },
  approved: {
    id: 'studio-extension.courseFromRecording.shape.approved',
    defaultMessage: 'The teacher or their office has reviewed this outline.',
    description: 'Checkbox the author must tick before the course is made.',
  },
  keepOne: {
    id: 'studio-extension.courseFromRecording.shape.keepOne',
    defaultMessage: 'Keep at least one lesson.',
    description: 'Error when every lesson is switched off.',
  },
  approveFirst: {
    id: 'studio-extension.courseFromRecording.shape.approveFirst',
    defaultMessage: 'Confirm the teacher or their office has reviewed the outline first.',
    description: 'Error when the review checkbox isn’t ticked.',
  },
  create: {
    id: 'studio-extension.courseFromRecording.shape.create',
    defaultMessage: 'Create draft course',
    description: 'Button: cut the lesson audio and add the course to Studio as a draft.',
  },
  creating: {
    id: 'studio-extension.courseFromRecording.shape.creating',
    defaultMessage: 'Starting…',
    description: 'Shown on the Create draft course button while the request is sent.',
  },
  createError: {
    id: 'studio-extension.courseFromRecording.shape.createError',
    defaultMessage: 'The course could not be started just now. Try again in a few minutes.',
    description: 'Error when asking for the course to be made failed.',
  },
  addQuestion: {
    id: 'studio-extension.courseFromRecording.shape.addQuestion',
    defaultMessage: 'Add a question',
    description: 'Adds an empty practice question to the lesson.',
  },
  addOption: {
    id: 'studio-extension.courseFromRecording.shape.addOption',
    defaultMessage: 'Add an option',
    description: 'Adds an empty option to a practice question.',
  },
  removeOption: {
    id: 'studio-extension.courseFromRecording.shape.removeOption',
    defaultMessage: 'Remove option {number} of question {question}',
    description: 'Removes one option of a practice question.',
  },
  drag: {
    id: 'studio-extension.courseFromRecording.shape.drag',
    defaultMessage: 'Drag {item} to reorder',
    description: 'The handle of a key point, question or reflection question, dragged to change its place.',
  },
  dragHelp: {
    id: 'studio-extension.courseFromRecording.shape.dragHelp',
    defaultMessage: 'To reorder, press Space, move with the arrow keys, then press Space again to drop. Escape cancels.',
    description: 'Read to screen readers on a drag handle: how to reorder from the keyboard.',
  },
  dragPicked: {
    id: 'studio-extension.courseFromRecording.shape.dragPicked',
    defaultMessage: 'Picked up {item}, place {place} of {total}.',
    description: 'Read to screen readers when a row is picked up to be moved.',
  },
  dragOver: {
    id: 'studio-extension.courseFromRecording.shape.dragOver',
    defaultMessage: '{item} moved to place {place} of {total}.',
    description: 'Read to screen readers as a row is moved.',
  },
  dragDropped: {
    id: 'studio-extension.courseFromRecording.shape.dragDropped',
    defaultMessage: '{item} dropped in place {place} of {total}.',
    description: 'Read to screen readers when a row is dropped in its new place.',
  },
  dragCancelled: {
    id: 'studio-extension.courseFromRecording.shape.dragCancelled',
    defaultMessage: 'Moving cancelled. {item} is back in place {place} of {total}.',
    description: 'Read to screen readers when moving a row is cancelled.',
  },
  questionItem: {
    id: 'studio-extension.courseFromRecording.shape.questionItem',
    defaultMessage: 'question {number}',
    description: 'Names a practice question on its drag handle, e.g. “Drag question 2 to reorder”.',
  },
  reset: {
    id: 'studio-extension.courseFromRecording.shape.reset',
    defaultMessage: 'Reset to SherabAI’s suggestion',
    description: 'In a lesson’s ⋯ menu: puts the lesson back as SherabAI suggested it.',
  },
  resetDescription: {
    id: 'studio-extension.courseFromRecording.shape.resetDescription',
    defaultMessage: 'Undo your changes to this lesson',
    description: 'Under "Reset to SherabAI’s suggestion" in a lesson’s ⋯ menu: what it does.',
  },
  lessonMore: {
    id: 'studio-extension.courseFromRecording.shape.lessonMore',
    defaultMessage: 'More for “{title}”',
    description: 'Accessible name of a lesson’s ⋯ button, which opens its menu (Reset to SherabAI’s suggestion).',
  },
  resetConfirm: {
    id: 'studio-extension.courseFromRecording.shape.resetConfirm',
    defaultMessage: 'Discard your changes to this lesson and go back to SherabAI’s suggestion?',
    description: 'Asks before resetting a lesson.',
  },
  resetYes: {
    id: 'studio-extension.courseFromRecording.shape.resetYes',
    defaultMessage: 'Reset',
    description: 'Confirms resetting a lesson.',
  },
  resetCancel: {
    id: 'studio-extension.courseFromRecording.shape.resetCancel',
    defaultMessage: 'Cancel',
    description: 'Keeps the lesson as it is.',
  },
  playFrom: {
    id: 'studio-extension.courseFromRecording.shape.playFrom',
    defaultMessage: 'Play from {time}',
    description: 'Accessible name of the time of a transcript line: plays the recording from there.',
  },
  showTranscript: {
    id: 'studio-extension.courseFromRecording.shape.showTranscript',
    defaultMessage: 'Show transcript',
    description: 'Shows what was said in the lesson.',
  },
  hideTranscript: {
    id: 'studio-extension.courseFromRecording.shape.hideTranscript',
    defaultMessage: 'Hide transcript',
    description: 'Hides the lesson’s transcript.',
  },
  transcriptLoading: {
    id: 'studio-extension.courseFromRecording.shape.transcriptLoading',
    defaultMessage: 'Loading the transcript…',
    description: 'While the lesson’s transcript loads.',
  },
  transcriptError: {
    id: 'studio-extension.courseFromRecording.shape.transcriptError',
    defaultMessage: 'The transcript could not be loaded. Reload the page to try again.',
    description: 'When the lesson’s transcript could not be loaded.',
  },
  transcriptPart: {
    id: 'studio-extension.courseFromRecording.shape.transcriptPart',
    defaultMessage: '{speaker} · {duration}',
    description: 'A part of the lesson that was not written down, e.g. the translator.',
  },
});

export default messages;
