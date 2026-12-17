import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

import {
  apiErrorMessage, createJob, reuseRecording, uploadFile,
} from './api';

jest.mock('@edx/frontend-platform', () => ({
  ...jest.requireActual('@edx/frontend-platform'),
  getConfig: () => ({ STUDIO_BASE_URL: 'https://studio.example' }),
}));
jest.mock('@edx/frontend-platform/auth', () => ({ getAuthenticatedHttpClient: jest.fn() }));

describe('apiErrorMessage', () => {
  it('uses Studio\'s error, or the first field error', () => {
    expect(apiErrorMessage({ response: { data: { error: 'Job not found.' } } }, 'x')).toBe('Job not found.');
    expect(apiErrorMessage({ response: { data: { details: { teacher: ['Required.'] } } } }, 'x')).toBe('Required.');
  });

  it('never shows an error page to the author', () => {
    const page = '<html><head><title>502 Bad Gateway</title></head></html>';
    expect(apiErrorMessage({ response: { data: page } }, 'Try again later.')).toBe('Try again later.');
    expect(apiErrorMessage(new Error('Network Error'), 'Try again later.')).toBe('Try again later.');
  });
});

describe('creating a job with prayer texts', () => {
  const post = jest.fn();
  const details = { teacher: 'Geshe Tenzin', multipleSpeakers: true, teacherLanguage: 'bo' as const };
  const recording = new File(['audio'], 'Day 1.mp3', { type: 'audio/mpeg' });

  beforeEach(() => {
    post.mockReset().mockResolvedValue({ data: { job: { id: 'job-1', prayer_texts: [] }, upload: {} } });
    (getAuthenticatedHttpClient as jest.Mock).mockReturnValue({ post });
  });

  it('is plain JSON without files, with any kept prayers', async () => {
    await createJob({
      courseId: 'c', file: recording, contentType: 'audio/mpeg', details,
    });
    expect(post.mock.calls[0][1]).not.toHaveProperty('keep_prayers');

    await createJob({
      courseId: 'c', file: recording, contentType: 'audio/mpeg', details, prayers: { files: [], keep: ['p1'] },
    });
    expect(post.mock.calls[1][1]).toMatchObject({ filename: 'Day 1.mp3', keep_prayers: ['p1'] });
  });

  it('is multipart with files: the JSON in "data", each file as "prayer_files"', async () => {
    const prayer = new File(['ཀ'], 'Heart Sutra.txt', { type: 'text/plain' });
    await createJob({
      courseId: 'c', file: recording, contentType: 'audio/mpeg', details, prayers: { files: [prayer], keep: ['p1'] },
    });

    const [url, form] = post.mock.calls[0];
    expect(url).toBe('https://studio.example/api/course-from-recording/v1/jobs/');
    expect(form).toBeInstanceOf(FormData);
    expect(JSON.parse(form.get('data'))).toMatchObject({ course_id: 'c', keep_prayers: ['p1'], consent: true });
    expect((form.getAll('prayer_files')[0] as File).name).toBe('Heart Sutra.txt');
  });

  it('works the same when reusing a kept recording', async () => {
    post.mockResolvedValue({ data: { job: { id: 'job-2' } } });
    const prayer = new File(['ཀ'], 'Refuge.docx');
    await reuseRecording('job-1', details, { files: [prayer] });

    const [url, form] = post.mock.calls[0];
    expect(url).toBe('https://studio.example/api/course-from-recording/v1/jobs/job-1/reuse-recording/');
    expect(JSON.parse(form.get('data'))).toMatchObject({ consent: true, details: { teacher: 'Geshe Tenzin' } });
  });
});

it('stops sending the recording when the upload is cancelled', async () => {
  const send = jest.spyOn(XMLHttpRequest.prototype, 'send').mockImplementation(() => {});
  const abort = jest.spyOn(XMLHttpRequest.prototype, 'abort').mockImplementation(function stop(this: XMLHttpRequest) {
    this.onabort?.(new ProgressEvent('abort'));
  });
  const controller = new AbortController();
  const target = { method: 'PUT', url: 'https://s3.example/signed', headers: {} };
  const upload = uploadFile(target, new File(['audio'], 'Day 1.mp3'), jest.fn(), controller.signal);
  expect(send).toHaveBeenCalled();

  controller.abort();

  await expect(upload).rejects.toThrow('Upload stopped');
  expect(abort).toHaveBeenCalled();
});
