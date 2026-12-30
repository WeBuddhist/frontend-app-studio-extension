import { defineMessages } from '@edx/frontend-platform/i18n';

const messages = defineMessages({
  title: {
    id: 'studio-extension.courseFromRecording.ready.title',
    defaultMessage: 'Your draft course is ready',
    description: 'Title once the course has been added to Studio.',
  },
  intro: {
    id: 'studio-extension.courseFromRecording.ready.intro',
    defaultMessage: 'It’s in the course outline. Learners can’t see it until you publish it there.',
    description: 'Under the title: where the course is, and that it is an unpublished draft.',
  },
  counts: {
    id: 'studio-extension.courseFromRecording.ready.counts',
    defaultMessage: '{sections, plural, one {# section} other {# sections}}, {lessons, plural, one {# subsection} other {# subsections}}, {length} of audio',
    description: 'Beside the heading of the list: how much was added. The length is “45 s” or “12 min”.',
  },
  outlineHeading: {
    id: 'studio-extension.courseFromRecording.ready.outlineHeading',
    defaultMessage: 'Added to the course outline',
    description: 'Heading above the list of sections and subsections added.',
  },
  sectionTitle: {
    id: 'studio-extension.courseFromRecording.ready.sectionTitle',
    defaultMessage: 'Section {number}: {title}',
    description: 'A section added to the course.',
  },
  minutes: {
    id: 'studio-extension.courseFromRecording.ready.minutes',
    defaultMessage: '{minutes} min',
    description: 'How much audio a subsection has, in whole minutes.',
  },
  seconds: {
    id: 'studio-extension.courseFromRecording.ready.seconds',
    defaultMessage: '{seconds} s',
    description: 'How much audio a subsection has, when it is less than a minute.',
  },
  someDeleted: {
    id: 'studio-extension.courseFromRecording.ready.someDeleted',
    defaultMessage: '{count, plural, one {# section} other {# sections}} from this recording {count, plural, one {has} other {have}} been deleted from the course since.',
    description: 'Under the sections the recording added, when the author has deleted some of them in Studio since.',
  },
  editThere: {
    id: 'studio-extension.courseFromRecording.ready.editThere',
    defaultMessage: 'To change a subsection, open it in the course outline. “Edit with SherabAI” works on these sections too.',
    description: 'Where to keep editing the course.',
  },
  openOutline: {
    id: 'studio-extension.courseFromRecording.ready.openOutline',
    defaultMessage: 'Open in course outline',
    description: 'Button: go to the course outline in Studio.',
  },
  addAnother: {
    id: 'studio-extension.courseFromRecording.ready.addAnother',
    defaultMessage: 'Add another recording',
    description: 'Button: upload another teaching recording, to add more sections to this course.',
  },
});

export default messages;
