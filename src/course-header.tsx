import { createContext, useContext, useEffect } from 'react';

/** The course a page is about, for the Studio header's course title (as on Studio's own course pages). */
export interface HeaderCourse {
  /** The course key, e.g. course-v1:Org+Number+Run. */
  id: string;
  /** The course's name; the key's org and number show above it. */
  title: string;
}

/** Set by the app around its pages; does nothing where there is no header (e.g. in a page's tests). */
export const CourseHeaderContext = createContext<(course: HeaderCourse | null) => void>(() => {});

/** The course key's org and number, shown small over the course's name in the header. */
export const courseKeyParts = (courseId: string) => {
  const [org = '', number = ''] = courseId.replace(/^course-v1:/, '').split('+');
  return { org, number };
};

/** Shows ``course`` in the Studio header while the calling page is open (nothing while it is null). */
export const useCourseHeader = (course: HeaderCourse | null) => {
  const setCourse = useContext(CourseHeaderContext);
  useEffect(() => {
    setCourse(course);
    return () => setCourse(null);
  }, [setCourse, course?.id, course?.title]); // eslint-disable-line react-hooks/exhaustive-deps
};
