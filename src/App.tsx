import { useEffect, useState } from 'react';
import type {
  ArtifactReview,
  ChatMessage,
  CheckInEntry,
  FocusAction,
  MemoryNote,
  Milestone,
  MilestoneGuide,
  RoadmapPhase,
  StudentProfile,
  StudentWorkspaceState,
} from './types';
import { generateBlueprint } from './lib/api';
import {
  INITIAL_EMPTY_STATE,
  clearWorkspaceState,
  createId,
  loadWorkspaceState,
  saveWorkspaceState,
} from './lib/storage';
import { OnboardingFlow } from './components/OnboardingFlow';
import { SidebarLayout, type WorkspaceTab } from './components/SidebarLayout';
import { TodayCompassView } from './components/TodayCompassView';
import { RoadmapView } from './components/RoadmapView';
import { MentorChatView } from './components/MentorChatView';
import { ProfileMemoryView } from './components/ProfileMemoryView';

function normalizeCategory(raw: string): MemoryNote['category'] {
  const valid: MemoryNote['category'][] = [
    'Strength',
    'Working Style',
    'Constraint',
    'Goal Nuance',
    'Mentor Observation',
  ];
  const match = valid.find((c) => c.toLowerCase() === raw.toLowerCase().trim());
  return match ?? 'Mentor Observation';
}

export default function App() {
  const [state, setState] = useState<StudentWorkspaceState>(() => loadWorkspaceState());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('today');
  const [isOnboardingSubmitting, setIsOnboardingSubmitting] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [queuedMentorPrompt, setQueuedMentorPrompt] = useState<string | null>(null);

  useEffect(() => {
    if (state.hasOnboarded) {
      saveWorkspaceState(state);
    }
  }, [state]);

  const handleCompleteOnboarding = async (profile: StudentProfile) => {
    setIsOnboardingSubmitting(true);
    setOnboardingError(null);
    try {
      const blueprint = await generateBlueprint(profile);
      const todayLabel = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });

      const nextState: StudentWorkspaceState = {
        hasOnboarded: true,
        profile,
        companionGreeting: blueprint.companionGreeting,
        northStarSummary: blueprint.northStarSummary,
        coreStrengths: blueprint.coreStrengths || [],
        skills: (blueprint.skills || []).map((s) => ({
          id: createId('skill'),
          name: s.name,
          category: s.category,
          currentLevel: Math.min(5, Math.max(1, Number(s.currentLevel) || 2)),
          targetLevel: Math.min(5, Math.max(1, Number(s.targetLevel) || 4)),
          rationale: s.rationale,
        })),
        phases: (blueprint.phases || []).map((p) => ({
          id: createId('phase'),
          title: p.title,
          timeframe: p.timeframe,
          objective: p.objective,
          milestones: (p.milestones || []).map((m) => ({
            id: createId('ms'),
            title: m.title,
            description: m.description,
            estimatedHours: Number(m.estimatedHours) || 6,
            skillFocus: m.skillFocus,
            deliverable: m.deliverable,
            completed: false,
            tasks: (m.tasks || []).map((tTitle) => ({
              id: createId('task'),
              title: tTitle,
              completed: false,
            })),
          })),
        })),
        focusActions: (blueprint.thisWeekFocus || []).map((f) => ({
          id: createId('act'),
          title: f.title,
          estimatedMinutes: Number(f.estimatedMinutes) || 45,
          whyItMatters: f.whyItMatters,
          completed: false,
          createdAt: todayLabel,
        })),
        checkIns: [],
        memoryNotes: (blueprint.initialMemoryNotes || []).map((n) => ({
          id: createId('mem'),
          category: normalizeCategory(n.category),
          note: n.note,
          createdAt: todayLabel,
          source: 'onboarding',
        })),
        chatMessages: [],
        artifactReviews: [],
        lastUpdated: new Date().toISOString(),
      };

      setState(nextState);
      saveWorkspaceState(nextState);
      setActiveTab('today');
    } catch (err) {
      setOnboardingError(
        err instanceof Error ? err.message : 'Unable to generate your career blueprint right now.'
      );
    } finally {
      setIsOnboardingSubmitting(false);
    }
  };

  const handleResetWorkspace = () => {
    clearWorkspaceState();
    setState(INITIAL_EMPTY_STATE);
    setActiveTab('today');
    setOnboardingError(null);
  };

  const handleToggleFocusAction = (actionId: string) => {
    setState((prev) => ({
      ...prev,
      focusActions: prev.focusActions.map((a) =>
        a.id === actionId ? { ...a, completed: !a.completed } : a
      ),
    }));
  };

  const handleAddFocusAction = (
    action: Omit<FocusAction, 'id' | 'completed' | 'createdAt'>
  ) => {
    const newAction: FocusAction = {
      ...action,
      id: createId('act'),
      completed: false,
      createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    };
    setState((prev) => ({
      ...prev,
      focusActions: [newAction, ...prev.focusActions],
    }));
  };

  const handleSaveCheckIn = (entry: CheckInEntry) => {
    setState((prev) => ({
      ...prev,
      checkIns: [entry, ...prev.checkIns],
    }));
  };

  const handleAddMemoryNote = (
    category: MemoryNote['category'],
    note: string,
    source: MemoryNote['source'] = 'student'
  ) => {
    const newNote: MemoryNote = {
      id: createId('mem'),
      category,
      note,
      createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      source,
    };
    setState((prev) => ({
      ...prev,
      memoryNotes: [newNote, ...prev.memoryNotes],
    }));
  };

  const handleDeleteMemoryNote = (noteId: string) => {
    setState((prev) => ({
      ...prev,
      memoryNotes: prev.memoryNotes.filter((n) => n.id !== noteId),
    }));
  };

  const handleApplyMemoryFromCheckIn = (checkInId: string) => {
    const target = state.checkIns.find((c) => c.id === checkInId);
    if (!target?.proposedMemoryUpdate || target.proposedMemoryUpdate.applied) return;

    const category = normalizeCategory(target.proposedMemoryUpdate.category);
    const noteText = target.proposedMemoryUpdate.note;

    setState((prev) => ({
      ...prev,
      checkIns: prev.checkIns.map((c) =>
        c.id === checkInId && c.proposedMemoryUpdate
          ? { ...c, proposedMemoryUpdate: { ...c.proposedMemoryUpdate, applied: true } }
          : c
      ),
      memoryNotes: [
        {
          id: createId('mem'),
          category,
          note: noteText,
          createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          source: 'checkin',
        },
        ...prev.memoryNotes,
      ],
    }));
  };

  const handleApplySkillFromCheckIn = (checkInId: string) => {
    const target = state.checkIns.find((c) => c.id === checkInId);
    if (!target?.proposedSkillAdjustment || target.proposedSkillAdjustment.applied) return;

    const { skillName, delta } = target.proposedSkillAdjustment;

    setState((prev) => ({
      ...prev,
      checkIns: prev.checkIns.map((c) =>
        c.id === checkInId && c.proposedSkillAdjustment
          ? { ...c, proposedSkillAdjustment: { ...c.proposedSkillAdjustment, applied: true } }
          : c
      ),
      skills: prev.skills.map((s) =>
        s.name.toLowerCase() === skillName.toLowerCase()
          ? { ...s, currentLevel: Math.min(5, Math.max(1, s.currentLevel + delta)) }
          : s
      ),
    }));
  };

  const handleToggleRoadmapTask = (phaseId: string, milestoneId: string, taskId: string) => {
    setState((prev) => ({
      ...prev,
      phases: prev.phases.map((phase) => {
        if (phase.id !== phaseId) return phase;
        return {
          ...phase,
          milestones: phase.milestones.map((ms) => {
            if (ms.id !== milestoneId) return ms;
            const nextTasks = ms.tasks.map((t) =>
              t.id === taskId ? { ...t, completed: !t.completed } : t
            );
            const allDone = nextTasks.length > 0 && nextTasks.every((t) => t.completed);
            return {
              ...ms,
              tasks: nextTasks,
              completed: allDone,
            };
          }),
        };
      }),
    }));
  };

  const handleSaveMilestoneGuide = (
    phaseId: string,
    milestoneId: string,
    guide: MilestoneGuide
  ) => {
    setState((prev) => ({
      ...prev,
      phases: prev.phases.map((phase) =>
        phase.id !== phaseId
          ? phase
          : {
              ...phase,
              milestones: phase.milestones.map((ms) =>
                ms.id === milestoneId ? { ...ms, guide } : ms
              ),
            }
      ),
    }));
  };

  const handleApplyAdaptedRoadmap = (
    updatedPhases: RoadmapPhase[],
    _explanation: string,
    memoryNote: { category: string; note: string }
  ) => {
    setState((prev) => ({
      ...prev,
      phases: updatedPhases,
      memoryNotes: [
        {
          id: createId('mem'),
          category: normalizeCategory(memoryNote.category),
          note: memoryNote.note,
          createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          source: 'mentor',
        },
        ...prev.memoryNotes,
      ],
    }));
  };

  const handleDiscussMilestone = (milestone: Milestone, phaseTitle: string) => {
    setQueuedMentorPrompt(
      `Let's work on the milestone "${milestone.title}" (${phaseTitle}). Deliverable: ${milestone.deliverable}. Help me plan how to tackle this cleanly.`
    );
    setActiveTab('mentor');
  };

  const handleUpdateSkillLevel = (skillId: string, nextLevel: number) => {
    const clamped = Math.min(5, Math.max(1, nextLevel));
    setState((prev) => ({
      ...prev,
      skills: prev.skills.map((s) => (s.id === skillId ? { ...s, currentLevel: clamped } : s)),
    }));
  };

  const handleUpdateProfile = (partial: Partial<StudentProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...partial,
      },
    }));
  };

  const handleSaveArtifactReview = (review: ArtifactReview) => {
    setState((prev) => ({
      ...prev,
      artifactReviews: [review, ...prev.artifactReviews],
    }));
  };

  const handleUpdateChatMessages = (messages: ChatMessage[]) => {
    setState((prev) => ({
      ...prev,
      chatMessages: messages,
    }));
  };

  if (!state.hasOnboarded) {
    return (
      <OnboardingFlow
        onComplete={handleCompleteOnboarding}
        isSubmitting={isOnboardingSubmitting}
        error={onboardingError}
      />
    );
  }

  return (
    <SidebarLayout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      profile={state.profile}
      onResetWorkspace={handleResetWorkspace}
    >
      {activeTab === 'today' && (
        <TodayCompassView
          state={state}
          onToggleFocusAction={handleToggleFocusAction}
          onAddFocusAction={handleAddFocusAction}
          onSaveCheckIn={handleSaveCheckIn}
          onApplyMemoryFromCheckIn={handleApplyMemoryFromCheckIn}
          onApplySkillFromCheckIn={handleApplySkillFromCheckIn}
          onNavigate={setActiveTab}
        />
      )}

      {activeTab === 'roadmap' && (
        <RoadmapView
          state={state}
          onToggleTask={handleToggleRoadmapTask}
          onSaveMilestoneGuide={handleSaveMilestoneGuide}
          onApplyAdaptedRoadmap={handleApplyAdaptedRoadmap}
          onDiscussMilestone={handleDiscussMilestone}
        />
      )}

      {activeTab === 'mentor' && (
        <MentorChatView
          state={state}
          initialPrompt={queuedMentorPrompt}
          onConsumeInitialPrompt={() => setQueuedMentorPrompt(null)}
          onUpdateChatMessages={handleUpdateChatMessages}
          onAddMemoryNote={handleAddMemoryNote}
        />
      )}

      {activeTab === 'memory' && (
        <ProfileMemoryView
          state={state}
          onUpdateSkillLevel={handleUpdateSkillLevel}
          onAddMemoryNote={handleAddMemoryNote}
          onDeleteMemoryNote={handleDeleteMemoryNote}
          onUpdateProfile={handleUpdateProfile}
          onSaveArtifactReview={handleSaveArtifactReview}
        />
      )}
    </SidebarLayout>
  );
}
