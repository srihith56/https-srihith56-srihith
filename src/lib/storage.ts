import type { StudentProfile, StudentWorkspaceState } from '../types';

const STORAGE_KEY = 'northstar_student_workspace_v1';

export const EMPTY_PROFILE: StudentProfile = {
  name: '',
  academicStage: 'Junior / 3rd Year',
  major: '',
  targetRole: '',
  targetTimeline: 'Next 6 months',
  weeklyHours: 8,
  currentSkills: '',
  interests: '',
  challenges: '',
  learningStyle: 'Hands-on projects with clear feedback',
};

export const INITIAL_EMPTY_STATE: StudentWorkspaceState = {
  hasOnboarded: false,
  profile: EMPTY_PROFILE,
  companionGreeting: '',
  northStarSummary: '',
  coreStrengths: [],
  skills: [],
  phases: [],
  focusActions: [],
  checkIns: [],
  memoryNotes: [],
  chatMessages: [],
  artifactReviews: [],
  lastUpdated: new Date().toISOString(),
};

export interface SamplePreset {
  label: string;
  subtitle: string;
  profile: StudentProfile;
}

export const SAMPLE_STUDENT_PRESETS: SamplePreset[] = [
  {
    label: 'Maya Chen · Computer Science Junior',
    subtitle: 'Aiming for Product Engineer Internship in 5 months',
    profile: {
      name: 'Maya Chen',
      academicStage: 'Junior / 3rd Year',
      major: 'Computer Science & Cognitive Science',
      targetRole: 'Product Software Engineer (Full-Stack)',
      targetTimeline: 'Next 5 months (Summer Internship Recruiting)',
      weeklyHours: 10,
      currentSkills: 'TypeScript, React basics, Python coursework, SQL fundamentals',
      interests: 'Human-centered tools, fast interactive UIs, accessibility, clean API design',
      challenges: 'Balancing midterms with building one standout portfolio project and freezing up during live coding interviews.',
      learningStyle: 'Building real end-to-end projects and talking through edge cases step by step',
    },
  },
  {
    label: 'Jordan Patel · Economics Senior',
    subtitle: 'Pivoting into Data & Product Analytics in 4 months',
    profile: {
      name: 'Jordan Patel',
      academicStage: 'Senior / Final Year',
      major: 'Economics with Statistics Minor',
      targetRole: 'Associate Product & Data Analyst',
      targetTimeline: 'Next 4 months (New Grad Recruiting)',
      weeklyHours: 8,
      currentSkills: 'Excel modeling, R statistical analysis, basic SQL queries, econometrics',
      interests: 'Consumer fintech, experimentation/A-B testing, turning messy datasets into product decisions',
      challenges: 'No formal tech internship yet; unsure how to translate academic research into business metrics.',
      learningStyle: 'Structured weekly milestones with real-world case exercises',
    },
  },
  {
    label: 'Elena Ortiz · Industrial Design Sophomore',
    subtitle: 'Targeting UX Design & Design Systems Internship',
    profile: {
      name: 'Elena Ortiz',
      academicStage: 'Sophomore / 2nd Year',
      major: 'Industrial & Interaction Design',
      targetRole: 'Product / UX Designer',
      targetTimeline: 'Next 7 months',
      weeklyHours: 7,
      currentSkills: 'Figma wireframing, physical prototyping, user interviews, visual typography',
      interests: 'Educational software, tactile digital interfaces, design systems',
      challenges: 'Turning class studio work into concise, outcome-driven digital case studies.',
      learningStyle: 'Visual critique, iterative drafts, and short actionable feedback loops',
    },
  },
];

export function loadWorkspaceState(): StudentWorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_EMPTY_STATE;
    const parsed = JSON.parse(raw) as StudentWorkspaceState;
    if (!parsed || typeof parsed !== 'object') return INITIAL_EMPTY_STATE;
    return {
      ...INITIAL_EMPTY_STATE,
      ...parsed,
      profile: {
        ...EMPTY_PROFILE,
        ...(parsed.profile || {}),
      },
    };
  } catch {
    return INITIAL_EMPTY_STATE;
  }
}

export function saveWorkspaceState(state: StudentWorkspaceState): void {
  try {
    const next: StudentWorkspaceState = {
      ...state,
      lastUpdated: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (err) {
    console.error('Unable to save workspace state:', err);
  }
}

export function clearWorkspaceState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.error('Unable to clear workspace state:', err);
  }
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
