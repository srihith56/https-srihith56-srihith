export type AcademicStage =
  | 'Freshman / 1st Year'
  | 'Sophomore / 2nd Year'
  | 'Junior / 3rd Year'
  | 'Senior / Final Year'
  | 'Graduate / Masters'
  | 'Bootcamp / Self-Taught';

export interface StudentProfile {
  name: string;
  academicStage: AcademicStage | string;
  major: string;
  targetRole: string;
  targetTimeline: string;
  weeklyHours: number;
  currentSkills: string;
  interests: string;
  challenges: string;
  learningStyle: string;
}

export interface SkillNode {
  id: string;
  name: string;
  category: string;
  currentLevel: number; // 1 to 5
  targetLevel: number; // 1 to 5
  rationale: string;
}

export interface MilestoneTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface MilestoneGuide {
  approachSteps: string[];
  projectSpecOrExercise: string;
  pitfallsToAvoid: string[];
  readinessCheck: string;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  estimatedHours: number;
  skillFocus: string;
  deliverable: string;
  completed: boolean;
  tasks: MilestoneTask[];
  guide?: MilestoneGuide;
}

export interface RoadmapPhase {
  id: string;
  title: string;
  timeframe: string;
  objective: string;
  milestones: Milestone[];
}

export interface FocusAction {
  id: string;
  title: string;
  estimatedMinutes: number;
  whyItMatters: string;
  completed: boolean;
  createdAt: string;
}

export type CheckInMood = 'Energized' | 'Steady' | 'Stretched' | 'Stuck';

export interface CheckInEntry {
  id: string;
  date: string;
  mood: CheckInMood;
  reflection: string;
  mentorResponse: string;
  suggestedAction?: {
    title: string;
    estimatedMinutes: number;
    whyItMatters: string;
  };
  proposedMemoryUpdate?: {
    category: string;
    note: string;
    applied: boolean;
  };
  proposedSkillAdjustment?: {
    skillName: string;
    delta: number;
    reason: string;
    applied: boolean;
  };
}

export interface MemoryNote {
  id: string;
  category: 'Strength' | 'Working Style' | 'Constraint' | 'Goal Nuance' | 'Mentor Observation';
  note: string;
  createdAt: string;
  source: 'onboarding' | 'checkin' | 'mentor' | 'student';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  mode?: CoachingMode;
}

export type CoachingMode =
  | 'guidance'
  | 'mock_interview'
  | 'project_lab'
  | 'clarity_reset';

export interface ArtifactReview {
  id: string;
  artifactType: 'resume_bullet' | 'project_pitch' | 'linkedin_about' | 'interview_answer';
  originalContent: string;
  strengths: string[];
  gapsToFix: string[];
  improvedVersion: string;
  mentorTakeaway: string;
  createdAt: string;
}

export interface StudentWorkspaceState {
  hasOnboarded: boolean;
  profile: StudentProfile;
  companionGreeting: string;
  northStarSummary: string;
  coreStrengths: string[];
  skills: SkillNode[];
  phases: RoadmapPhase[];
  focusActions: FocusAction[];
  checkIns: CheckInEntry[];
  memoryNotes: MemoryNote[];
  chatMessages: ChatMessage[];
  artifactReviews: ArtifactReview[];
  lastUpdated: string;
}
