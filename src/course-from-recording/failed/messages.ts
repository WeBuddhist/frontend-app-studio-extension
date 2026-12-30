import { defineMessages } from '@edx/frontend-platform/i18n';

const messages = defineMessages({
  heading: {
    id: 'studio-extension.courseFromRecording.failed.heading',
    defaultMessage: 'Processing stopped',
    description: 'Heading shown when processing a recording failed.',
  },
  noReason: {
    id: 'studio-extension.courseFromRecording.failed.noReason',
    defaultMessage: 'Something went wrong. Please try again.',
    description: 'Shown when the failed job has no error message.',
  },
  retryHelp: {
    id: 'studio-extension.courseFromRecording.failed.retryHelp',
    defaultMessage: 'Try again picks up where it stopped.',
    description: 'Explains what the Try again button does: it continues from the step that stopped, without uploading the file again.',
  },
  retrying: {
    id: 'studio-extension.courseFromRecording.failed.retrying',
    defaultMessage: 'Starting…',
    description: 'Shown on the Try again button while the recording is put back in the queue.',
  },
  retry: {
    id: 'studio-extension.courseFromRecording.failed.retry',
    defaultMessage: 'Try again',
    description: 'Button that queues the failed recording again.',
  },
  uploadAnother: {
    id: 'studio-extension.courseFromRecording.failed.uploadAnother',
    defaultMessage: 'Upload a different recording',
    description: 'Button that goes back to the upload form.',
  },
  retryError: {
    id: 'studio-extension.courseFromRecording.failed.retryError',
    defaultMessage: 'The recording could not be restarted. Try again in a few minutes.',
    description: 'Error when retrying the failed recording did not work.',
  },
});

export default messages;
