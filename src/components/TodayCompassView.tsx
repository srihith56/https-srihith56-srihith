import React, { useState } from 'react';
import { ArrowRight, Check, CheckSquare, Loader2, Plus, Square } from 'lucide-react';
import type { CheckInEntry, CheckInMood, FocusAction, StudentWorkspaceState } from '../types';
import { submitCheckIn } from '../lib/api';
import { createId } from '../lib/storage';

interface TodayCompassViewProps {
  state: StudentWorkspaceState;
  onToggleFocusAction: (actionId: string) => void;
  onAddFocusAction: (action: Omit<FocusAction, 'id' | 'completed' | 'createdAt'>) => void;
  onSaveCheckIn: (entry: CheckInEntry) => void;
  onApplyMemoryFromCheckIn: (checkInId: string) => void;
  onApplySkillFromCheckIn: (checkInId: string) => void;
  onNavigate: (tab: 'roadmap' | 'mentor' | 'memory') => void;
}

const MOODS: CheckInMood[] = ['Energized', 'Steady', 'Stretched', 'Stuck'];

export const TodayCompassView: React.FC<TodayCompassViewProps> = ({
  state,
  onToggleFocusAction,
  onAddFocusAction,
  onSaveCheckIn,
  onApplyMemoryFromCheckIn,
  onApplySkillFromCheckIn,
  onNavigate,
}) => {
  const [mood, setMood] = useState<CheckInMood>('Steady');
  const [reflection, setReflection] = useState('');
  const [isSubmittingCheckIn, setIsSubmittingCheckIn] = useState(false);
  const [checkInError, setCheckInError] = useState<string | null>(null);

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskMinutes, setNewTaskMinutes] = useState(30);
  const [showAddTask, setShowAddTask] = useState(false);

  // Compute real progress figures
  const totalTasks = state.phases.reduce(
    (sum, p) => sum + p.milestones.reduce((mSum, m) => mSum + m.tasks.length, 0),
    0
  );
  const completedTasks = state.phases.reduce(
    (sum, p) =>
      sum + p.milestones.reduce((mSum, m) => mSum + m.tasks.filter((t) => t.completed).length, 0),
    0
  );
  const progressPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const activePhase =
    state.phases.find((p) => p.milestones.some((m) => !m.completed)) ?? state.phases[0];
  const nextMilestone = activePhase?.milestones.find((m) => !m.completed);

  const handleCheckInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reflection.trim()) return;
    setIsSubmittingCheckIn(true);
    setCheckInError(null);

    try {
      const result = await submitCheckIn(state, mood, reflection.trim());
      const entry: CheckInEntry = {
        id: createId('chk'),
        date: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        mood,
        reflection: reflection.trim(),
        mentorResponse: result.mentorResponse,
        suggestedAction: result.suggestedAction,
        proposedMemoryUpdate: result.proposedMemoryUpdate?.shouldAdd
          ? {
              category: result.proposedMemoryUpdate.category,
              note: result.proposedMemoryUpdate.note,
              applied: false,
            }
          : undefined,
        proposedSkillAdjustment: result.proposedSkillAdjustment?.shouldAdjust
          ? {
              skillName: result.proposedSkillAdjustment.skillName,
              delta: result.proposedSkillAdjustment.delta,
              reason: result.proposedSkillAdjustment.reason,
              applied: false,
            }
          : undefined,
      };
      onSaveCheckIn(entry);
      setReflection('');
    } catch (err) {
      setCheckInError(err instanceof Error ? err.message : 'Could not complete check-in.');
    } finally {
      setIsSubmittingCheckIn(false);
    }
  };

  const handleAddCustomFocus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    onAddFocusAction({
      title: newTaskTitle.trim(),
      estimatedMinutes: newTaskMinutes,
      whyItMatters: `Custom priority toward ${state.profile.targetRole}`,
    });
    setNewTaskTitle('');
    setShowAddTask(false);
  };

  const latestCheckIn = state.checkIns[0];

  return (
    <div className="space-y-8">
      {/* Companion Briefing Hero */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="text-xs font-medium text-blue-700">
              Companion Briefing · {state.profile.targetRole}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {state.northStarSummary || `Guiding ${state.profile.name} toward ${state.profile.targetRole}`}
            </h2>
            <p className="text-[15px] leading-relaxed text-slate-600">
              {state.companionGreeting}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('mentor')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              Open Mentor Session
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Full-width 4-column metric strip separated by hairline borders */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-6 border-t border-slate-200">
          <div>
            <div className="text-xs text-slate-500">Roadmap Progress</div>
            <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
              {progressPct}%
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
              {completedTasks} / {totalTasks} tasks done
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Weekly Pace</div>
            <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
              {state.profile.weeklyHours} hrs/wk
            </div>
            <div className="text-xs text-slate-500 mt-0.5">{state.profile.targetTimeline}</div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Active Phase</div>
            <div className="text-base font-semibold text-slate-900 mt-1 truncate">
              {activePhase ? activePhase.title : 'Complete'}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {activePhase?.timeframe || 'Ready for applications'}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Tracked Memories</div>
            <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
              {state.memoryNotes.length}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('memory')}
              className="text-xs font-medium text-blue-700 hover:underline mt-0.5"
            >
              Review what I know about you
            </button>
          </div>
        </div>
      </section>

      {/* Main Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: This Week's Focus & Active Milestone */}
        <div className="lg:col-span-7 space-y-8">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  This Week’s Focus
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Calibrated to your {state.profile.weeklyHours}-hour weekly budget
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddTask((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Action
              </button>
            </div>

            {showAddTask && (
              <form
                onSubmit={handleAddCustomFocus}
                className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  placeholder="What do you want to finish this week?"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    min={10}
                    max={240}
                    step={5}
                    value={newTaskMinutes}
                    onChange={(e) => setNewTaskMinutes(Number(e.target.value) || 30)}
                    className="w-20 px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                  <span className="text-xs text-slate-500">min</span>
                  <button
                    type="submit"
                    className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-slate-200">
              {state.focusActions.length === 0 ? (
                <p className="py-6 text-sm text-slate-500 text-center">
                  No actions queued yet. Log a check-in or add an action above.
                </p>
              ) : (
                state.focusActions.map((item) => (
                  <div key={item.id} className="py-4 first:pt-0 last:pb-0 flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => onToggleFocusAction(item.id)}
                      aria-label={item.completed ? 'Mark incomplete' : 'Mark complete'}
                      className="mt-0.5 text-slate-400 hover:text-blue-700 transition-colors shrink-0"
                    >
                      {item.completed ? (
                        <CheckSquare className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Square className="w-5 h-5" />
                      )}
                    </button>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <span
                          className={`text-sm font-medium ${
                            item.completed ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                          {item.estimatedMinutes} min
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 leading-relaxed">{item.whyItMatters}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Up Next Milestone Spotlight */}
          {nextMilestone && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs text-slate-500">
                    Next Milestone · {activePhase?.title} ·{' '}
                    <span className="font-mono tabular-nums">{nextMilestone.estimatedHours} hrs</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    {nextMilestone.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('roadmap')}
                  className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
                >
                  View in Roadmap
                </button>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{nextMilestone.description}</p>
              <div className="pt-3 border-t border-slate-200 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Deliverable:</span>{' '}
                {nextMilestone.deliverable}
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Adaptive Check-In */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="border-b border-slate-200 pb-4">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Quick Check-In
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Share a win, a roadblock, or how your week is going. Northstar adjusts your next step.
              </p>
            </div>

            <form onSubmit={handleCheckInSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-700">How are you feeling today?</span>
                <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                  {MOODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMood(m)}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                        mood === m
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">What happened or what’s on your mind?</span>
                <textarea
                  rows={4}
                  required
                  value={reflection}
                  onChange={(e) => setReflection(e.target.value)}
                  placeholder="e.g., Finished the API schema today, though I'm stressed about two exams next week and keep putting off mock interviews..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
                />
              </label>

              {checkInError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                  {checkInError}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmittingCheckIn || !reflection.trim()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {isSubmittingCheckIn && <Loader2 className="w-4 h-4 animate-spin" />}
                {isSubmittingCheckIn ? 'Reflecting with Northstar...' : 'Check In with Companion'}
              </button>
            </form>
          </section>

          {/* Latest Companion Check-In Response */}
          {latestCheckIn && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="text-xs text-slate-500">
                Latest Guidance · {latestCheckIn.date} · Mood: {latestCheckIn.mood}
              </div>

              <p className="text-sm text-slate-800 leading-relaxed">
                {latestCheckIn.mentorResponse}
              </p>

              {latestCheckIn.suggestedAction && (
                <div className="pt-4 border-t border-slate-200 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      Recommended Micro-Step
                    </span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {latestCheckIn.suggestedAction.estimatedMinutes} min
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900">
                    {latestCheckIn.suggestedAction.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {latestCheckIn.suggestedAction.whyItMatters}
                  </p>
                  <button
                    type="button"
                    onClick={() => onAddFocusAction(latestCheckIn.suggestedAction!)}
                    className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add to This Week’s Focus
                  </button>
                </div>
              )}

              {latestCheckIn.proposedMemoryUpdate && (
                <div className="pt-4 border-t border-slate-200 space-y-2">
                  <div className="text-xs font-medium text-slate-500">
                    Proposed Memory · {latestCheckIn.proposedMemoryUpdate.category}
                  </div>
                  <p className="text-xs text-slate-700">{latestCheckIn.proposedMemoryUpdate.note}</p>
                  {latestCheckIn.proposedMemoryUpdate.applied ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <Check className="w-3.5 h-3.5" /> Saved to Student Memory
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onApplyMemoryFromCheckIn(latestCheckIn.id)}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      Save to Student Memory
                    </button>
                  )}
                </div>
              )}

              {latestCheckIn.proposedSkillAdjustment && (
                <div className="pt-4 border-t border-slate-200 space-y-2">
                  <div className="text-xs font-medium text-slate-500">
                    Skill Readiness Update · {latestCheckIn.proposedSkillAdjustment.skillName} (
                    {latestCheckIn.proposedSkillAdjustment.delta > 0 ? '+' : ''}
                    {latestCheckIn.proposedSkillAdjustment.delta})
                  </div>
                  <p className="text-xs text-slate-700">{latestCheckIn.proposedSkillAdjustment.reason}</p>
                  {latestCheckIn.proposedSkillAdjustment.applied ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <Check className="w-3.5 h-3.5" /> Skill Level Updated
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onApplySkillFromCheckIn(latestCheckIn.id)}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      Apply Skill Update
                    </button>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
