import { describe, expect, it } from 'vitest';
import { CHAT_VISIBLE_MESSAGES, type ChatState, chatReducer, initialChatState, QUICK_REPLIES } from './chatReducer';

const reply = (over: Partial<{ reply: string; action: unknown; safety: boolean }> = {}) => ({
  reply: over.reply ?? 'Got it.',
  action: (over.action ?? null) as never,
  safety: over.safety ?? false,
});

const send = (state: ChatState, text: string) => chatReducer(state, { type: 'send', text });

describe('chatReducer', () => {
  it('starts empty and idle', () => {
    expect(initialChatState).toEqual({ messages: [], typing: false, pending: null });
  });

  it('adds the user message and turns typing on', () => {
    const next = send(initialChatState, '  My knee hurts  ');
    expect(next.typing).toBe(true);
    expect(next.pending).toBe('My knee hurts');
    expect(next.messages).toHaveLength(1);
    expect(next.messages[0]).toMatchObject({ role: 'user', text: 'My knee hurts' });
  });

  it('ignores an empty message and a double send while typing', () => {
    expect(send(initialChatState, '   ')).toBe(initialChatState);
    const typing = send(initialChatState, 'hi');
    expect(send(typing, 'again')).toBe(typing);
  });

  it('appends the coach reply with an action card and clears typing', () => {
    const typing = send(initialChatState, 'swap my squats');
    const action = { type: 'swap', label: 'Easier on your knee', detail: 'Back squat -> Leg press' };
    const next = chatReducer(typing, { type: 'reply', response: reply({ reply: 'Try this.', action, safety: false }) });
    expect(next.typing).toBe(false);
    expect(next.pending).toBeNull();
    expect(next.messages).toHaveLength(2);
    expect(next.messages[1]).toMatchObject({ role: 'coach', text: 'Try this.', action });
    expect(next.messages[1].safety).toBeUndefined();
  });

  it('keeps the safety flag on the coach message', () => {
    const next = chatReducer(send(initialChatState, 'my knee hurts'), { type: 'reply', response: reply({ safety: true }) });
    expect(next.messages[1].safety).toBe(true);
  });

  it('ignores a reply when nothing is being sent', () => {
    expect(chatReducer(initialChatState, { type: 'reply', response: reply() })).toBe(initialChatState);
  });

  it('turns a blank reply into an error, not an empty bubble', () => {
    const next = chatReducer(send(initialChatState, 'hi'), { type: 'reply', response: reply({ reply: '   ' }) });
    expect(next.typing).toBe(false);
    expect(next.messages).toHaveLength(1);
    expect(next.messages[0].failed).toBe(true);
  });

  it('marks the user message failed on an error and keeps its text for retry', () => {
    const typing = send(initialChatState, 'What to eat now?');
    const failed = chatReducer(typing, { type: 'error' });
    expect(failed.typing).toBe(false);
    expect(failed.pending).toBe('What to eat now?');
    expect(failed.messages).toHaveLength(1);
    expect(failed.messages[0].failed).toBe(true);
  });

  it('ignores an error when nothing is being sent', () => {
    expect(chatReducer(initialChatState, { type: 'error' })).toBe(initialChatState);
  });

  it('retries the failed message without adding a second copy', () => {
    const failed = chatReducer(send(initialChatState, 'hi'), { type: 'error' });
    const retried = chatReducer(failed, { type: 'retry' });
    expect(retried.typing).toBe(true);
    expect(retried.pending).toBe('hi');
    expect(retried.messages).toHaveLength(1);
    expect(retried.messages[0].failed).toBe(false);
    const done = chatReducer(retried, { type: 'reply', response: reply() });
    expect(done.messages).toHaveLength(2);
    expect(done.messages[1].role).toBe('coach');
  });

  it('ignores retry when nothing failed', () => {
    expect(chatReducer(initialChatState, { type: 'retry' })).toBe(initialChatState);
  });

  it('caps the visible messages', () => {
    let state = initialChatState;
    for (let i = 0; i < CHAT_VISIBLE_MESSAGES + 5; i += 1) {
      state = send(state, `m${i}`);
      state = chatReducer(state, { type: 'reply', response: reply({ reply: `r${i}` }) });
    }
    expect(state.messages).toHaveLength(CHAT_VISIBLE_MESSAGES);
    expect(state.messages[state.messages.length - 1].text).toBe(`r${CHAT_VISIBLE_MESSAGES + 4}`);
  });

  it('hydrates history from the server in order', () => {
    const next = chatReducer(initialChatState, {
      type: 'hydrate',
      messages: [
        { id: 'a', role: 'user', text: 'hi' },
        { id: 'b', role: 'coach', text: 'hello' },
      ],
    });
    expect(next.messages.map((m) => m.text)).toEqual(['hi', 'hello']);
    expect(next.typing).toBe(false);
  });

  it('offers three quick replies', () => {
    expect(QUICK_REPLIES).toHaveLength(3);
    expect(QUICK_REPLIES[0]).toBe('What to eat now?');
  });
});
