/**
 * Student Authentication & Device Session Utilities
 * Frictionless one-time device authentication using enrolled WhatsApp number and Date of Birth.
 */

export const STUDENT_AUTH_KEY = 'epata_student_user';
export const STUDENT_AUTH_EVENT = 'epata_student_auth_changed';

export const DEFAULT_PROTECTED_PAGES = {
  portal: true,
  dashboard: true,
  messages: true,
  live: true,
  books: true
};

/**
 * Retrieve active student session from localStorage
 */
export function getStudentUser() {
  try {
    const raw = localStorage.getItem(STUDENT_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && (parsed.id || parsed.whatsapp_number)) {
      return parsed;
    }
  } catch (err) {
    console.warn('Failed to parse student user session:', err);
  }
  return null;
}

/**
 * Store student session in localStorage and broadcast event
 */
export function setStudentUser(studentData) {
  try {
    if (!studentData) {
      clearStudentUser();
      return;
    }
    const sessionData = {
      ...studentData,
      loggedInAt: Date.now()
    };
    localStorage.setItem(STUDENT_AUTH_KEY, JSON.stringify(sessionData));
    window.dispatchEvent(new CustomEvent(STUDENT_AUTH_EVENT, { detail: sessionData }));
    return sessionData;
  } catch (err) {
    console.error('Failed to save student user session:', err);
  }
}

/**
 * Clear student session and broadcast event
 */
export function clearStudentUser() {
  try {
    localStorage.removeItem(STUDENT_AUTH_KEY);
    window.dispatchEvent(new CustomEvent(STUDENT_AUTH_EVENT, { detail: null }));
  } catch (err) {
    console.error('Failed to clear student user session:', err);
  }
}

/**
 * Check if a student is currently authenticated on this device
 */
export function isStudentLoggedIn() {
  const user = getStudentUser();
  return Boolean(user && (user.id || user.whatsapp_number));
}

/**
 * Check whether a target page requires student login
 */
export function isPageProtected(viewId, pageAccessConfig = null) {
  if (!viewId) return false;
  const cleanId = String(viewId).toLowerCase().trim();

  // 1. Check custom Admin configuration from server / state
  if (pageAccessConfig && typeof pageAccessConfig[cleanId] === 'boolean') {
    return pageAccessConfig[cleanId];
  }

  // 2. Fallback to default protected pages
  if (DEFAULT_PROTECTED_PAGES[cleanId] !== undefined) {
    return DEFAULT_PROTECTED_PAGES[cleanId];
  }

  return false;
}

/**
 * Master catalog of pages that can be protected with student login
 */
export const AVAILABLE_PAGES_META = [
  {
    id: 'portal',
    label: 'Student Portal',
    desc: 'Student profile, enrolled batch details, and activity records',
    icon: 'UserCheck',
    defaultProtected: true
  },
  {
    id: 'dashboard',
    label: 'Student Dashboard',
    desc: 'Personal learning progress, reading streaks and bookmarks',
    icon: 'LayoutDashboard',
    defaultProtected: true
  },
  {
    id: 'messages',
    label: 'Messages & Broadcasts',
    desc: 'Direct announcements, urgent alerts and teacher messages',
    icon: 'Mail',
    defaultProtected: true
  },
  {
    id: 'live',
    label: 'Live Classes',
    desc: 'Google Meet live classroom sessions and schedules',
    icon: 'Radio',
    defaultProtected: true
  },
  {
    id: 'books',
    label: 'Books Library',
    desc: 'Classical Astrology library and reference texts for enrolled students',
    icon: 'BookMarked',
    defaultProtected: true
  },
  {
    id: 'library',
    label: 'Study Library',
    desc: 'Full digital reader, syllabus chapters and lessons',
    icon: 'BookOpen',
    defaultProtected: false
  },
  {
    id: 'videos',
    label: 'Video Lessons',
    desc: 'Recorded video gallery and topic-wise lectures',
    icon: 'Video',
    defaultProtected: false
  },
  {
    id: 'search',
    label: 'Transcript Search',
    desc: 'In-depth search across all lecture audio transcripts',
    icon: 'Search',
    defaultProtected: false
  },
  {
    id: 'faq',
    label: 'Q&A Hub (FAQ)',
    desc: 'Common questions and video explanations',
    icon: 'HelpCircle',
    defaultProtected: false
  },
  {
    id: 'about',
    label: 'About Me',
    desc: 'Teacher bio and project background information',
    icon: 'User',
    defaultProtected: false
  },
  {
    id: 'philosophy',
    label: 'Teaching Philosophy',
    desc: 'Pedagogical foundation and learning principles',
    icon: 'ScrollText',
    defaultProtected: false
  },
  {
    id: 'donate',
    label: 'Voluntary Support',
    desc: 'Contributions and community sponsorship',
    icon: 'Heart',
    defaultProtected: false
  }
];
