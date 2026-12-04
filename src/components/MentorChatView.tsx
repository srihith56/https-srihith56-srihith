import React, { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Check, Loader2, Send } from 'lucide-react';
import type { ChatMessage, CoachingMode, MemoryNote, StudentWorkspaceState } from '../types';
import { streamMentorChat } from '../lib/api';
import { createId } from '../lib/storage';
import { ProseContent } from './ProseContent';

interface MentorChatViewProps {
  state: StudentWorkspaceState;
  initialPrompt?: string | null;
  onConsumeInitialPrompt: () => void;
  onUpdateChatMessages: (messages: ChatMessage[]) => void;
  onAddMemoryNote: (category: MemoryNote['category'], note: string, source?: MemoryNote['source']) => void;
}

const COACHING_MODES: Array<{ id: CoachingMode; label: string; description: string }> = [
  {
    id: 'guidance',
    label: 'Ongoing Guidance',
    description: 'Strategic advice tied to your active milestone and schedule.',
  },
  {
    id: 'mock_interview',
    label: 'Mock Interview',
    description: 'Practice realistic role questions one at a time with critique.',
  },
  {
    id: 'project_lab',
    label: 'Project Lab',
    description: 'Scope, unblock, or polish a portfolio project.',
  },
  {
    id: 'clarity_reset',
    label: 'Clarity Reset',
    description: 'When stuck or overwhelmed—shrink the next step cleanly.',
  },
];

export const MentorChatView: React.FC<MentorChatViewProps> = ({
  state,
  initialPrompt,
  onConsumeInitialPrompt,
  onUpdateChatMessages,
  onAddMemoryNote,
}) => {
  const [mode, setMode] = useState<CoachingMode>('guidance');
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessageIds, setSavedMessageIds] = useState<Record<string, boolean>>({});
  const [emblemFailed, setEmblemFailed] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialPrompt) {
      setInput(initialPrompt);
      onConsumeInitialPrompt();
    }
  }, [initialPrompt, onConsumeInitialPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.chatMessages.length, isStreaming]);

  const activePhase = state.phases.find((p) => p.milestones.some((m) => !m.completed));
  const nextMilestone = activePhase?.milestones.find((m) => !m.completed);

  const quickPrompts = [
    nextMilestone
      ? `Help me get started on "${nextMilestone.title}" given my ${state.profile.weeklyHours} hrs/week schedule.`
      : `What should I focus on next to strengthen my ${state.profile.targetRole} candidacy?`,
    `Run a 1-question mock interview for ${state.profile.targetRole} at my level and critique my answer.`,
    `Suggest a portfolio project idea that uses my background in ${state.profile.major}.`,
    `I'm feeling a little behind this week—help me simplify what matters most.`,
  ];

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isStreaming) return;

    setError(null);
    setInput('');

    const userMsg: ChatMessage = {
      id: createId('msg'),
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      mode,
    };

    const assistantMsgId = createId('msg');
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      mode,
    };

    const priorHistory = state.chatMessages;
    let workingMessages = [...priorHistory, userMsg, assistantPlaceholder];
    onUpdateChatMessages(workingMessages);
    setIsStreaming(true);

    try {
      let accumulated = '';
      await streamMentorChat({
        state,
        messages: priorHistory,
        userMessage: trimmed,
        mode,
        onChunk: (chunk) => {
          accumulated += chunk;
          workingMessages = workingMessages.map((m) =>
            m.id === assistantMsgId ? { ...m, content: accumulated } : m
          );
          onUpdateChatMessages(workingMessages);
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach your AI companion.';
      setError(msg);
      // Remove empty assistant placeholder if streaming failed before first chunk
      onUpdateChatMessages([...priorHistory, userMsg]);
    } finally {
      setIsStreaming(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handlePinInsight = (msg: ChatMessage) => {
    const firstSentence = msg.content.split(/(?<=[.!?])\s+/)[0]?.slice(0, 180) || msg.content.slice(0, 180);
    onAddMemoryNote('Mentor Observation', firstSentence, 'mentor');
    setSavedMessageIds((prev) => ({ ...prev, [msg.id]: true }));
  };

  const activeModeMeta = COACHING_MODES.find((m) => m.id === mode)!;

  return (
    <div className="bg-white border border-slate-200 rounded-xl flex flex-col h-[calc(100vh-9.5rem)] min-h-[560px]">
      {/* Mode Selector Header */}
      <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {!emblemFailed ? (
            <img
              src="/src/assets/images/mentor_avatar_emblem_1796313626697.jpg"
              alt="Northstar compass emblem"
              referrerPolicy="no-referrer"
              onError={() => setEmblemFailed(true)}
              className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
            />
          ) : null}
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Mentor Session · {activeModeMeta.label}
            </h2>
            <p className="text-xs text-slate-500">{activeModeMeta.description}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {COACHING_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === m.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation History */}
      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
        {state.chatMessages.length === 0 ? (
          <div className="max-w-2xl mx-auto py-8 space-y-6">
            <div className="space-y-2 text-center">
              <h3 className="font-display text-xl font-semibold text-slate-900">
                Ready whenever you are, {state.profile.name}.
              </h3>
              <p className="text-sm text-slate-600">
                Northstar brings your skill matrix, {state.memoryNotes.length} memory notes, and active roadmap into every reply.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {quickPrompts.map((promptText, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => sendMessage(promptText)}
                  className="text-left p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:border-blue-600 hover:bg-blue-50/40 transition-colors text-sm text-slate-800 leading-snug"
                >
                  {promptText}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-6">
            {state.chatMessages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div className="text-xs text-slate-400 mb-1.5 font-mono tabular-nums">
                    {isUser ? state.profile.name : 'Northstar'} · {msg.timestamp}
                  </div>
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3.5 ${
                      isUser
                        ? 'bg-blue-700 text-white text-[15px] leading-relaxed'
                        : 'bg-slate-50 border border-slate-200 text-slate-800'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    ) : msg.content ? (
                      <ProseContent text={msg.content} />
                    ) : (
                      <div className="inline-flex items-center gap-2 text-sm text-slate-500">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Thinking through your plan...
                      </div>
                    )}
                  </div>

                  {!isUser && msg.content && !isStreaming && (
                    <button
                      type="button"
                      onClick={() => handlePinInsight(msg)}
                      disabled={Boolean(savedMessageIds[msg.id])}
                      className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-blue-700 disabled:text-emerald-700 transition-colors"
                    >
                      {savedMessageIds[msg.id] ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Saved to Student Memory
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="w-3.5 h-3.5" /> Save key insight to Memory
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Input Composer */}
      <div className="border-t border-slate-200 p-4 sm:px-6 bg-white rounded-b-xl space-y-2.5">
        {error && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="max-w-3xl mx-auto flex items-end gap-3">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage(input);
              }
            }}
            placeholder={`Ask Northstar anything about ${state.profile.targetRole}...`}
            className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 resize-none focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 h-[42px] text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
          >
            {isStreaming ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Send
          </button>
        </form>
      </div>
    </div>
  );
};
