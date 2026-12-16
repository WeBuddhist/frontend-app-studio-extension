import { IntlProvider } from '@edx/frontend-platform/i18n';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import * as api from '../data/api';
import FailedScreen from './FailedScreen';
import messages from './messages';

jest.mock('../data/api', () => ({
  ...jest.requireActual('../data/api'),
  retryJob: jest.fn(),
}));

const mockedApi = api as jest.Mocked<typeof api>;

const REASON = 'The speech-to-text service isn’t responding right now. Please try again later.';
const failed = (error = REASON) => ({
  id: 'job-1', status: 'failed', originalFilename: 'test_teachings.mp3', error,
} as unknown as api.Job);

const text = (message: { defaultMessage?: string }) => message.defaultMessage as string;

const renderScreen = (job = failed()) => {
  const onRetried = jest.fn();
  const onUploadAnother = jest.fn();
  render(
    <IntlProvider locale="en">
      <FailedScreen job={job} onRetried={onRetried} onUploadAnother={onUploadAnother} />
    </IntlProvider>,
  );
  return { onRetried, onUploadAnother };
};

beforeEach(() => jest.resetAllMocks());

it('says what stopped, for which recording, in the service’s own words only', () => {
  renderScreen();

  expect(screen.getByRole('heading', { name: text(messages.heading) })).not.toBeNull();
  expect(screen.getByText('test_teachings.mp3')).not.toBeNull();
  expect(screen.getByText(REASON)).not.toBeNull();
  expect(screen.queryByText(/What went wrong/)).toBeNull();
  expect(screen.getByText(text(messages.retryHelp))).not.toBeNull();
});

it('has a plain reason when the service gave none', () => {
  renderScreen(failed(''));
  expect(screen.getByText(text(messages.noReason))).not.toBeNull();
});

it('tries again, and says so while it starts', async () => {
  let started: (job: api.Job) => void = () => {};
  mockedApi.retryJob.mockReturnValue(new Promise((resolve) => { started = resolve; }));
  const user = userEvent.setup();
  const { onRetried } = renderScreen();

  await user.click(screen.getByRole('button', { name: text(messages.retry) }));
  expect(screen.getByRole('button', { name: text(messages.retrying) })).toHaveProperty('disabled', true);

  started({ id: 'job-1', status: 'queued' } as api.Job);
  await waitFor(() => expect(onRetried).toHaveBeenCalledWith({ id: 'job-1', status: 'queued' }));
});

it('says when trying again didn’t work, and lets the author try once more', async () => {
  mockedApi.retryJob.mockRejectedValue(new Error('Network Error'));
  const user = userEvent.setup();
  renderScreen();

  await user.click(screen.getByRole('button', { name: text(messages.retry) }));

  expect(await screen.findByText(text(messages.retryError))).not.toBeNull();
  expect(screen.getByRole('button', { name: text(messages.retry) })).toHaveProperty('disabled', false);
});

it('can go back to upload a different recording', async () => {
  const user = userEvent.setup();
  const { onUploadAnother } = renderScreen();
  await user.click(screen.getByRole('button', { name: text(messages.uploadAnother) }));
  expect(onUploadAnother).toHaveBeenCalled();
});
