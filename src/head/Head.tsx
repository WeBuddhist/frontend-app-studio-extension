import { getConfig } from '@edx/frontend-platform';
import { useIntl } from '@edx/frontend-platform/i18n';
import { Helmet } from 'react-helmet';

import messages from './messages';

/**
 * The tab's title and favicon. public/index.html is filled in at build time, before the LMS's
 * configuration is known, so the site's own name and favicon have to be set here. It must not have a
 * favicon link of its own: the browser may show that one instead.
 */
const Head = () => {
  const intl = useIntl();
  return (
    <Helmet>
      <title>{intl.formatMessage(messages.pageTitle, { siteName: getConfig().SITE_NAME })}</title>
      <link rel="shortcut icon" href={getConfig().FAVICON_URL} type="image/x-icon" />
    </Helmet>
  );
};

export default Head;
