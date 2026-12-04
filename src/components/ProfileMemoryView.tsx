import React, { useState } from 'react';
import { Check, Copy, Loader2, Minus, Plus, Trash2 } from 'lucide-react';
import type { ArtifactReview, MemoryNote, SkillNode, StudentProfile, StudentWorkspaceState } from '../types';
import { reviewCareerArtifact } from '../lib/api';
import { createId } from '../lib/storage';

interface ProfileMemoryViewProps {
  state: StudentWorkspaceState;
  onUpdateSkillLevel: (skillId: string, nextLevel: number) => void;
  onAddMemoryNote: (category: MemoryNote['category'], note: string, source?: MemoryNote['source']) => void;
  onDeleteMemoryNote: (noteId: string) => void;
  onUpdateProfile: (partial: Partial<StudentProfile>) => void;
  onSaveArtifactReview: (review: ArtifactReview) => void;
}

const MEMORY_CATEGORIES: MemoryNote['category'][] = [
  'Strength',
  'Working Style',
  'Constraint',
  'Goal Nuance',
  'Mentor Observation',
];

const ARTIFACT_TYPES: Array<{ id: ArtifactReview['artifactType']; label: string; placeholder: string }> = [
  {
    id: 'resume_bullet',
    label: 'Resume Bullet',
    placeholder: 'Paste 1–3 resume bullet points for a project, club, or internship...',
  },
  {
    id: 'project_pitch',
    label: 'Project Pitch',
    placeholder: 'Describe a project in 3–5 sentences the way you would explain it to a recruiter...',
  },
  {
    id: 'linkedin_about',
    label: 'LinkedIn Bio',
    placeholder: 'Paste your current LinkedIn About summary or draft...',
  },
  {
    id: 'interview_answer',
    label: 'Interview Answer',
    placeholder: 'Paste your draft answer to a behavioral or technical question...',
  },
];

export const ProfileMemoryView: React.FC<ProfileMemoryViewProps> = ({
  state,
  onUpdateSkillLevel,
  onAddMemoryNote,
  onDeleteMemoryNote,
  onUpdateProfile,
  onSaveArtifactReview,
}) => {
  const [newCategory, setNewCategory] = useState<MemoryNote['category']>('Working Style');
  const [newNoteText, setNewNoteText] = useState('');

  // Editable profile constraints
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftHours, setDraftHours] = useState(state.profile.weeklyHours);
  const [draftTimeline, setDraftTimeline] = useState(state.profile.targetTimeline);
  const [draftChallenges, setDraftChallenges] = useState(state.profile.challenges);

  // Readiness Lab state
  const [artifactType, setArtifactType] = useState<ArtifactReview['artifactType']>('resume_bullet');
  const [artifactDraft, setArtifactDraft] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    onAddMemoryNote(newCategory, newNoteText.trim(), 'student');
    setNewNoteText('');
  };

  const handleSaveProfileSettings = () => {
    onUpdateProfile({
      weeklyHours: draftHours,
      targetTimeline: draftTimeline,
      challenges: draftChallenges,
    });
    setEditingProfile(false);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!artifactDraft.trim()) return;
    setIsReviewing(true);
    setReviewError(null);
    try {
      const result = await reviewCareerArtifact(state, artifactType, artifactDraft.trim());
      const review: ArtifactReview = {
        id: createId('rev'),
        artifactType,
        originalContent: artifactDraft.trim(),
        strengths: result.strengths,
        gapsToFix: result.gapsToFix,
        improvedVersion: result.improvedVersion,
        mentorTakeaway: result.mentorTakeaway,
        createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      };
      onSaveArtifactReview(review);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to review artifact right now.');
    } finally {
      setIsReviewing(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked in sandbox; silently ignore
    }
  };

  const activeArtifactMeta = ARTIFACT_TYPES.find((t) => t.id === artifactType)!;
  const latestReview = state.artifactReviews[0];

  const avgCurrent =
    state.skills.length > 0
      ? (state.skills.reduce((acc, s) => acc + s.currentLevel, 0) / state.skills.length).toFixed(1)
      : '0.0';
  const avgTarget =
    state.skills.length > 0
      ? (state.skills.reduce((acc, s) => acc + s.targetLevel, 0) / state.skills.length).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-8">
      {/* Top Section: Student Profile Snapshot */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              {state.profile.name} — {state.profile.targetRole}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <span>{state.profile.academicStage}</span>
              <span aria-hidden="true">·</span>
              <span>{state.profile.major}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{state.profile.weeklyHours} hrs/wk</span>
              <span aria-hidden="true">·</span>
              <span>{state.profile.targetTimeline}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setDraftHours(state.profile.weeklyHours);
              setDraftTimeline(state.profile.targetTimeline);
              setDraftChallenges(state.profile.challenges);
              setEditingProfile((v) => !v);
            }}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {editingProfile ? 'Cancel' : 'Adjust Bandwidth & Goal'}
          </button>
        </div>

        {editingProfile && (
          <div className="mt-6 pt-6 border-t border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Weekly prep hours</span>
              <input
                type="number"
                min={1}
                max={40}
                value={draftHours}
                onChange={(e) => setDraftHours(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Target timeline</span>
              <input
                type="text"
                value={draftTimeline}
                onChange={(e) => setDraftTimeline(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Current top blocker</span>
              <input
                type="text"
                value={draftChallenges}
                onChange={(e) => setDraftChallenges(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </label>
            <div className="md:col-span-3 flex justify-end">
              <button
                type="button"
                onClick={handleSaveProfileSettings}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
              >
                Save Updates
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Two-Column Core: Skill Readiness Matrix & Living Memory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Skill Matrix */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Skill Readiness Matrix
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Update your confidence levels as you practice; Northstar calibrates guidance around gaps.
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {avgCurrent} / {avgTarget}
              </div>
              <div className="text-xs text-slate-500">Avg. readiness</div>
            </div>
          </div>

          <div className="divide-y divide-slate-200">
            {state.skills.map((skill: SkillNode) => {
              const currentPct = Math.min(100, (skill.currentLevel / 5) * 100);
              const targetPct = Math.min(100, (skill.targetLevel / 5) * 100);
              const atTarget = skill.currentLevel >= skill.targetLevel;

              return (
                <div key={skill.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{skill.name}</div>
                      <div className="text-xs text-slate-500">
                        {skill.category} · {atTarget ? 'Target Met' : `Target ${skill.targetLevel}/5`}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Decrease ${skill.name} level`}
                        disabled={skill.currentLevel <= 1}
                        onClick={() => onUpdateSkillLevel(skill.id, skill.currentLevel - 1)}
                        className="w-7 h-7 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono text-xs font-semibold text-slate-900 w-10 text-center tabular-nums">
                        {skill.currentLevel}/5
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase ${skill.name} level`}
                        disabled={skill.currentLevel >= 5}
                        onClick={() => onUpdateSkillLevel(skill.id, skill.currentLevel + 1)}
                        className="w-7 h-7 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Clean layered bar showing current vs target */}
                  <div className="relative h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-slate-200 rounded-full"
                      style={{ width: `${targetPct}%` }}
                    />
                    <div
                      className={`absolute inset-y-0 left-0 rounded-full transition-all duration-200 ${
                        atTarget ? 'bg-emerald-600' : 'bg-blue-700'
                      }`}
                      style={{ width: `${currentPct}%` }}
                    />
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{skill.rationale}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Living Student Memory */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="border-b border-slate-200 pb-4">
            <h3 className="font-display text-lg font-semibold text-slate-900">
              What Northstar Understands About You
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Durable notes used across every check-in, roadmap adaptation, and mentor session.
            </p>
          </div>

          <form onSubmit={handleAddNote} className="flex flex-col sm:flex-row gap-2">
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as MemoryNote['category'])}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 shrink-0"
            >
              {MEMORY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Add something important to remember (e.g. Finals in May)..."
              value={newNoteText}
              onChange={(e) => setNewNoteText(e.target.value)}
              className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={!newNoteText.trim()}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              Add Note
            </button>
          </form>

          <div className="divide-y divide-slate-200 max-h-[420px] overflow-y-auto pr-1">
            {state.memoryNotes.length === 0 ? (
              <p className="py-6 text-sm text-slate-500 text-center">
                No memory notes saved yet. Add a note above or log a check-in.
              </p>
            ) : (
              state.memoryNotes.map((item) => (
                <div key={item.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-slate-500">
                      {item.category} · {item.createdAt}
                    </div>
                    <p className="text-sm text-slate-800 leading-relaxed">{item.note}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove memory note"
                    onClick={() => onDeleteMemoryNote(item.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Career Artifact Readiness Lab */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Application Readiness Lab
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Test a resume bullet, project pitch, or interview answer against {state.profile.targetRole} standards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {ARTIFACT_TYPES.map((type) => (
              <button
                key={type.id}
                type="button"
                onClick={() => setArtifactType(type.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  artifactType === type.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handleReviewSubmit} className="lg:col-span-5 space-y-3">
            <textarea
              rows={6}
              value={artifactDraft}
              onChange={(e) => setArtifactDraft(e.target.value)}
              placeholder={activeArtifactMeta.placeholder}
              className="w-full px-3.5 py-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
            />
            {reviewError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                {reviewError}
              </p>
            )}
            <button
              type="submit"
              disabled={isReviewing || !artifactDraft.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isReviewing && <Loader2 className="w-4 h-4 animate-spin" />}
              {isReviewing ? 'Reviewing Draft...' : `Review ${activeArtifactMeta.label}`}
            </button>
          </form>

          <div className="lg:col-span-7">
            {latestReview ? (
              <div className="space-y-5 border border-slate-200 rounded-xl p-5 bg-slate-50/70">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Latest Feedback · {ARTIFACT_TYPES.find((t) => t.id === latestReview.artifactType)?.label} ·{' '}
                    {latestReview.createdAt}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(latestReview.id, latestReview.improvedVersion)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800"
                  >
                    {copiedId === latestReview.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Copied rewrite
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy rewrite
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <h4 className="text-xs font-semibold text-emerald-700 mb-2">What works well</h4>
                    <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-4">
                      {latestReview.strengths.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-amber-700 mb-2">Gaps to sharpen</h4>
                    <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-4">
                      {latestReview.gapsToFix.map((g, idx) => (
                        <li key={idx}>{g}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 space-y-1.5">
                  <h4 className="text-xs font-semibold text-slate-900">Suggested Rewrite</h4>
                  <p className="text-sm text-slate-900 bg-white border border-slate-200 rounded-lg p-3.5 leading-relaxed">
                    {latestReview.improvedVersion}
                  </p>
                </div>

                <p className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Key principle:</span>{' '}
                  {latestReview.mentorTakeaway}
                </p>
              </div>
            ) : (
              <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center text-sm text-slate-500">
                Paste any draft on the left to get targeted feedback and a role-calibrated rewrite.
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
