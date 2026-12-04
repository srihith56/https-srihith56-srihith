import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, Loader2, Sparkles } from 'lucide-react';
import type { AcademicStage, StudentProfile } from '../types';
import { EMPTY_PROFILE, SAMPLE_STUDENT_PRESETS } from '../lib/storage';

interface OnboardingFlowProps {
  onComplete: (profile: StudentProfile) => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
}

const ACADEMIC_STAGES: AcademicStage[] = [
  'Freshman / 1st Year',
  'Sophomore / 2nd Year',
  'Junior / 3rd Year',
  'Senior / Final Year',
  'Graduate / Masters',
  'Bootcamp / Self-Taught',
];

const TIMELINE_OPTIONS = [
  'Next 3 months',
  'Next 5 months (Internship Recruiting)',
  'Next 6 months',
  'Next 12 months',
  'Before graduation',
];

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  onComplete,
  isSubmitting,
  error,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [profile, setProfile] = useState<StudentProfile>(EMPTY_PROFILE);
  const [imgFailed, setImgFailed] = useState(false);

  const updateField = <K extends keyof StudentProfile>(key: K, value: StudentProfile[K]) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (presetProfile: StudentProfile) => {
    setProfile(presetProfile);
    setStep(1);
  };

  const canAdvanceStep1 =
    profile.name.trim().length > 0 &&
    profile.major.trim().length > 0 &&
    profile.targetRole.trim().length > 0;

  const canAdvanceStep2 = profile.currentSkills.trim().length > 0 && profile.weeklyHours >= 1;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdvanceStep1) {
      setStep(1);
      return;
    }
    await onComplete(profile);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Clean Top Bar */}
      <header className="bg-white border-b border-slate-200 px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        <div className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Northstar
        </div>
        <div className="text-sm text-slate-500 hidden sm:block whitespace-nowrap">
          Personal AI Career Companion for Students
        </div>
        <div className="text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap shrink-0">
          Step {step} of 3
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        {/* Left Column: Editorial Context & Quick Presets */}
        <section className="lg:col-span-5 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 aspect-video">
              {!imgFailed ? (
                <img
                  src="/src/assets/images/onboarding_compass_horizon_1796313627461.jpg"
                  alt="Sunlit student study desk with notebook overlooking a calm horizon"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-blue-50 p-6 text-center">
                  <Compass className="w-8 h-8 text-blue-700 mb-2" />
                  <p className="text-sm font-medium text-slate-700">Northstar Career Companion</p>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <p className="text-sm font-medium text-blue-700">
                Built to know how you work
              </p>
              <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                A career guide that remembers your pace and keeps you moving.
              </h1>
              <p className="text-[15px] leading-relaxed text-slate-600">
                Share where you are in school, what you are aiming toward, and how many hours you actually have each week. Northstar builds your milestone roadmap, tracks your skill gaps, and adapts with you through every check-in.
              </p>
            </div>
          </div>

          {/* Sample Profiles for Immediate Exploration */}
          <div className="border-t border-slate-200 pt-6 space-y-3">
            <p className="text-xs font-medium text-slate-500">
              Want to explore right away? Load an editable student profile:
            </p>
            <div className="space-y-2">
              {SAMPLE_STUDENT_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPreset(preset.profile)}
                  className="w-full text-left px-4 py-3 rounded-lg bg-white border border-slate-200 hover:border-blue-600 hover:bg-blue-50/40 transition-colors"
                >
                  <div className="text-sm font-medium text-slate-900">{preset.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{preset.subtitle}</div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right Column: 3-Step Intake Form */}
        <section className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 h-full flex flex-col justify-between gap-8"
          >
            <div className="space-y-6">
              {/* Step Progress Tabs */}
              <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-lg">
                {[
                  { num: 1 as const, label: '1. Goal & Stage' },
                  { num: 2 as const, label: '2. Skills & Time' },
                  { num: 3 as const, label: '3. How You Learn' },
                ].map((tab) => (
                  <button
                    key={tab.num}
                    type="button"
                    onClick={() => setStep(tab.num)}
                    className={`py-2 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap truncate ${
                      step === tab.num
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-slate-900">
                      Where are you right now, and where are you headed?
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      This anchors your companion’s expectations to your academic timeline.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-sm font-medium text-slate-700">Your first name</span>
                      <input
                        type="text"
                        required
                        placeholder="e.g., Maya"
                        value={profile.name}
                        onChange={(e) => updateField('name', e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
                      />
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-sm font-medium text-slate-700">Academic stage</span>
                      <select
                        value={profile.academicStage}
                        onChange={(e) => updateField('academicStage', e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:border-blue-600"
                      >
                        {ACADEMIC_STAGES.map((stage) => (
                          <option key={stage} value={stage}>
                            {stage}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-slate-700">
                      Major, concentration, or background
                    </span>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Computer Science, Economics, Mechanical Engineering"
                      value={profile.major}
                      onChange={(e) => updateField('major', e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-sm font-medium text-slate-700">Target career goal</span>
                      <input
                        type="text"
                        required
                        placeholder="e.g., Full-Stack Product Engineer, Data Analyst"
                        value={profile.targetRole}
                        onChange={(e) => updateField('targetRole', e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
                      />
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-sm font-medium text-slate-700">Target timeline</span>
                      <select
                        value={profile.targetTimeline}
                        onChange={(e) => updateField('targetTimeline', e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:border-blue-600"
                      >
                        {TIMELINE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-slate-900">
                      Your current toolkit and realistic weekly bandwidth
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      Be honest about your coursework load—your roadmap adapts to your real schedule.
                    </p>
                  </div>

                  <label className="block space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-700">
                        Hours per week for career prep
                      </span>
                      <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                        {profile.weeklyHours} hrs / week
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={25}
                      step={1}
                      value={profile.weeklyHours}
                      onChange={(e) => updateField('weeklyHours', Number(e.target.value))}
                      className="w-full accent-blue-700"
                    />
                    <div className="flex justify-between text-xs text-slate-400 font-mono tabular-nums">
                      <span>2 hrs (light)</span>
                      <span>10 hrs (steady)</span>
                      <span>25 hrs (intensive)</span>
                    </div>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-slate-700">
                      Skills, coursework, or projects you already have
                    </span>
                    <textarea
                      rows={3}
                      required
                      placeholder="e.g., Python fundamentals, built a small React weather app, took Algorithms and Databases..."
                      value={profile.currentSkills}
                      onChange={(e) => updateField('currentSkills', e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-slate-700">
                      Topics or industries that genuinely energize you
                    </span>
                    <input
                      type="text"
                      placeholder="e.g., Climate tech, developer tools, health analytics, interactive design"
                      value={profile.interests}
                      onChange={(e) => updateField('interests', e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
                    />
                  </label>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-slate-900">
                      How can your companion support you best?
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      Understanding your sticking points lets Northstar nudge you constructively.
                    </p>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-slate-700">
                      Biggest hurdle or uncertainty right now
                    </span>
                    <textarea
                      rows={3}
                      placeholder="e.g., Not sure what projects actually stand out to recruiters, or I lose momentum during exam weeks."
                      value={profile.challenges}
                      onChange={(e) => updateField('challenges', e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-slate-700">
                      Preferred way of learning and staying accountable
                    </span>
                    <input
                      type="text"
                      placeholder="e.g., Short weekly challenges, building real projects, mock interview drills"
                      value={profile.learningStyle}
                      onChange={(e) => updateField('learningStyle', e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
                    />
                  </label>
                </div>
              )}

              {error && (
                <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700">
                  {error}
                </div>
              )}
            </div>

            {/* Footer Controls */}
            <div className="border-t border-slate-200 pt-5 flex items-center justify-between gap-4">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
              ) : (
                <div />
              )}

              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (step === 1 && !canAdvanceStep1) return;
                    if (step === 2 && !canAdvanceStep2) return;
                    setStep((s) => (s === 1 ? 2 : 3));
                  }}
                  disabled={(step === 1 && !canAdvanceStep1) || (step === 2 && !canAdvanceStep2)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                >
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isSubmitting || !canAdvanceStep1}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Building Your Blueprint...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Build My Career Blueprint
                    </>
                  )}
                </button>
              )}
            </div>
          </form>
        </section>
      </main>
    </div>
  );
};
