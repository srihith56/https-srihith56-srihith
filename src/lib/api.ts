import type {
  ArtifactReview,
  ChatMessage,
  CheckInMood,
  CoachingMode,
  Milestone,
  MilestoneGuide,
  StudentProfile,
  StudentWorkspaceState,
} from '../types';

export interface BlueprintResponse {
  companionGreeting: string;
  northStarSummary: string;
  coreStrengths: string[];
  initialMemoryNotes: Array<{
    category: string;
    note: string;
  }>;
  skills: Array<{
    name: string;
    category: string;
    currentLevel: number;
    targetLevel: number;
    rationale: string;
  }>;
  phases: Array<{
    title: string;
    timeframe: string;
    objective: string;
    milestones: Array<{
      title: string;
      description: string;
      estimatedHours: number;
      skillFocus: string;
      deliverable: string;
      tasks: string[];
    }>;
  }>;
  thisWeekFocus: Array<{
    title: string;
    estimatedMinutes: number;
    whyItMatters: string;
  }>;
}

export interface CheckInApiResponse {
  mentorResponse: string;
  suggestedAction: {
    title: string;
    estimatedMinutes: number;
    whyItMatters: string;
  };
  proposedMemoryUpdate: {
    shouldAdd: boolean;
    category: string;
    note: string;
  };
  proposedSkillAdjustment: {
    shouldAdjust: boolean;
    skillName: string;
    delta: number;
    reason: string;
  };
}

export interface AdaptRoadmapApiResponse {
  mentorExplanation: string;
  newMemoryNote: {
    category: string;
    note: string;
  };
  updatedPhases: Array<{
    title: string;
    timeframe: string;
    objective: string;
    milestones: Array<{
      title: string;
      description: string;
      estimatedHours: number;
      skillFocus: string;
      deliverable: string;
      completed: boolean;
      tasks: Array<{ title: string; completed: boolean }>;
    }>;
  }>;
}

export interface ReviewArtifactApiResponse {
  strengths: string[];
  gapsToFix: string[];
  improvedVersion: string;
  mentorTakeaway: string;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export function generateBlueprint(profile: StudentProfile): Promise<BlueprintResponse> {
  return postJson<BlueprintResponse>('/api/companion/blueprint', { profile });
}

export function submitCheckIn(
  state: StudentWorkspaceState,
  mood: CheckInMood,
  reflection: string
): Promise<CheckInApiResponse> {
  return postJson<CheckInApiResponse>('/api/companion/checkin', {
    state,
    mood,
    reflection,
  });
}

export function adaptRoadmap(
  state: StudentWorkspaceState,
  requestReason: string
): Promise<AdaptRoadmapApiResponse> {
  return postJson<AdaptRoadmapApiResponse>('/api/companion/adapt-roadmap', {
    state,
    requestReason,
  });
}

export function generateMilestoneGuide(
  state: StudentWorkspaceState,
  milestone: Milestone,
  phaseTitle: string
): Promise<MilestoneGuide> {
  return postJson<MilestoneGuide>('/api/companion/milestone-guide', {
    state,
    milestone,
    phaseTitle,
  });
}

export function reviewCareerArtifact(
  state: StudentWorkspaceState,
  artifactType: ArtifactReview['artifactType'],
  content: string
): Promise<ReviewArtifactApiResponse> {
  return postJson<ReviewArtifactApiResponse>('/api/companion/review-artifact', {
    state,
    artifactType,
    content,
  });
}

export async function streamMentorChat(params: {
  state: StudentWorkspaceState;
  messages: ChatMessage[];
  userMessage: string;
  mode: CoachingMode;
  onChunk: (chunkText: string) => void;
}): Promise<void> {
  const res = await fetch('/api/companion/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      state: params.state,
      messages: params.messages,
      userMessage: params.userMessage,
      mode: params.mode,
    }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Chat request failed (${res.status})`);
  }

  if (!res.body) {
    throw new Error('No response stream received from server.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload) continue;

      const parsed = JSON.parse(payload) as { text?: string; done?: boolean; error?: string };
      if (parsed.error) {
        throw new Error(parsed.error);
      }
      if (parsed.text) {
        params.onChunk(parsed.text);
      }
    }
  }
}
