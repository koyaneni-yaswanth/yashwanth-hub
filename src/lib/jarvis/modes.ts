/**
 * JARVIS conversation modes (spec §11). Each mode picks a specialist agent and adds a
 * reasoning protocol to the system prompt. Pure; unit-tested.
 */
import type { BuddyAgentRole } from '../../types';

export type JarvisModeId = 'talk' | 'think' | 'challenge' | 'plan_day' | 'review' | 'research' | 'train' | 'reflect';

export interface JarvisMode {
  id: JarvisModeId;
  label: string;
  hint: string;
  /** undefined = let the router pick the best specialist for the message. */
  agent?: BuddyAgentRole;
  /** Which evidence the orchestrator should attach to the prompt. */
  evidence: Array<'today' | 'postponements' | 'neglected' | 'load' | 'habits' | 'weekly'>;
  protocol: string;
  placeholder: string;
}

export const JARVIS_MODES: JarvisMode[] = [
  {
    id: 'talk',
    label: 'Talk to JARVIS',
    hint: 'Anything — JARVIS picks the right specialist',
    evidence: ['today'],
    protocol: 'Answer naturally and directly. If the question is really a decision or a plan, offer to switch to the matching mode.',
    placeholder: 'Ask anything…',
  },
  {
    id: 'think',
    label: 'Think with JARVIS',
    hint: 'Socratic questions to sharpen your own reasoning',
    agent: 'thinking_partner',
    evidence: [],
    protocol:
      'THINKING MODE: Do not give the answer first. Ask at most 3 focused questions that expose the key assumptions and unknowns, then offer a short framing (first principles, systems view or root cause, whichever fits). Let Yashwanth do the reasoning; respond to his answers by tightening the logic.',
    placeholder: 'Describe a problem you want to think through…',
  },
  {
    id: 'challenge',
    label: 'Challenge my idea',
    hint: 'Assumptions, gaps, counterarguments, a test',
    agent: 'thinking_partner',
    evidence: [],
    protocol:
      'CHALLENGE MODE — reply with these sections: **Intended outcome** · **Assumptions** (mark each stated/hidden) · **Missing evidence** · **Weak points or contradictions** · **Strongest counterargument** · **Alternative approach** · **Cheapest test** (what result would change your mind) · **My recommendation & why**. Be specific and respectful; never agree just to please.',
    placeholder: 'Pitch the idea you want stress-tested…',
  },
  {
    id: 'plan_day',
    label: 'Plan my day',
    hint: 'One objective, three actions, a focus block',
    agent: 'strategist',
    evidence: ['today', 'load', 'postponements'],
    protocol:
      'PLANNING MODE: Using only the evidence below, propose: the single most important objective, three priority actions, deadlines to watch, likely obstacles, and one recommended focus block with a time. If there is more work than available hours, say what to drop. Ask before creating any task or event.',
    placeholder: 'Anything special about today? (optional)',
  },
  {
    id: 'review',
    label: 'Review my progress',
    hint: 'Evidence-based look at goals, tasks and habits',
    agent: 'accountability',
    evidence: ['weekly', 'postponements', 'neglected', 'habits'],
    protocol:
      'REVIEW MODE: Assess progress strictly from the evidence below and cite it. Separate what was completed, what slipped, and what is blocked. For anything postponed repeatedly, ask why before suggesting a new date. Do not invent a productivity score.',
    placeholder: 'Which period or project should we review?',
  },
  {
    id: 'research',
    label: 'Research with me',
    hint: 'Concepts, papers, research questions, gaps',
    agent: 'research',
    evidence: [],
    protocol:
      'RESEARCH MODE: Build understanding step by step (intuition → formal statement → worked example → open questions). When discussing literature, cite only sources you can name with confidence and flag uncertainty; never fabricate papers or results. End with one well-formed research question or next reading.',
    placeholder: 'What concept or research question are you working on?',
  },
  {
    id: 'train',
    label: 'Train my thinking',
    hint: 'Opens the Thinking Gym',
    agent: 'thinking_partner',
    evidence: [],
    protocol: 'TRAINING MODE: Coach the reasoning process. Give feedback on clarity, assumptions, evidence, logic, alternatives, creativity and practicality.',
    placeholder: 'Use the Thinking Gym to start an exercise.',
  },
  {
    id: 'reflect',
    label: 'Reflect on my decisions',
    hint: 'Decision journal, lessons, patterns',
    agent: 'growth_coach',
    evidence: ['habits'],
    protocol:
      'REFLECTION MODE: Help Yashwanth reflect on a decision or experience: what he expected, what happened, what he controlled, what he would repeat or change, and the lesson. Point out a recurring pattern only if the evidence shows it at least twice, and show that evidence. No personality labels or clinical language. Offer to save the lesson to memory (he confirms).',
    placeholder: 'Which decision or experience do you want to reflect on?',
  },
];

export function getJarvisMode(id: JarvisModeId | undefined): JarvisMode {
  return JARVIS_MODES.find((m) => m.id === id) || JARVIS_MODES[0];
}
