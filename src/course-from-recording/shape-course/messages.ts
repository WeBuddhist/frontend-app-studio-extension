import { defineMessages } from '@edx/frontend-platform/i18n';

const messages = defineMessages({
  title: {
    id: 'studio-extension.courseFromRecording.shape.title',
    defaultMessage: 'Shape your course',
    description: 'Title of the screen where the author shapes the suggested course.',
  },
  intro: {
    id: 'studio-extension.courseFromRecording.shape.intro',
    defaultMessage: 'We suggested lessons from natural breaks in the teaching. Rename them, switch off any you don’t want, and check the summaries and questions. Each lesson becomes four pages in the course: Listen, Key points, Check and Reflect.',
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
  edit: {
    id: 'studio-extension.courseFromRecording.shape.edit',
    defaultMessage: 'Edit',
    description: 'Opens a lesson’s summary and questions.',
  },
  close: {
    id: 'studio-extension.courseFromRecording.shape.close',
    defaultMessage: 'Close',
    description: 'Closes a lesson’s summary and questions.',
  },
  editLesson: {
    id: 'studio-extension.courseFromRecording.shape.editLesson',
    defaultMessage: 'Edit the lesson “{title}”',
    description: 'Accessible name of a lesson’s Edit button.',
  },
  summary: {
    id: 'studio-extension.courseFromRecording.shape.summary',
    defaultMessage: 'Summary',
    description: 'Label of a lesson’s summary.',
  },
  keyPoints: {
    id: 'studio-extension.courseFromRecording.shape.keyPoints',
    defaultMessage: 'Key points',
    description: 'Heading of a lesson’s key points.',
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
  questions: {
    id: 'studio-extension.courseFromRecording.shape.questions',
    defaultMessage: 'Practice questions',
    description: 'Heading of a lesson’s multiple-choice questions (not graded).',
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
    defaultMessage: 'Why it’s right (optional)',
    description: 'Placeholder of the box for why the right answer is right.',
  },
  removeQuestion: {
    id: 'studio-extension.courseFromRecording.shape.removeQuestion',
    defaultMessage: 'Remove question {number}',
    description: 'Removes a question from a lesson.',
  },
  reflection: {
    id: 'studio-extension.courseFromRecording.shape.reflection',
    defaultMessage: 'Reflection questions',
    description: 'Heading of a lesson’s open questions to reflect on.',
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
  keepRightAnswer: {
    id: 'studio-extension.courseFromRecording.shape.keepRightAnswer',
    defaultMessage: 'Option {number} is the right answer. Pick another right answer before removing it.',
    description: 'Label of the disabled remove button of the option marked as the right answer.',
  },
  moveUp: {
    id: 'studio-extension.courseFromRecording.shape.moveUp',
    defaultMessage: 'Move {item} up',
    description: 'Moves a key point, question or reflection question one place up.',
  },
  moveDown: {
    id: 'studio-extension.courseFromRecording.shape.moveDown',
    defaultMessage: 'Move {item} down',
    description: 'Moves a key point, question or reflection question one place down.',
  },
  questionItem: {
    id: 'studio-extension.courseFromRecording.shape.questionItem',
    defaultMessage: 'question {number}',
    description: 'Names a practice question in the move buttons, e.g. “Move question 2 up”.',
  },
  reset: {
    id: 'studio-extension.courseFromRecording.shape.reset',
    defaultMessage: 'Reset to suggestion',
    description: 'Puts the lesson back as SherabAI suggested it.',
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
  listen: {
    id: 'studio-extension.courseFromRecording.shape.listen',
    defaultMessage: 'Listen to “{title}”',
    description: 'Plays the lesson’s part of the recording.',
  },
  stop: {
    id: 'studio-extension.courseFromRecording.shape.stop',
    defaultMessage: 'Stop',
    description: 'Stops playing the lesson’s part of the recording.',
  },
  listenNote: {
    id: 'studio-extension.courseFromRecording.shape.listenNote',
    defaultMessage: '▶ plays a lesson’s part of the recording, teacher and translator together. Its audio in the course may start or end a second differently.',
    description: 'Explains the play buttons of the lessons.',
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
