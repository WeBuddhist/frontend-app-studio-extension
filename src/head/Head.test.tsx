import { mergeConfig } from '@edx/frontend-platform';
import { IntlProvider } from '@edx/frontend-platform/i18n';
import { render, waitFor } from '@testing-library/react';

import Head from './Head';

it('gives the page the favicon and site name the LMS configures at run time', async () => {
  mergeConfig({
    FAVICON_URL: 'https://lms.example.com/favicon.ico',
    SITE_NAME: 'Example Academy',
  });

  render(
    <IntlProvider locale="en">
      <Head />
    </IntlProvider>,
  );

  await waitFor(() => {
    expect(document.querySelector('link[rel="shortcut icon"]')?.getAttribute('href')).toBe('https://lms.example.com/favicon.ico');
  });
  expect(document.title).toContain('Example Academy');
});
