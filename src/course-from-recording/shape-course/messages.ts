import { defineMessages } from '@edx/frontend-platform/i18n';

const messages = defineMessages({
  title: {
    id: 'studio-extension.courseFromRecording.shape.title',
    defaultMessage: 'Shape your course',
    description: 'Title of the screen where the author shapes the suggested course.',
  },
  intro: {
    id: 'studio-extension.courseFromRecording.shape.intro',
    defaultMessage: 'Check what SherabAI wrote for each subsection, fix anything that isn’t right, and switch off any you don’t want.',
    description: 'Under the Shape your course title: what to do on the screen.',
  },
  sectionLabel: {
    id: 'studio-extension.courseFromRecording.shape.sectionLabel',
    defaultMessage: 'Section {number}',
    description: 'Label above a section’s title: its number in the course outline.',
  },
  subsectionLabel: {
    id: 'studio-extension.courseFromRecording.shape.subsectionLabel',
    defaultMessage: 'Subsection {number}',
    description: 'Label above a subsection’s title: its place in its section in the course outline.',
  },
  subsectionNotAdded: {
    id: 'studio-extension.courseFromRecording.shape.subsectionNotAdded',
    defaultMessage: 'Subsection · not added',
    description: 'Label above the title of a subsection that is switched off.',
  },
  collapseAllUnits: {
    id: 'studio-extension.courseFromRecording.shape.collapseAllUnits',
    defaultMessage: 'Collapse all',
    description: 'Link over an open subsection’s units: fold them all away, so only their headers show.',
  },
  expandAllUnits: {
    id: 'studio-extension.courseFromRecording.shape.expandAllUnits',
    defaultMessage: 'Expand all',
    description: 'Link over an open subsection’s units, when all are folded away: open them all again.',
  },
  outlineLabel: {
    id: 'studio-extension.courseFromRecording.shape.outlineLabel',
    defaultMessage: 'Course outline',
    description: 'For screen readers: the outline of the sections and subsections beside the screen.',
  },
  outlineTitle: {
    id: 'studio-extension.courseFromRecording.shape.outlineTitle',
    defaultMessage: 'Outline',
    description: 'Heading of the outline of the sections and subsections beside the screen.',
  },
  outlineNotAdded: {
    id: 'studio-extension.courseFromRecording.shape.outlineNotAdded',
    defaultMessage: 'Not added',
    description: 'In the outline, instead of "Section N": a section with no subsection kept.',
  },
  outlineNoTitle: {
    id: 'studio-extension.courseFromRecording.shape.outlineNoTitle',
    defaultMessage: 'No title yet',
    description: 'In the outline: a section or subsection whose title is empty.',
  },
  unitLabel: {
    id: 'studio-extension.courseFromRecording.shape.unitLabel',
    defaultMessage: 'Unit {number}',
    description: 'Label above a unit’s name (Listen, Key points, Check, Reflect): its place in the subsection.',
  },
  sectionNotAdded: {
    id: 'studio-extension.courseFromRecording.shape.sectionNotAdded',
    defaultMessage: 'Section · not added, no subsection kept',
    description: 'Label above the title of a section whose subsections are all switched off.',
  },
  addedAfter: {
    id: 'studio-extension.courseFromRecording.shape.addedAfter',
    defaultMessage: 'It’s added after the {count, plural, one {# section} other {# sections}} already in this course.',
    description: 'Shown when the recording is added to a course that already has sections.',
  },
  splitInto: {
    id: 'studio-extension.courseFromRecording.shape.splitInto',
    defaultMessage: 'This recording is in {count} sections.',
    description: 'Above the sections: how many sections the recording is in now (as suggested, or as the author regrouped them).',
  },
  startSection: {
    id: 'studio-extension.courseFromRecording.shape.startSection',
    defaultMessage: 'Start a new section here',
    description: 'In a subsection’s ⋯ menu: split its section at this subsection.',
  },
  startSectionDescription: {
    id: 'studio-extension.courseFromRecording.shape.startSectionDescription',
    defaultMessage: 'This subsection and the ones after it become a new section',
    description: 'Under "Start a new section here": what it does.',
  },
  moveToPrevious: {
    id: 'studio-extension.courseFromRecording.shape.moveToPrevious',
    defaultMessage: 'Move to the previous section',
    description: 'In the ⋯ menu of a section’s first subsection: move it to the end of the section above.',
  },
  moveToPreviousDescription: {
    id: 'studio-extension.courseFromRecording.shape.moveToPreviousDescription',
    defaultMessage: 'It joins the end of the section above',
    description: 'Under "Move to the previous section": what it does.',
  },
  moveToNext: {
    id: 'studio-extension.courseFromRecording.shape.moveToNext',
    defaultMessage: 'Move to the next section',
    description: 'In the ⋯ menu of a section’s last subsection: move it to the start of the section below.',
  },
  moveToNextDescription: {
    id: 'studio-extension.courseFromRecording.shape.moveToNextDescription',
    defaultMessage: 'It joins the start of the section below',
    description: 'Under "Move to the next section": what it does.',
  },
  mergeUp: {
    id: 'studio-extension.courseFromRecording.shape.mergeUp',
    defaultMessage: 'Merge with the section above',
    description: 'In a section’s ⋯ menu: its subsections join the section above.',
  },
  mergeUpDescription: {
    id: 'studio-extension.courseFromRecording.shape.mergeUpDescription',
    defaultMessage: 'Its subsections join the section above, and its title is dropped',
    description: 'Under "Merge with the section above": what it does.',
  },
  sectionFull: {
    id: 'studio-extension.courseFromRecording.shape.sectionFull',
    defaultMessage: 'A section can hold at most {max} subsections',
    description: 'Under a greyed-out regrouping action: why it can’t be done.',
  },
  tooManySections: {
    id: 'studio-extension.courseFromRecording.shape.tooManySections',
    defaultMessage: 'A course from one recording can have at most {max} sections',
    description: 'Under a greyed-out "Start a new section here": why it can’t be done.',
  },
  sectionMore: {
    id: 'studio-extension.courseFromRecording.shape.sectionMore',
    defaultMessage: 'More for section {number}',
    description: 'Accessible name of a section’s ⋯ button, which opens its menu (Merge with the section above).',
  },
  regroupedStart: {
    id: 'studio-extension.courseFromRecording.shape.regroupedStart',
    defaultMessage: 'New section started. Give it a title.',
    description: 'Short notice after "Start a new section here", with an Undo button.',
  },
  regroupedMove: {
    id: 'studio-extension.courseFromRecording.shape.regroupedMove',
    defaultMessage: 'Subsection moved to another section.',
    description: 'Short notice after a subsection is moved to the previous or next section, with an Undo button.',
  },
  regroupedMerge: {
    id: 'studio-extension.courseFromRecording.shape.regroupedMerge',
    defaultMessage: 'Sections merged.',
    description: 'Short notice after two sections are merged, with an Undo button.',
  },
  combineNext: {
    id: 'studio-extension.courseFromRecording.shape.combineNext',
    defaultMessage: 'Combine with the next subsection',
    description: 'Menu item: SherabAI writes this subsection and the next one again as one.',
  },
  combineNextDescription: {
    id: 'studio-extension.courseFromRecording.shape.combineNextDescription',
    defaultMessage: 'SherabAI writes the two again as one subsection',
    description: 'Under "Combine with the next subsection" in the menu.',
  },
  combineKeptOnly: {
    id: 'studio-extension.courseFromRecording.shape.combineKeptOnly',
    defaultMessage: 'Switch both subsections on to combine them.',
    description: 'Why "Combine with the next subsection" can’t be chosen: one of the two is switched off.',
  },
  rewriteBusy: {
    id: 'studio-extension.courseFromRecording.shape.rewriteBusy',
    defaultMessage: 'SherabAI is writing some subsections again. Wait for it to finish.',
    description: 'Why a menu item can’t be chosen while SherabAI combines or splits subsections.',
  },
  combineConfirm: {
    id: 'studio-extension.courseFromRecording.shape.combineConfirm',
    defaultMessage: 'SherabAI will write “{first}” and “{second}” as one new subsection. Changes you made to these two will be replaced.',
    description: 'Asked before SherabAI combines two subsections.',
  },
  combineYes: {
    id: 'studio-extension.courseFromRecording.shape.combineYes',
    defaultMessage: 'Combine',
    description: 'Button: SherabAI combines the two subsections.',
  },
  combining: {
    id: 'studio-extension.courseFromRecording.shape.combining',
    defaultMessage: 'SherabAI is writing these two subsections as one. You can keep working on the rest.',
    description: 'Shown on two subsections while SherabAI combines them.',
  },
  rewriteError: {
    id: 'studio-extension.courseFromRecording.shape.rewriteError',
    defaultMessage: 'SherabAI couldn’t write these subsections. Try again.',
    description: 'Shown when combining or splitting subsections failed.',
  },
  rewriteTryAgain: {
    id: 'studio-extension.courseFromRecording.shape.rewriteTryAgain',
    defaultMessage: 'Try again',
    description: 'Button: ask SherabAI to combine or split the subsections again.',
  },
  rewriteDismiss: {
    id: 'studio-extension.courseFromRecording.shape.rewriteDismiss',
    defaultMessage: 'Dismiss',
    description: 'Button (an ×): hides the message that combining or splitting failed.',
  },
  regroupedCombine: {
    id: 'studio-extension.courseFromRecording.shape.regroupedCombine',
    defaultMessage: 'SherabAI combined the two subsections.',
    description: 'Notice once two subsections are combined into one, with Undo.',
  },
  splitting: {
    id: 'studio-extension.courseFromRecording.shape.splitting',
    defaultMessage: 'SherabAI is writing this subsection again as two. You can keep working on the rest.',
    description: 'Shown on a subsection while SherabAI splits it.',
  },
  moving: {
    id: 'studio-extension.courseFromRecording.shape.moving',
    defaultMessage: 'SherabAI is writing these two subsections again from their new lines. You can keep working on the rest.',
    description: 'Shown on two subsections while SherabAI writes them again with the line between them moved.',
  },
  regroupedMoveLine: {
    id: 'studio-extension.courseFromRecording.shape.regroupedMoveLine',
    defaultMessage: 'SherabAI moved the line between the two subsections.',
    description: 'Notice once the line between two subsections is moved, with Undo.',
  },
  transcriptTitle: {
    id: 'studio-extension.courseFromRecording.shape.transcriptTitle',
    defaultMessage: 'Transcript',
    description: 'The name of the transcript row in the Listen unit.',
  },
  transcriptNoteCut: {
    id: 'studio-extension.courseFromRecording.shape.transcriptNoteCut',
    defaultMessage: 'What the teacher says, line by line. Split this subsection or change where the next one starts from here.',
    description: 'Under "Transcript" in the Listen unit, for a subsection that is kept.',
  },
  transcriptNote: {
    id: 'studio-extension.courseFromRecording.shape.transcriptNote',
    defaultMessage: 'What the teacher says, line by line.',
    description: 'Under "Transcript" in the Listen unit, for a subsection that is switched off.',
  },
  transcriptShow: {
    id: 'studio-extension.courseFromRecording.shape.transcriptShow',
    defaultMessage: 'Show',
    description: 'At the end of the transcript row, while it is closed.',
  },
  transcriptHide: {
    id: 'studio-extension.courseFromRecording.shape.transcriptHide',
    defaultMessage: 'Hide',
    description: 'At the end of the transcript row, while it is open.',
  },
  cutToolsLabel: {
    id: 'studio-extension.courseFromRecording.shape.cutToolsLabel',
    defaultMessage: 'Edit with the transcript',
    description: 'Heading over the tools that edit a subsection with its transcript.',
  },
  cutSplitButton: {
    id: 'studio-extension.courseFromRecording.shape.cutSplitButton',
    defaultMessage: 'Split this subsection',
    description: 'Button over the transcript: choose a line to split the subsection at.',
  },
  cutSplitDoes: {
    id: 'studio-extension.courseFromRecording.shape.cutSplitDoes',
    defaultMessage: 'Cut it in two at a line you choose',
    description: 'Under "Split this subsection": what it does.',
  },
  cutMoveDoes: {
    id: 'studio-extension.courseFromRecording.shape.cutMoveDoes',
    defaultMessage: 'Move lines between this subsection and subsection {number}',
    description: 'Under "Change where subsection N starts": what it does.',
  },
  cutMoveButton: {
    id: 'studio-extension.courseFromRecording.shape.cutMoveButton',
    defaultMessage: 'Change where subsection {number} starts',
    description: 'Button over the transcript: choose the line the next subsection starts with.',
  },
  cutSplitTitle: {
    id: 'studio-extension.courseFromRecording.shape.cutSplitTitle',
    defaultMessage: 'Split subsection {current} in two',
    description: 'Heading over the transcript, when splitting the subsection.',
  },
  cutSplitHelp: {
    id: 'studio-extension.courseFromRecording.shape.cutSplitHelp',
    defaultMessage: 'Choose the line the new subsection {number} starts with. The lines above it stay in subsection {current}.',
    description: 'Under the heading, when splitting a subsection.',
  },
  cutMoveTitle: {
    id: 'studio-extension.courseFromRecording.shape.cutMoveTitle',
    defaultMessage: 'Change where subsection {number} starts',
    description: 'Heading over the transcripts of two subsections, when moving the line between them.',
  },
  cutMoveHelp: {
    id: 'studio-extension.courseFromRecording.shape.cutMoveHelp',
    defaultMessage: 'Choose the line subsection {number} starts with. The lines above it go to subsection {current}.',
    description: 'Under the heading, when moving the line between two subsections.',
  },
  cutPart: {
    id: 'studio-extension.courseFromRecording.shape.cutPart',
    defaultMessage: 'Subsection {number}',
    description: 'Over the first lines, when cutting a subsection.',
  },
  cutStartsHere: {
    id: 'studio-extension.courseFromRecording.shape.cutStartsHere',
    defaultMessage: 'Subsection {number} starts here',
    description: 'Over the line the next subsection starts with, when cutting.',
  },
  cutStartsNow: {
    id: 'studio-extension.courseFromRecording.shape.cutStartsNow',
    defaultMessage: 'Starts here now',
    description: 'On the line the next subsection starts with now, when changing where it starts.',
  },
  cutNewStart: {
    id: 'studio-extension.courseFromRecording.shape.cutNewStart',
    defaultMessage: 'New start',
    description: 'On the line chosen for the next subsection to start with, when cutting.',
  },
  cutStartHere: {
    id: 'studio-extension.courseFromRecording.shape.cutStartHere',
    defaultMessage: 'Start here',
    description: 'Shown on a line that is pointed at, when cutting a subsection.',
  },
  cutLine: {
    id: 'studio-extension.courseFromRecording.shape.cutLine',
    defaultMessage: 'Start subsection {number} here: {time}',
    description: 'For screen readers: a line that can start the next subsection.',
  },
  cutSummary: {
    id: 'studio-extension.courseFromRecording.shape.cutSummary',
    defaultMessage: 'Subsection {current}: {first} · Subsection {number}: {second}. SherabAI writes both again; changes you made to them will be replaced.',
    description: 'Once the line is chosen: the two lengths, and what happens.',
  },
  cutSplitYes: {
    id: 'studio-extension.courseFromRecording.shape.cutSplitYes',
    defaultMessage: 'Split',
    description: 'Button: SherabAI splits the subsection in two at the line chosen.',
  },
  cutMoveYes: {
    id: 'studio-extension.courseFromRecording.shape.cutMoveYes',
    defaultMessage: 'Move the line',
    description: 'Button: SherabAI writes the two subsections again with the line between them moved.',
  },
  regroupedSplit: {
    id: 'studio-extension.courseFromRecording.shape.regroupedSplit',
    defaultMessage: 'SherabAI split the subsection in two.',
    description: 'Notice once a subsection is split in two, with Undo.',
  },
  waitForRewrite: {
    id: 'studio-extension.courseFromRecording.shape.waitForRewrite',
    defaultMessage: 'SherabAI is still writing some subsections. Create the course once it is done.',
    description: 'Why the course can’t be created yet.',
  },
  undo: {
    id: 'studio-extension.courseFromRecording.shape.undo',
    defaultMessage: 'Undo',
    description: 'Button in the notice after regrouping sections: puts them back as they were.',
  },
  oneSection: {
    id: 'studio-extension.courseFromRecording.shape.oneSection',
    defaultMessage: 'Make it one section',
    description: 'Switch: add every subsection of the recording to one section instead of the suggested ones.',
  },
  oneSectionTooBig: {
    id: 'studio-extension.courseFromRecording.shape.oneSectionTooBig',
    defaultMessage: 'One section can hold at most {max} subsections. Switch some off to make it one section.',
    description: 'Why the recording can’t be made one section.',
  },
  include: {
    id: 'studio-extension.courseFromRecording.shape.include',
    defaultMessage: 'Include the subsection “{title}”',
    description: 'Accessible name of the switch that keeps a subsection in the course.',
  },
  lessonTitle: {
    id: 'studio-extension.courseFromRecording.shape.lessonTitle',
    defaultMessage: 'Title of subsection {number}',
    description: 'Accessible name of a subsection’s title box.',
  },
  minutes: {
    id: 'studio-extension.courseFromRecording.shape.minutes',
    defaultMessage: '{minutes} min',
    description: 'How long a subsection’s audio is.',
  },
  review: {
    id: 'studio-extension.courseFromRecording.shape.review',
    defaultMessage: 'Review',
    description: 'Opens a subsection’s content and questions, written by SherabAI, for the author to check.',
  },
  close: {
    id: 'studio-extension.courseFromRecording.shape.close',
    defaultMessage: 'Close',
    description: 'Closes a subsection’s content and questions.',
  },
  reviewLesson: {
    id: 'studio-extension.courseFromRecording.shape.reviewLesson',
    defaultMessage: 'Review the subsection “{title}”',
    description: 'Accessible name of a subsection’s Review button.',
  },
  mainContent: {
    id: 'studio-extension.courseFromRecording.shape.mainContent',
    defaultMessage: 'Main content',
    description: 'Heading of a subsection’s main text: what the subsection teaches, written out (not a summary of it).',
  },
  keyPoints: {
    id: 'studio-extension.courseFromRecording.shape.keyPoints',
    defaultMessage: 'Key points',
    description: 'Heading of a subsection’s key points.',
  },
  questionsNote: {
    id: 'studio-extension.courseFromRecording.shape.questionsNote',
    defaultMessage: 'The practice questions: multiple choice, not graded. Mark the right answer of each.',
    description: 'Under the Check unit’s name: what the unit holds and what to do.',
  },
  reflectionNote: {
    id: 'studio-extension.courseFromRecording.shape.reflectionNote',
    defaultMessage: 'Questions for the learner to think over. Nothing is submitted.',
    description: 'Under the Reflect unit’s name: what the unit holds.',
  },
  unitListen: {
    id: 'studio-extension.courseFromRecording.shape.unitListen',
    defaultMessage: 'Listen',
    description: 'Name of the first unit of a subsection in the course, under its “Unit 1” label.',
  },
  unitKeyPoints: {
    id: 'studio-extension.courseFromRecording.shape.unitKeyPoints',
    defaultMessage: 'Key points',
    description: 'Name of the second unit of a subsection in the course, under its “Unit 2” label.',
  },
  unitCheck: {
    id: 'studio-extension.courseFromRecording.shape.unitCheck',
    defaultMessage: 'Check',
    description: 'Name of the third unit of a subsection in the course (the practice questions), under its “Unit 3” label.',
  },
  unitReflect: {
    id: 'studio-extension.courseFromRecording.shape.unitReflect',
    defaultMessage: 'Reflect',
    description: 'Name of the fourth unit of a subsection in the course (the reflection questions), under its “Unit 4” label.',
  },
  trackRecitation: {
    id: 'studio-extension.courseFromRecording.shape.trackRecitation',
    defaultMessage: 'Chanting and prayers',
    description: 'One of a subsection’s recordings on its Listen page: the chanting and prayers, shown first.',
  },
  prayersNote: {
    id: 'studio-extension.courseFromRecording.shape.prayersNote',
    defaultMessage: 'Prayers shown with the chanting: {names}',
    description: 'Under a subsection’s recordings: the prayer texts its chanting matched, shown in the course.',
  },
  trackTeacher: {
    id: 'studio-extension.courseFromRecording.shape.trackTeacher',
    defaultMessage: 'Teacher, in Tibetan',
    description: 'One of a subsection’s recordings on its Listen page: the teacher’s parts only.',
  },
  trackTranslator: {
    id: 'studio-extension.courseFromRecording.shape.trackTranslator',
    defaultMessage: 'Translator',
    description: 'One of a subsection’s recordings on its Listen page: the translator’s parts.',
  },
  trackWhole: {
    id: 'studio-extension.courseFromRecording.shape.trackWhole',
    defaultMessage: 'Teacher and translator',
    description: 'The subsection as recorded, when the transcript (which tells the voices apart) can’t be loaded.',
  },
  playTrack: {
    id: 'studio-extension.courseFromRecording.shape.playTrack',
    defaultMessage: 'Play “{track}”, {time} of {total}',
    description: 'Accessible name of a recording’s play button on a subsection’s Listen page, with where it is.',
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
    description: 'Under a subsection’s two recordings: how they are played before the course is made.',
  },
  tracksLoading: {
    id: 'studio-extension.courseFromRecording.shape.tracksLoading',
    defaultMessage: 'Loading the recordings…',
    description: 'While the transcript, which tells the two recordings apart, loads.',
  },
  unitLeftOut: {
    id: 'studio-extension.courseFromRecording.shape.unitLeftOut',
    defaultMessage: 'Empty, so this unit won’t be in the course.',
    description: 'On a unit of a subsection with nothing in it: it is left out of the course.',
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
    description: 'Adds an empty key point to a subsection.',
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
    description: 'Removes a question from a subsection.',
  },
  reflectionQuestion: {
    id: 'studio-extension.courseFromRecording.shape.reflectionQuestion',
    defaultMessage: 'Reflection question {number}',
    description: 'Accessible name of a reflection question’s box.',
  },
  addReflection: {
    id: 'studio-extension.courseFromRecording.shape.addReflection',
    defaultMessage: 'Add a reflection question',
    description: 'Adds an empty reflection question to a subsection.',
  },
  remove: {
    id: 'studio-extension.courseFromRecording.shape.remove',
    defaultMessage: 'Remove {item}',
    description: 'Accessible name of the button that removes a key point or reflection question.',
  },
  count: {
    id: 'studio-extension.courseFromRecording.shape.count',
    defaultMessage: '{lessons, plural, one {# subsection} other {# subsections}} · {minutes} min of audio',
    description: 'How many subsections are kept and how much audio they have.',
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
  sectionTitleMissing: {
    id: 'studio-extension.courseFromRecording.shape.sectionTitleMissing',
    defaultMessage: 'Give this section a title.',
    description: 'Shown under a section title box that is empty.',
  },
  problemSectionTooBig: {
    id: 'studio-extension.courseFromRecording.shape.problemSectionTooBig',
    defaultMessage: 'A section can hold at most 50 subsections. Start a new section at one of them.',
    description: 'Why changes can’t be saved yet: a section has too many subsections.',
  },
  problemOneSectionTooBig: {
    id: 'studio-extension.courseFromRecording.shape.problemOneSectionTooBig',
    defaultMessage: 'One section can hold at most 50 subsections. Switch some off, or turn off “Make it one section”.',
    description: 'Why changes can’t be saved yet.',
  },
  problemLessonTitle: {
    id: 'studio-extension.courseFromRecording.shape.problemLessonTitle',
    defaultMessage: 'Every subsection needs a title.',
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
    defaultMessage: 'Keep at least one subsection.',
    description: 'Error when every subsection is switched off.',
  },
  approveFirst: {
    id: 'studio-extension.courseFromRecording.shape.approveFirst',
    defaultMessage: 'Confirm the teacher or their office has reviewed the outline first.',
    description: 'Error when the review checkbox isn’t ticked.',
  },
  create: {
    id: 'studio-extension.courseFromRecording.shape.create',
    defaultMessage: 'Create draft course',
    description: 'Button: cut the subsection audio and add the course to Studio as a draft.',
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
    description: 'Adds an empty practice question to the subsection.',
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
    description: 'In a subsection’s ⋯ menu: puts the subsection back as SherabAI suggested it.',
  },
  resetDescription: {
    id: 'studio-extension.courseFromRecording.shape.resetDescription',
    defaultMessage: 'Undo your changes to this subsection',
    description: 'Under "Reset to SherabAI’s suggestion" in a subsection’s ⋯ menu: what it does.',
  },
  lessonMore: {
    id: 'studio-extension.courseFromRecording.shape.lessonMore',
    defaultMessage: 'More for “{title}”',
    description: 'Accessible name of a subsection’s ⋯ button, which opens its menu (Reset to SherabAI’s suggestion).',
  },
  resetConfirm: {
    id: 'studio-extension.courseFromRecording.shape.resetConfirm',
    defaultMessage: 'Discard your changes to this subsection and go back to SherabAI’s suggestion?',
    description: 'Asks before resetting a subsection.',
  },
  resetYes: {
    id: 'studio-extension.courseFromRecording.shape.resetYes',
    defaultMessage: 'Reset',
    description: 'Confirms resetting a subsection.',
  },
  resetCancel: {
    id: 'studio-extension.courseFromRecording.shape.resetCancel',
    defaultMessage: 'Cancel',
    description: 'Keeps the subsection as it is.',
  },
  pauseAt: {
    id: 'studio-extension.courseFromRecording.shape.pauseAt',
    defaultMessage: 'Pause, playing from {time}',
    description: 'Accessible name of the time of a transcript line while it is being heard: pauses the recording.',
  },
  playFrom: {
    id: 'studio-extension.courseFromRecording.shape.playFrom',
    defaultMessage: 'Play from {time}',
    description: 'Accessible name of the time of a transcript line: plays the recording from there.',
  },
  showTranscript: {
    id: 'studio-extension.courseFromRecording.shape.showTranscript',
    defaultMessage: 'Show transcript',
    description: 'Shows what was said in the subsection.',
  },
  hideTranscript: {
    id: 'studio-extension.courseFromRecording.shape.hideTranscript',
    defaultMessage: 'Hide transcript',
    description: 'Hides the subsection’s transcript.',
  },
  transcriptLoading: {
    id: 'studio-extension.courseFromRecording.shape.transcriptLoading',
    defaultMessage: 'Loading the transcript…',
    description: 'While the subsection’s transcript loads.',
  },
  transcriptError: {
    id: 'studio-extension.courseFromRecording.shape.transcriptError',
    defaultMessage: 'The transcript could not be loaded. Reload the page to try again.',
    description: 'When the subsection’s transcript could not be loaded.',
  },
  transcriptPrayer: {
    id: 'studio-extension.courseFromRecording.shape.transcriptPrayer',
    defaultMessage: '{speaker} · {name}',
    description: 'Over chanting matched to a prayer text, in a subsection’s transcript: who (Chanting) and the prayer.',
  },
  transcriptPart: {
    id: 'studio-extension.courseFromRecording.shape.transcriptPart',
    defaultMessage: '{speaker} · {duration}',
    description: 'A part of the subsection that was not written down, e.g. the translator.',
  },
});

export default messages;
