import React, { useState } from 'react';
import {
  BrainCircuit,
  Compass,
  Map,
  Menu,
  MessageSquare,
  RotateCcw,
  X,
} from 'lucide-react';
import type { StudentProfile } from '../types';

export type WorkspaceTab = 'today' | 'roadmap' | 'mentor' | 'memory';

interface SidebarLayoutProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  profile: StudentProfile;
  onResetWorkspace: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'today', label: 'Today & Check-in', icon: Compass },
  { id: 'roadmap', label: 'Goal Roadmap', icon: Map },
  { id: 'mentor', label: 'Mentor Session', icon: MessageSquare },
  { id: 'memory', label: 'Skill Map & Memory', icon: BrainCircuit },
];

export const SidebarLayout: React.FC<SidebarLayoutProps> = ({
  activeTab,
  onSelectTab,
  profile,
  onResetWorkspace,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [emblemFailed, setEmblemFailed] = useState(false);

  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab)!;

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-2 pt-1">
          <div className="flex items-center gap-2.5">
            {!emblemFailed ? (
              <img
                src="/src/assets/images/mentor_avatar_emblem_1796313626697.jpg"
                alt="Northstar"
                referrerPolicy="no-referrer"
                onError={() => setEmblemFailed(true)}
                className="w-7 h-7 rounded-md object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <Compass className="w-6 h-6 text-blue-700 shrink-0" />
            )}
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              Northstar
            </span>
          </div>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Workspace views" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-blue-700' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Student Identity & Reset */}
      <div className="border-t border-slate-200 pt-4 px-2 space-y-3">
        <div className="space-y-0.5">
          <div className="text-sm font-semibold text-slate-900 truncate">{profile.name}</div>
          <div className="text-xs text-slate-500 truncate">{profile.targetRole}</div>
          <div className="text-xs text-slate-400 truncate">{profile.academicStage}</div>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Switch or Reset Profile
          </button>
        ) : (
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
            <p className="text-xs text-slate-700">Start fresh with a new student profile?</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onResetWorkspace();
                }}
                className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[80vw] bg-white border-r border-slate-200 h-full">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-6 lg:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400 hidden sm:inline">Northstar</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {activeNav.label}
              </h1>
            </div>
          </div>

          <div className="shrink-0">
            {activeTab !== 'mentor' ? (
              <button
                type="button"
                onClick={() => onSelectTab('mentor')}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                Ask Mentor
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectTab('today')}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Back to Today
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-6 lg:px-8 py-8">
          {children}
        </main>
      </div>
    </div>
  );
};
