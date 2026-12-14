import { defineMessages } from '@edx/frontend-platform/i18n';

const messages = defineMessages({
  title: {
    id: 'studio-extension.courseFromRecording.ready.title',
    defaultMessage: 'Your draft course is ready',
    description: 'Title once the course has been added to Studio.',
  },
  intro: {
    id: 'studio-extension.courseFromRecording.ready.intro',
    defaultMessage: 'The subsections are in the course outline. Nothing is published yet, so learners can’t see them until you publish them there.',
    description: 'Explains that the course is an unpublished draft.',
  },
  sections: {
    id: 'studio-extension.courseFromRecording.ready.sections',
    defaultMessage: 'Sections',
    description: 'Label of the number of sections added.',
  },
  lessons: {
    id: 'studio-extension.courseFromRecording.ready.lessons',
    defaultMessage: 'Subsections',
    description: 'Label of the number of subsections added.',
  },
  audio: {
    id: 'studio-extension.courseFromRecording.ready.audio',
    defaultMessage: 'Audio',
    description: 'Label of how much subsection audio was added.',
  },
  audioMinutes: {
    id: 'studio-extension.courseFromRecording.ready.audioMinutes',
    defaultMessage: '{minutes} min',
    description: 'How much subsection audio was added.',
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
  lessonMeta: {
    id: 'studio-extension.courseFromRecording.ready.lessonMeta',
    defaultMessage: '{minutes} min of audio',
    description: 'Under a subsection added to the course: how long its audio is.',
  },
  draft: {
    id: 'studio-extension.courseFromRecording.ready.draft',
    defaultMessage: 'Draft',
    description: 'Badge: the subsection is not published.',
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
