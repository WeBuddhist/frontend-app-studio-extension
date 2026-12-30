import 'core-js/stable';
import 'regenerator-runtime/runtime';

import {
  APP_INIT_ERROR, APP_READY, getConfig, subscribe, initialize,
} from '@edx/frontend-platform';
import { AppProvider, ErrorPage } from '@edx/frontend-platform/react';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { Route, Routes } from 'react-router-dom';

import { StudioHeader } from '@edx/frontend-component-header';
import { StudioFooterSlot } from '@edx/frontend-component-footer';
import { CourseHeaderContext, courseKeyParts } from './course-header';
import type { HeaderCourse } from './course-header';
import Head from './head/Head';
import messages from './i18n';
import CourseFromRecordingPage from './course-from-recording/CourseFromRecordingPage';
import NotFoundPage from './not-found-page/NotFoundPage';

import './index.scss';

const queryClient = new QueryClient();

const container = document.getElementById('root');
const root = createRoot(container!);

/**
 * Studio's header over every page, with the page's course in it (its org and number, its name, a link to its
 * outline), as on Studio's own course pages. A page names its course with useCourseHeader.
 */
const App = () => {
  const [course, setCourse] = useState<HeaderCourse | null>(null);
  return (
    <CourseHeaderContext.Provider value={setCourse}>
      <Head />
      <StudioHeader
        title={course?.title ?? ''}
        {...(course ? courseKeyParts(course.id) : {})}
        outlineLink={course ? `${getConfig().STUDIO_BASE_URL}/course/${course.id}` : undefined}
        // The course's title shows only with the main menu; it has no menus of its own here.
        isHiddenMainMenu={!course}
        mainMenuDropdowns={[]}
        isNewHomePage={false}
      />
      <main id="main">
        {/* One route per tool; a tool's steps are screens inside its page, not separate routes. */}
        <Routes>
          <Route path="/course-from-recording/:courseId" element={<CourseFromRecordingPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <StudioFooterSlot />
    </CourseHeaderContext.Provider>
  );
};

subscribe(APP_READY, () => {
  root.render(
    <AppProvider>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </AppProvider>,
    document.getElementById('root'),
  );
});

subscribe(APP_INIT_ERROR, (error: { message: any }) => {
  root.render(<ErrorPage message={error.message} />, document.getElementById('root'));
});

initialize({
  messages,
  requireAuthenticatedUser: true,
});
