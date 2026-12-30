// T28 Coach chat: the pure message-list state for the chat screen. Sending, the typing indicator, the reply (with
// an optional action card and safety note), an error that keeps the message for "Tap to retry", and a retry that
// resends the same text. No React, no network: the screen and the tests drive it together.

import type { ChatAction, ChatResponse } from '@gymapp/shared';

export type ChatRole = 'user' | 'coach';

/** One message on screen. A coach message may carry an action card or the health safety note. */
export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  /** The swap / shorten / move_day card the coach offers, when the reply had one. */
  action?: ChatAction | null;
  /** The reply carried the health guardrail flag: show the "not a doctor" note under it. */
  safety?: boolean;
  /** Sending failed: the message stays with "Tap to retry". */
  failed?: boolean;
}

export interface ChatState {
  messages: ChatMessage[];
  /** The coach is typing (three bouncing dots). */
  typing: boolean;
  /** The text of the message being sent again, kept for retry. */
  pending: string | null;
}

export const initialChatState: ChatState = { messages: [], typing: false, pending: null };

export type ChatEvent =
  | { type: 'send'; text: string }
  | { type: 'typing'; on: boolean }
  | { type: 'reply'; response: ChatResponse }
  | { type: 'error' }
  | { type: 'retry' }
  | { type: 'hydrate'; messages: ChatMessage[] };

/** How many messages the screen keeps: enough for a conversation, not a scroll of history. */
export const CHAT_VISIBLE_MESSAGES = 40;

const MAX_MESSAGE = 500;

const trim = (text: string) => text.replace(/\s+/g, ' ').trim();

/** A stable-enough id for a message: the role, a counter and the time, unique inside one screen. */
function nextId(messages: readonly ChatMessage[], role: ChatRole): string {
  let n = messages.length + 1;
  for (;;) {
    const id = `${role}-${n}`;
    if (!messages.some((m) => m.id === id)) return id;
    n += 1;
  }
}

/**
 * The chat state machine. `send` appends the user's message and turns the typing indicator on; `reply` appends the
 * coach's answer and turns it off; `error` marks the user's message as failed and keeps its text for `retry`.
 * Ignored events (a reply with nothing pending, a send while typing) leave the state unchanged, so a double tap
 * cannot post twice.
 */
export function chatReducer(state: ChatState, event: ChatEvent): ChatState {
  switch (event.type) {
    case 'hydrate':
      return { ...state, messages: [...event.messages].slice(-CHAT_VISIBLE_MESSAGES) };
    case 'send': {
      const text = trim(event.text).slice(0, MAX_MESSAGE);
      if (!text || state.typing) return state;
      const message: ChatMessage = { id: nextId(state.messages, 'user'), role: 'user', text };
      const messages = [...state.messages, message].slice(-CHAT_VISIBLE_MESSAGES);
      return { messages, typing: true, pending: text };
    }
    case 'typing':
      return event.on === state.typing ? state : { ...state, typing: event.on };
    case 'reply': {
      if (!state.typing) return state;
      const { reply, action, safety } = event.response;
      const text = trim(reply);
      if (!text) return chatReducer(state, { type: 'error' });
      const message: ChatMessage = {
        id: nextId(state.messages, 'coach'),
        role: 'coach',
        text,
        ...(action ? { action } : {}),
        ...(safety ? { safety: true } : {}),
      };
      const messages = [...state.messages, message].slice(-CHAT_VISIBLE_MESSAGES);
      return { messages, typing: false, pending: null };
    }
    case 'error': {
      if (!state.typing) return state;
      const last = [...state.messages].reverse().find((m) => m.role === 'user');
      if (!last) return { ...state, typing: false, pending: null };
      const messages = state.messages.map((m) => (m.id === last.id ? { ...m, failed: true } : m));
      return { messages, typing: false, pending: last.text };
    }
    case 'retry': {
      const text = state.pending ?? [...state.messages].reverse().find((m) => m.role === 'user' && m.failed)?.text ?? null;
      if (!text || state.typing) return state;
      const messages = state.messages.map((m) => (m.role === 'user' && m.text === text && m.failed ? { ...m, failed: false } : m));
      return { messages, typing: true, pending: text };
    }
    default:
      return state;
  }
}

/** The quick replies above the input: tappable prompts that send a canned question. */
export const QUICK_REPLIES = ['What to eat now?', 'I\u2019m tired', 'Shorter workout'] as const;

/** A short label for an action card, with a sensible default when the reply has no detail. */
export function actionTitle(action: ChatAction): string {
  return action.label || action.type;
}
