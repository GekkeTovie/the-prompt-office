import { beforeEach, describe, expect, it } from 'vitest';
import { createInitialState, finishWeeklyReview, recordReview, startNewWeek } from './office';
import type { Review, WeeklyReview } from './review';
import { draftKey, loadDraft, loadState, saveDraftFor, saveState } from './storage';

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  clear(): void {
    this.map.clear();
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  get length(): number {
    return this.map.size;
  }
}

let store: MemoryStorage;

beforeEach(() => {
  store = new MemoryStorage();
  (globalThis as unknown as { window: { localStorage: MemoryStorage } }).window = { localStorage: store };
});

describe('office state storage', () => {
  it('returns a fresh week when nothing is saved', () => {
    expect(loadState()).toEqual(createInitialState());
  });

  it('round-trips a played week', () => {
    let state = createInitialState();
    state = { ...state, clockedIn: true, clarified: ['mon-toaster'] };
    state = recordReview(state, {
      accepted: true,
      score: 9,
      review: 'Good work, clerk.',
      remark: 'FILED.',
      nextAssignmentHint: 'Paperclips tomorrow.',
    });
    state = { ...state, entries: state.entries.map((entry, i) => (i === 0 ? { ...entry, deliverable: 'Dear Toaster, ...' } : entry)) };
    saveState(state);
    expect(loadState()).toEqual(state);
  });

  it('falls back to a fresh week on corrupt or foreign storage', () => {
    store.setItem('prompt_office_state_v1', '{not json');
    expect(loadState()).toEqual(createInitialState());
    store.setItem('prompt_office_state_v1', JSON.stringify({ version: 99 }));
    expect(loadState()).toEqual(createInitialState());
    store.setItem('prompt_office_state_v1', JSON.stringify({ version: 1, entries: [{ status: 'weird' }] }));
    expect(loadState()).toEqual(createInitialState());
  });

  it('drops a weekly review that is missing or invalid', () => {
    const state = createInitialState();
    store.setItem(
      'prompt_office_state_v1',
      JSON.stringify({ ...state, phase: 'review-done', currentIndex: 5, weekly: { headline: 'x' } }),
    );
    const loaded = loadState();
    expect(loaded.phase).toBe('week-done');
    expect(loaded.weekly).toBeNull();
  });

  it('round-trips the archive after a new week starts, with Friday feedback kept', () => {
    const review: Review = {
      accepted: true,
      score: 9,
      review: 'The true line is specific, the lie is harmless, and the wish starts with I wish.',
      remark: 'Accepted. The week is filed.',
      nextAssignmentHint: '',
    };
    const weekly: WeeklyReview = {
      headline: 'A Week of Adequate Filing',
      summary: 'Five memos, one good week.',
      quote: 'It was the dial, not you',
      rating: 'Meets Expectations',
      promoted: false,
      closing: 'Report to Room 3B on Monday.',
    };
    let state = { ...createInitialState(), clockedIn: true };
    for (let i = 0; i < 5; i += 1) {
      const day = i === 4 ? review : { ...review, review: `Verdict ${i + 1}.`, nextAssignmentHint: 'More tomorrow.' };
      state = recordReview(state, day);
    }
    state = finishWeeklyReview(state, weekly);
    state = { ...state, entries: state.entries.map((entry, i) => (i === 4 ? { ...entry, deliverable: 'True.\nUntrue.\nI wish for tea.' } : entry)) };
    const next = startNewWeek(state);
    saveState(next);

    const loaded = loadState();
    expect(loaded).toEqual(next);
    expect(loaded.phase).toBe('desk');
    expect(loaded.entries.every((entry) => entry.review === null)).toBe(true);
    expect(loaded.history).toHaveLength(1);
    expect(loaded.history[0].weekNumber).toBe(14);
    expect(loaded.history[0].entries[4].review).toBe(review.review);
    expect(loaded.history[0].entries[4].deliverable).toBe('True.\nUntrue.\nI wish for tea.');
    expect(loaded.history[0].weekly?.headline).toBe(weekly.headline);
  });

  it('loads an old saved state without an archive as an empty archive', () => {
    const old: Record<string, unknown> = { ...createInitialState() };
    delete old.history;
    store.setItem('prompt_office_state_v1', JSON.stringify(old));
    const loaded = loadState();
    expect(loaded.history).toEqual([]);
    expect(loaded).toEqual(createInitialState());
  });

  it('drops invalid archived weeks and keeps valid ones', () => {
    const state = createInitialState();
    const closed = recordReview(state, {
      accepted: true,
      score: 8,
      review: 'Good work, clerk.',
      remark: 'FILED.',
      nextAssignmentHint: '',
    });
    store.setItem(
      'prompt_office_state_v1',
      JSON.stringify({
        ...state,
        history: [
          { weekNumber: 14, entries: closed.entries, weekly: { headline: 'x' } },
          { weekNumber: 'nope', entries: closed.entries, weekly: null },
          { weekNumber: 15, entries: [{ status: 'weird' }], weekly: null },
          null,
        ],
      }),
    );
    const loaded = loadState();
    expect(loaded.history).toHaveLength(1);
    expect(loaded.history[0].weekNumber).toBe(14);
    expect(loaded.history[0].weekly).toBeNull();
    expect(loaded.history[0].entries[0].review).toBe('Good work, clerk.');

    store.setItem('prompt_office_state_v1', JSON.stringify({ ...state, history: 'not-an-array' }));
    expect(loadState().history).toEqual([]);
  });

  it('keeps drafts per assignment and attempt', () => {
    expect(loadDraft('mon-toaster', 0)).toBe('');
    saveDraftFor('mon-toaster', 0, 'Dear Toaster,');
    saveDraftFor('mon-toaster', 1, 'Dear Toaster, revised');
    expect(loadDraft('mon-toaster', 0)).toBe('Dear Toaster,');
    expect(loadDraft('mon-toaster', 1)).toBe('Dear Toaster, revised');
    expect(draftKey('mon-toaster', 0)).not.toBe(draftKey('mon-toaster', 1));
    saveDraftFor('mon-toaster', 0, '');
    expect(loadDraft('mon-toaster', 0)).toBe('');
  });
});
