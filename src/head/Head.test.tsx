import { readFileSync } from 'fs';

import { mergeConfig } from '@edx/frontend-platform';
import { IntlProvider } from '@edx/frontend-platform/i18n';
import { render, waitFor } from '@testing-library/react';

import Head from './Head';

const favicons = () => [...document.querySelectorAll('link[rel~="icon"]')].map((link) => link.getAttribute('href'));

it('gives the page the LMS\'s site name and favicon, with no other favicon for the browser to pick', async () => {
  document.head.innerHTML = new DOMParser().parseFromString(readFileSync('public/index.html', 'utf8'), 'text/html').head.innerHTML;
  mergeConfig({
    FAVICON_URL: 'https://lms.example.com/favicon.ico',
    SITE_NAME: 'Example Academy',
  });

  render(
    <IntlProvider locale="en">
      <Head />
    </IntlProvider>,
  );

  await waitFor(() => expect(document.title).toContain('Example Academy'));
  expect(favicons()).toEqual(['https://lms.example.com/favicon.ico']);
});
