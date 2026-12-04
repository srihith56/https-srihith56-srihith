import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquare,
  RefreshCw,
  Square,
} from 'lucide-react';
import type { Milestone, MilestoneGuide, RoadmapPhase, StudentWorkspaceState } from '../types';
import { adaptRoadmap, generateMilestoneGuide } from '../lib/api';

interface RoadmapViewProps {
  state: StudentWorkspaceState;
  onToggleTask: (phaseId: string, milestoneId: string, taskId: string) => void;
  onSaveMilestoneGuide: (phaseId: string, milestoneId: string, guide: MilestoneGuide) => void;
  onApplyAdaptedRoadmap: (
    updatedPhases: RoadmapPhase[],
    explanation: string,
    memoryNote: { category: string; note: string }
  ) => void;
  onDiscussMilestone: (milestone: Milestone, phaseTitle: string) => void;
}

const ADAPT_PRESETS = [
  'Exams are coming up—reduce intensity for the next 2 weeks',
  'I want to accelerate toward internships with more hands-on projects',
  'I landed an interview soon—prioritize interview readiness',
];

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  state,
  onToggleTask,
  onSaveMilestoneGuide,
  onApplyAdaptedRoadmap,
  onDiscussMilestone,
}) => {
  const [selectedPhaseFilter, setSelectedPhaseFilter] = useState<string>('all');
  const [showAdaptPanel, setShowAdaptPanel] = useState(false);
  const [adaptReason, setAdaptReason] = useState('');
  const [isAdapting, setIsAdapting] = useState(false);
  const [adaptError, setAdaptError] = useState<string | null>(null);
  const [adaptBanner, setAdaptBanner] = useState<string | null>(null);

  const [loadingGuideId, setLoadingGuideId] = useState<string | null>(null);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [expandedGuides, setExpandedGuides] = useState<Record<string, boolean>>({});

  const visiblePhases =
    selectedPhaseFilter === 'all'
      ? state.phases
      : state.phases.filter((p) => p.id === selectedPhaseFilter);

  const totalTasks = state.phases.reduce(
    (sum, p) => sum + p.milestones.reduce((mSum, m) => mSum + m.tasks.length, 0),
    0
  );
  const completedTasks = state.phases.reduce(
    (sum, p) =>
      sum + p.milestones.reduce((mSum, m) => mSum + m.tasks.filter((t) => t.completed).length, 0),
    0
  );
  const overallPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const handleAdaptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adaptReason.trim()) return;
    setIsAdapting(true);
    setAdaptError(null);

    try {
      const result = await adaptRoadmap(state, adaptReason.trim());
      const mappedPhases: RoadmapPhase[] = result.updatedPhases.map((p, pIdx) => ({
        id: `phase_${Date.now()}_${pIdx}`,
        title: p.title,
        timeframe: p.timeframe,
        objective: p.objective,
        milestones: p.milestones.map((m, mIdx) => ({
          id: `ms_${Date.now()}_${pIdx}_${mIdx}`,
          title: m.title,
          description: m.description,
          estimatedHours: m.estimatedHours,
          skillFocus: m.skillFocus,
          deliverable: m.deliverable,
          completed: m.completed,
          tasks: m.tasks.map((t, tIdx) => ({
            id: `task_${Date.now()}_${pIdx}_${mIdx}_${tIdx}`,
            title: t.title,
            completed: t.completed,
          })),
        })),
      }));

      onApplyAdaptedRoadmap(mappedPhases, result.mentorExplanation, result.newMemoryNote);
      setAdaptBanner(result.mentorExplanation);
      setAdaptReason('');
      setShowAdaptPanel(false);
      setSelectedPhaseFilter('all');
    } catch (err) {
      setAdaptError(err instanceof Error ? err.message : 'Unable to adapt roadmap right now.');
    } finally {
      setIsAdapting(false);
    }
  };

  const handleGenerateOrToggleGuide = async (phase: RoadmapPhase, milestone: Milestone) => {
    if (milestone.guide) {
      setExpandedGuides((prev) => ({ ...prev, [milestone.id]: !prev[milestone.id] }));
      return;
    }

    setLoadingGuideId(milestone.id);
    setGuideError(null);
    try {
      const guide = await generateMilestoneGuide(state, milestone, phase.title);
      onSaveMilestoneGuide(phase.id, milestone.id, guide);
      setExpandedGuides((prev) => ({ ...prev, [milestone.id]: true }));
    } catch (err) {
      setGuideError(err instanceof Error ? err.message : 'Unable to generate execution brief.');
    } finally {
      setLoadingGuideId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header & Progress Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Path to {state.profile.targetRole}
            </h2>
            <p className="text-sm text-slate-500">
              <span className="font-mono tabular-nums">{completedTasks}</span> of{' '}
              <span className="font-mono tabular-nums">{totalTasks}</span> micro-tasks completed ·{' '}
              <span className="font-mono tabular-nums">{overallPct}%</span> overall readiness
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAdaptPanel((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            {showAdaptPanel ? 'Close Adaptation' : 'Adapt Roadmap'}
          </button>
        </div>

        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-700 transition-all duration-200 rounded-full"
            style={{ width: `${overallPct}%` }}
          />
        </div>

        {/* Phase Segmented Filter */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setSelectedPhaseFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              selectedPhaseFilter === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Phases
          </button>
          {state.phases.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPhaseFilter(p.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                selectedPhaseFilter === p.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Phase {idx + 1}: {p.timeframe}
            </button>
          ))}
        </div>

        {/* Collapsible Adaptation Panel */}
        {showAdaptPanel && (
          <form
            onSubmit={handleAdaptSubmit}
            className="pt-5 border-t border-slate-200 space-y-4"
          >
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-slate-900">
                Tell Northstar what changed in your semester or goals
              </h3>
              <p className="text-xs text-slate-500">
                Completed milestones stay intact while upcoming tasks adapt to your new reality.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {ADAPT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAdaptReason(preset)}
                  className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-600 hover:text-blue-700 transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>

            <textarea
              rows={2}
              required
              value={adaptReason}
              onChange={(e) => setAdaptReason(e.target.value)}
              placeholder="Describe what shifted (e.g., 'I have two major midterms next week' or 'I discovered I love data engineering more than frontend')..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
            />

            {adaptError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                {adaptError}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isAdapting || !adaptReason.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
              >
                {isAdapting && <Loader2 className="w-4 h-4 animate-spin" />}
                {isAdapting ? 'Recalibrating Plan...' : 'Recalibrate My Roadmap'}
              </button>
            </div>
          </form>
        )}

        {adaptBanner && (
          <div className="p-4 rounded-lg bg-blue-50 border border-blue-200 text-sm text-slate-800 flex items-start justify-between gap-4">
            <div>
              <span className="font-semibold text-blue-900">Roadmap Updated: </span>
              {adaptBanner}
            </div>
            <button
              type="button"
              onClick={() => setAdaptBanner(null)}
              className="text-xs font-medium text-blue-700 hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {guideError && (
        <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700">
          {guideError}
        </div>
      )}

      {/* Phases & Milestones */}
      <div className="space-y-8">
        {visiblePhases.map((phase, phaseIdx) => (
          <section
            key={phase.id}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            {/* Phase Header */}
            <div className="px-6 py-5 border-b border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="text-xs font-medium text-slate-500">
                  Phase {String(phaseIdx + 1).padStart(2, '0')} · {phase.timeframe}
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  {phase.title}
                </h3>
              </div>
              <p className="text-sm text-slate-600 max-w-xl">{phase.objective}</p>
            </div>

            {/* Milestones separated by clean hairline dividers */}
            <div className="divide-y divide-slate-200">
              {phase.milestones.map((milestone) => {
                const doneCount = milestone.tasks.filter((t) => t.completed).length;
                const isGuideOpen = Boolean(expandedGuides[milestone.id]);
                const isLoadingGuide = loadingGuideId === milestone.id;

                return (
                  <div key={milestone.id} className="p-6 space-y-5">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5 max-w-3xl">
                        {/* Unboxed Metadata Line (Zero Pills) */}
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className={milestone.completed ? 'text-emerald-700 font-medium' : 'text-blue-700 font-medium'}>
                            {milestone.completed ? 'Completed' : 'Active Milestone'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {milestone.estimatedHours} hrs est.
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Focus: {milestone.skillFocus}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {doneCount}/{milestone.tasks.length} tasks
                          </span>
                        </div>

                        <h4 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
                          {milestone.completed && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                          {milestone.title}
                        </h4>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          {milestone.description}
                        </p>
                        <p className="text-xs text-slate-500 pt-1">
                          <span className="font-semibold text-slate-700">Deliverable:</span>{' '}
                          {milestone.deliverable}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleGenerateOrToggleGuide(phase, milestone)}
                          disabled={isLoadingGuide}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                        >
                          {isLoadingGuide ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <BookOpen className="w-3.5 h-3.5" />
                          )}
                          {milestone.guide
                            ? isGuideOpen
                              ? 'Hide Brief'
                              : 'View Brief'
                            : isLoadingGuide
                              ? 'Preparing Brief...'
                              : 'Execution Brief'}
                          {milestone.guide &&
                            (isGuideOpen ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ))}
                        </button>

                        <button
                          type="button"
                          onClick={() => onDiscussMilestone(milestone, phase.title)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Coach Me on This
                        </button>
                      </div>
                    </div>

                    {/* Interactive Micro-Tasks */}
                    <div className="space-y-2 pt-1">
                      {milestone.tasks.map((task) => (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => onToggleTask(phase.id, milestone.id, task.id)}
                          className="w-full text-left flex items-start gap-3 py-1.5 px-2 -mx-2 rounded-lg hover:bg-slate-50 transition-colors"
                        >
                          {task.completed ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                          )}
                          <span
                            className={`text-sm ${
                              task.completed ? 'line-through text-slate-400' : 'text-slate-800'
                            }`}
                          >
                            {task.title}
                          </span>
                        </button>
                      ))}
                    </div>

                    {/* Expanded AI Execution Brief */}
                    {milestone.guide && isGuideOpen && (
                      <div className="mt-4 pt-5 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50/80 p-5 rounded-lg">
                        <div className="space-y-2">
                          <h5 className="text-xs font-semibold text-slate-900">
                            Recommended Step-by-Step Approach
                          </h5>
                          <ol className="space-y-1.5 text-sm text-slate-700 list-decimal pl-4">
                            {milestone.guide.approachSteps.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        </div>

                        <div className="space-y-4">
                          <div className="space-y-1">
                            <h5 className="text-xs font-semibold text-slate-900">
                              Tailored Exercise / Build Spec
                            </h5>
                            <p className="text-sm text-slate-700 leading-relaxed">
                              {milestone.guide.projectSpecOrExercise}
                            </p>
                          </div>

                          <div className="space-y-1">
                            <h5 className="text-xs font-semibold text-amber-800">
                              Common Pitfalls to Avoid
                            </h5>
                            <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                              {milestone.guide.pitfallsToAvoid.map((pitfall, i) => (
                                <li key={i}>{pitfall}</li>
                              ))}
                            </ul>
                          </div>

                          <div className="pt-2 border-t border-slate-200 text-xs text-slate-700">
                            <span className="font-semibold text-emerald-700">Readiness check: </span>
                            {milestone.guide.readinessCheck}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
