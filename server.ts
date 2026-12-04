import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  ArtifactReview,
  ChatMessage,
  CheckInMood,
  CoachingMode,
  Milestone,
  StudentProfile,
  StudentWorkspaceState,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function handleGeminiError(res: Response, err: unknown) {
  console.error('Gemini API error:', err);
  const message = err instanceof Error ? err.message : String(err);

  if (message === 'MISSING_API_KEY') {
    return res.status(503).json({
      error: 'Gemini API key is not configured yet. Please check Settings > Secrets.',
      code: 'MISSING_API_KEY',
    });
  }
  if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('403')) {
    return res.status(403).json({
      error: 'Gemini API key was rejected. Please verify your key in Settings > Secrets.',
      code: 'API_KEY_INVALID',
    });
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return res.status(429).json({
      error: 'Rate limit reached for Gemini API. Please wait a moment and try again.',
      code: 'RATE_LIMITED',
    });
  }
  return res.status(500).json({
    error: 'Unable to reach your AI companion right now. Please try again.',
    details: message,
  });
}

function summarizeStudentContext(state: StudentWorkspaceState): string {
  const { profile, skills, phases, memoryNotes, checkIns, focusActions } = state;

  const totalTasks = phases.reduce(
    (sum, p) => sum + p.milestones.reduce((mSum, m) => mSum + m.tasks.length, 0),
    0
  );
  const completedTasks = phases.reduce(
    (sum, p) =>
      sum + p.milestones.reduce((mSum, m) => mSum + m.tasks.filter((t) => t.completed).length, 0),
    0
  );

  const activePhase =
    phases.find((p) => p.milestones.some((m) => !m.completed)) ?? phases[phases.length - 1];
  const nextMilestone = activePhase?.milestones.find((m) => !m.completed);

  const skillSummary = skills
    .map((s) => `${s.name} (${s.currentLevel}/${s.targetLevel})`)
    .join(', ');

  const memorySummary = memoryNotes
    .slice(0, 12)
    .map((n) => `[${n.category}] ${n.note}`)
    .join('\n- ');

  const recentCheckIns = checkIns
    .slice(0, 3)
    .map((c) => `${c.date} (${c.mood}): "${c.reflection}"`)
    .join('\n- ');

  const openFocus = focusActions
    .filter((f) => !f.completed)
    .map((f) => `${f.title} (${f.estimatedMinutes}m)`)
    .join('; ');

  return `
STUDENT PROFILE
- Name: ${profile.name}
- Academic Stage: ${profile.academicStage}
- Major / Field: ${profile.major}
- Target Career Goal: ${profile.targetRole}
- Target Timeline: ${profile.targetTimeline}
- Available Weekly Hours: ${profile.weeklyHours} hrs/week
- Self-reported Current Skills: ${profile.currentSkills}
- Interests & Motivations: ${profile.interests}
- Key Challenges / Worries: ${profile.challenges}
- Preferred Learning Style: ${profile.learningStyle}

PROGRESS & CURRENT POSITION
- Overall Roadmap Tasks Completed: ${completedTasks}/${totalTasks}
- Active Phase: ${activePhase ? `${activePhase.title} (${activePhase.timeframe})` : 'None'}
- Next Active Milestone: ${nextMilestone ? `${nextMilestone.title} — Deliverable: ${nextMilestone.deliverable}` : 'All milestones completed'}
- Open Focus Items This Week: ${openFocus || 'None queued'}

SKILL MATRIX (Current / Target out of 5)
${skillSummary || 'Not mapped yet'}

WHAT YOU REMEMBER ABOUT THIS STUDENT
- ${memorySummary || 'No extra notes yet'}

RECENT CHECK-INS
- ${recentCheckIns || 'No check-ins logged yet'}
`.trim();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // 1. Generate personalized Career Blueprint & Roadmap from student profile
  app.post('/api/companion/blueprint', async (req: Request, res: Response) => {
    try {
      const { profile } = req.body as { profile: StudentProfile };
      if (!profile || !profile.name || !profile.targetRole) {
        return res.status(400).json({ error: 'Student name and target role are required.' });
      }

      const ai = getAiClient();

      const prompt = `
Create a deeply personalized career blueprint for this student:
- Name: ${profile.name}
- Academic Stage: ${profile.academicStage}
- Major / Background: ${profile.major}
- Target Career Goal: ${profile.targetRole}
- Target Timeline: ${profile.targetTimeline}
- Weekly Study/Build Hours Available: ${profile.weeklyHours} hours/week
- Current Skills & Experience: ${profile.currentSkills || 'Beginner'}
- Interests: ${profile.interests || 'Not specified'}
- Biggest Challenges or Doubts: ${profile.challenges || 'Not specified'}
- Learning Style: ${profile.learningStyle || 'Hands-on projects'}

Design a realistic, encouraging, concrete roadmap tailored strictly to their ${profile.weeklyHours} hrs/week bandwidth and ${profile.targetTimeline} horizon.
Keep milestone descriptions crisp, practical, and specific to ${profile.targetRole}. Avoid generic fluff.
`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are Northstar, an insightful, warm, and pragmatic personal AI career mentor for students. You never give generic advice—every recommendation is calibrated to the student’s actual major, weekly hours, current skills, and worries.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              companionGreeting: {
                type: Type.STRING,
                description:
                  'A warm, perceptive 2-sentence welcome directly addressing the student by name and reflecting an understanding of their background, goal, and constraints.',
              },
              northStarSummary: {
                type: Type.STRING,
                description: 'A crisp 1-sentence positioning statement describing their career target and edge.',
              },
              coreStrengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 specific strengths or advantages drawn from the student profile.',
              },
              initialMemoryNotes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: {
                      type: Type.STRING,
                      description:
                        'One of: Strength, Working Style, Constraint, Goal Nuance, Mentor Observation',
                    },
                    note: { type: Type.STRING },
                  },
                  required: ['category', 'note'],
                },
                description: '3 to 4 durable observations the companion remembers to personalize future guidance.',
              },
              skills: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    category: { type: Type.STRING },
                    currentLevel: { type: Type.INTEGER, description: '1 to 5 based on student input' },
                    targetLevel: { type: Type.INTEGER, description: '3 to 5 needed for target role' },
                    rationale: { type: Type.STRING, description: '1 short sentence why this skill matters' },
                  },
                  required: ['name', 'category', 'currentLevel', 'targetLevel', 'rationale'],
                },
                description: '6 core skills required for the target role.',
              },
              phases: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    timeframe: { type: Type.STRING },
                    objective: { type: Type.STRING },
                    milestones: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          description: { type: Type.STRING },
                          estimatedHours: { type: Type.INTEGER },
                          skillFocus: { type: Type.STRING },
                          deliverable: { type: Type.STRING },
                          tasks: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                            description: '3 concrete, checkable micro-tasks',
                          },
                        },
                        required: [
                          'title',
                          'description',
                          'estimatedHours',
                          'skillFocus',
                          'deliverable',
                          'tasks',
                        ],
                      },
                    },
                  },
                  required: ['title', 'timeframe', 'objective', 'milestones'],
                },
                description: '3 progressive phases (each with 2 milestones) from current state to target role.',
              },
              thisWeekFocus: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    estimatedMinutes: { type: Type.INTEGER },
                    whyItMatters: { type: Type.STRING },
                  },
                  required: ['title', 'estimatedMinutes', 'whyItMatters'],
                },
                description: '3 high-leverage micro-actions the student can finish this week.',
              },
            },
            required: [
              'companionGreeting',
              'northStarSummary',
              'coreStrengths',
              'initialMemoryNotes',
              'skills',
              'phases',
              'thisWeekFocus',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 2. Daily / Weekly Check-in with adaptive coaching + memory/skill updates
  app.post('/api/companion/checkin', async (req: Request, res: Response) => {
    try {
      const { state, mood, reflection } = req.body as {
        state: StudentWorkspaceState;
        mood: CheckInMood;
        reflection: string;
      };

      if (!state || !reflection?.trim()) {
        return res.status(400).json({ error: 'Check-in reflection text is required.' });
      }

      const ai = getAiClient();
      const context = summarizeStudentContext(state);

      const prompt = `
${context}

NEW STUDENT CHECK-IN
- Current Mood / Energy: ${mood}
- Reflection: "${reflection}"

Respond as their personal AI career companion who genuinely remembers their goal, constraints, and recent progress.
1. Give a grounded, empathetic, specific 2-4 sentence coaching response that validates where they are and connects back to their goal.
2. Suggest ONE concrete, bite-sized next action calibrated to their mood (${mood}) and available time.
3. If the reflection reveals a new preference, blocker, win, or constraint worth remembering long-term, propose a concise memory note.
4. If the reflection demonstrates clear growth or practice in one of their tracked skills, propose a +1 (or -1 if they discovered a major gap) adjustment to that exact skill name.
`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are Northstar, a deeply perceptive personal AI career companion. Be human, calm, encouraging, and hyper-specific—never preachy or generic.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              mentorResponse: { type: Type.STRING },
              suggestedAction: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  estimatedMinutes: { type: Type.INTEGER },
                  whyItMatters: { type: Type.STRING },
                },
                required: ['title', 'estimatedMinutes', 'whyItMatters'],
              },
              proposedMemoryUpdate: {
                type: Type.OBJECT,
                properties: {
                  shouldAdd: { type: Type.BOOLEAN },
                  category: {
                    type: Type.STRING,
                    description: 'Strength, Working Style, Constraint, Goal Nuance, or Mentor Observation',
                  },
                  note: { type: Type.STRING },
                },
                required: ['shouldAdd', 'category', 'note'],
              },
              proposedSkillAdjustment: {
                type: Type.OBJECT,
                properties: {
                  shouldAdjust: { type: Type.BOOLEAN },
                  skillName: { type: Type.STRING },
                  delta: { type: Type.INTEGER },
                  reason: { type: Type.STRING },
                },
                required: ['shouldAdjust', 'skillName', 'delta', 'reason'],
              },
            },
            required: ['mentorResponse', 'suggestedAction', 'proposedMemoryUpdate', 'proposedSkillAdjustment'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 3. Streaming Mentor Chat with full student memory & coaching modes
  app.post('/api/companion/chat', async (req: Request, res: Response) => {
    try {
      const { state, messages, userMessage, mode } = req.body as {
        state: StudentWorkspaceState;
        messages: ChatMessage[];
        userMessage: string;
        mode: CoachingMode;
      };

      if (!state || !userMessage?.trim()) {
        return res.status(400).json({ error: 'Message content is required.' });
      }

      const ai = getAiClient();
      const context = summarizeStudentContext(state);

      const modeInstructions: Record<CoachingMode, string> = {
        guidance:
          'Coaching Mode: Ongoing Guidance. Give thoughtful, tailored advice referencing their active milestone, schedule, and memories. End with 1 clear next question or micro-step when helpful.',
        mock_interview:
          'Coaching Mode: Mock Interviewer. Conduct a realistic, supportive interview practice calibrated to their target role and current level. Ask one question at a time, or evaluate their answer sharply with concrete improvements.',
        project_lab:
          'Coaching Mode: Portfolio & Project Lab. Help them scope, debug, or differentiate a portfolio project that proves their skills for their target role within their weekly time budget.',
        clarity_reset:
          'Coaching Mode: Clarity & Momentum Reset. The student may feel overwhelmed, behind, or unsure. De-escalate pressure, re-anchor on what already works, and shrink the next step to something achievable in 20–30 minutes.',
      };

      const systemInstruction = `
You are Northstar, a personal AI career companion for ${state.profile.name}.
You maintain continuous understanding of who this student is, what they are aiming for, and how they learn best.

${context}

${modeInstructions[mode || 'guidance']}

Style guidelines:
- Speak directly to ${state.profile.name} in clear, warm, concise prose.
- Use short paragraphs and clean bullet points when outlining steps.
- Never invent fake scores or robotic disclaimers. Reference specific skills, milestones, or memory notes naturally so the student feels genuinely known.
`;

      const historyContents = (messages || []).slice(-12).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const stream = await ai.models.generateContentStream({
        model: MODEL_NAME,
        contents: [
          ...historyContents,
          { role: 'user', parts: [{ text: userMessage }] },
        ],
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      for await (const chunk of stream) {
        if (chunk.text) {
          res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      if (!res.headersSent) {
        return handleGeminiError(res, err);
      }
      const message = err instanceof Error ? err.message : String(err);
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    }
  });

  // 4. Adapt / Recalibrate Roadmap when student's schedule or interests shift
  app.post('/api/companion/adapt-roadmap', async (req: Request, res: Response) => {
    try {
      const { state, requestReason } = req.body as {
        state: StudentWorkspaceState;
        requestReason: string;
      };

      if (!state || !requestReason?.trim()) {
        return res.status(400).json({ error: 'Please explain how you want to adapt your roadmap.' });
      }

      const ai = getAiClient();
      const context = summarizeStudentContext(state);

      const currentPhasesSnapshot = state.phases.map((p) => ({
        title: p.title,
        timeframe: p.timeframe,
        objective: p.objective,
        milestones: p.milestones.map((m) => ({
          title: m.title,
          completed: m.completed,
          deliverable: m.deliverable,
          tasks: m.tasks,
        })),
      }));

      const prompt = `
${context}

CURRENT ROADMAP SNAPSHOT
${JSON.stringify(currentPhasesSnapshot, null, 2)}

STUDENT'S ADAPTATION REQUEST
"${requestReason}"

Recalibrate their roadmap thoughtfully. Preserve completed milestones/tasks where appropriate, and reshape upcoming phases, timeframes, or tasks to reflect this update while keeping them moving toward ${state.profile.targetRole}.
`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are Northstar, adapting a student’s career roadmap in real time so their plan fits their real life without losing momentum.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              mentorExplanation: {
                type: Type.STRING,
                description: '2-3 sentences explaining what changed and why it keeps them on track.',
              },
              newMemoryNote: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  note: { type: Type.STRING },
                },
                required: ['category', 'note'],
              },
              updatedPhases: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    timeframe: { type: Type.STRING },
                    objective: { type: Type.STRING },
                    milestones: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          description: { type: Type.STRING },
                          estimatedHours: { type: Type.INTEGER },
                          skillFocus: { type: Type.STRING },
                          deliverable: { type: Type.STRING },
                          completed: { type: Type.BOOLEAN },
                          tasks: {
                            type: Type.ARRAY,
                            items: {
                              type: Type.OBJECT,
                              properties: {
                                title: { type: Type.STRING },
                                completed: { type: Type.BOOLEAN },
                              },
                              required: ['title', 'completed'],
                            },
                          },
                        },
                        required: [
                          'title',
                          'description',
                          'estimatedHours',
                          'skillFocus',
                          'deliverable',
                          'completed',
                          'tasks',
                        ],
                      },
                    },
                  },
                  required: ['title', 'timeframe', 'objective', 'milestones'],
                },
              },
            },
            required: ['mentorExplanation', 'newMemoryNote', 'updatedPhases'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 5. Deep-Dive Execution Guide for a specific Milestone
  app.post('/api/companion/milestone-guide', async (req: Request, res: Response) => {
    try {
      const { state, milestone, phaseTitle } = req.body as {
        state: StudentWorkspaceState;
        milestone: Milestone;
        phaseTitle: string;
      };

      if (!state || !milestone) {
        return res.status(400).json({ error: 'Student state and milestone are required.' });
      }

      const ai = getAiClient();
      const context = summarizeStudentContext(state);

      const prompt = `
${context}

TARGET MILESTONE TO BREAK DOWN
- Phase: ${phaseTitle}
- Milestone: ${milestone.title}
- Description: ${milestone.description}
- Skill Focus: ${milestone.skillFocus}
- Deliverable: ${milestone.deliverable}
- Estimated Effort: ${milestone.estimatedHours} hours

Create a crisp, practical study & execution brief tailored specifically to ${state.profile.name}'s current skill level and learning style (${state.profile.learningStyle}).
`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are Northstar. Produce concrete, tactical execution guides for students—no vague platitudes.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              approachSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '4 ordered, concrete steps to execute this milestone.',
              },
              projectSpecOrExercise: {
                type: Type.STRING,
                description: 'A tailored mini-project spec or hands-on exercise matching their goal.',
              },
              pitfallsToAvoid: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2-3 common student mistakes on this topic and how to avoid them.',
              },
              readinessCheck: {
                type: Type.STRING,
                description: 'How the student knows they are truly ready to mark this milestone complete.',
              },
            },
            required: ['approachSteps', 'projectSpecOrExercise', 'pitfallsToAvoid', 'readinessCheck'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 6. Readiness Lab: Review a resume bullet, project pitch, LinkedIn bio, or interview answer
  app.post('/api/companion/review-artifact', async (req: Request, res: Response) => {
    try {
      const { state, artifactType, content } = req.body as {
        state: StudentWorkspaceState;
        artifactType: ArtifactReview['artifactType'];
        content: string;
      };

      if (!state || !content?.trim()) {
        return res.status(400).json({ error: 'Please paste your draft text for review.' });
      }

      const ai = getAiClient();
      const context = summarizeStudentContext(state);

      const typeLabel: Record<ArtifactReview['artifactType'], string> = {
        resume_bullet: 'Resume Bullet Points',
        project_pitch: 'Portfolio Project Pitch',
        linkedin_about: 'LinkedIn About Summary',
        interview_answer: 'Behavioral / Technical Interview Answer',
      };

      const prompt = `
${context}

ARTIFACT TYPE: ${typeLabel[artifactType]}
STUDENT DRAFT:
"""
${content}
"""

Evaluate this strictly against what hiring managers look for in ${state.profile.targetRole} candidates at the ${state.profile.academicStage} level.
Provide specific strengths, sharp gaps to fix, an immediately usable improved rewrite, and one encouraging mentor takeaway.
`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are Northstar, an insightful career coach reviewing a student’s real career artifact. Be constructive, concrete, and preserve their authentic voice.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              strengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2-3 things working well in their draft.',
              },
              gapsToFix: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2-3 specific weaknesses (e.g. missing impact metrics, unclear role scope).',
              },
              improvedVersion: {
                type: Type.STRING,
                description: 'A crisp, elevated rewrite ready to copy and adapt.',
              },
              mentorTakeaway: {
                type: Type.STRING,
                description: '1 concise coaching takeaway they can apply across future drafts.',
              },
            },
            required: ['strengths', 'gapsToFix', 'improvedVersion', 'mentorTakeaway'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // Serve frontend
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Northstar server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
