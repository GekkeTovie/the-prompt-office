import { describe, expect, it } from 'vitest';
import { ASSIGNMENTS } from '../data/assignments';
import {
  acceptedCount,
  averageScore,
  canAskForClarification,
  clockIn,
  createInitialState,
  currentWeekNumber,
  finishWeeklyReview,
  firstTryCount,
  MAX_HISTORY,
  markClarified,
  recordReview,
  stampFor,
  startNewWeek,
  totalPoints,
  weekClosed,
  type OfficeState,
} from './office';
import type { Review, WeeklyReview } from './review';

function review(overrides: Partial<Review> = {}): Review {
  return {
    accepted: true,
    score: 8,
    review: 'The toaster accepts. A tidy piece of filing.',
    remark: 'ACCEPTED. THE DIAL CONFESSES.',
    nextAssignmentHint: 'Tuesday brings paperclips.',
    ...overrides,
  };
}

const weekly: WeeklyReview = {
  headline: 'A Week of Adequate Filing',
  summary: 'Monday saw an apology to a toaster. Wednesday saw Brenda mastered. Friday saw a confession.',
  quote: 'It was the dial, not you',
  rating: 'Meets Expectations',
  promoted: false,
  closing: 'Report to Room 3B on Monday.',
};

/** Accept all five days in order. */
function playWeek(state: OfficeState, fridayReview = 'The toaster accepts. A tidy piece of filing.'): OfficeState {
  let next = state;
  for (let i = 0; i < ASSIGNMENTS.length; i += 1) {
    next = recordReview(
      next,
      review({
        score: 8 + (i % 2),
        review: i === 4 ? fridayReview : 'The toaster accepts. A tidy piece of filing.',
        nextAssignmentHint: i === 4 ? '' : 'More tomorrow.',
      }),
    );
  }
  return next;
}

describe('office state machine', () => {
  it('starts with five pending memos, clocked out', () => {
    const state = createInitialState();
    expect(state.entries).toHaveLength(5);
    expect(state.entries.every((entry) => entry.status === 'pending' && entry.revisions === 0 && entry.points === 0)).toBe(true);
    expect(state.currentIndex).toBe(0);
    expect(state.phase).toBe('desk');
    expect(state.clockedIn).toBe(false);
    expect(totalPoints(state)).toBe(0);
    expect(weekClosed(state)).toBe(false);
  });

  it('clocks in', () => {
    expect(clockIn(createInitialState()).clockedIn).toBe(true);
  });

  it('accepts a first submission: points with bonus, advances the day', () => {
    const state = recordReview(createInitialState(), review({ score: 8 }));
    expect(state.entries[0].status).toBe('accepted');
    expect(state.entries[0].revisions).toBe(1);
    expect(state.entries[0].score).toBe(8);
    expect(state.entries[0].points).toBe(85);
    expect(state.currentIndex).toBe(1);
    expect(state.phase).toBe('desk');
    expect(totalPoints(state)).toBe(85);
    expect(acceptedCount(state)).toBe(1);
    expect(firstTryCount(state)).toBe(1);
    expect(averageScore(state)).toBe(8);
  });

  it('rejects a first submission: one revision on the same memo, no points yet', () => {
    const state = recordReview(createInitialState(), review({ accepted: false, score: 4, remark: 'RETURNED. COUNT THE LINES.' }));
    expect(state.entries[0].status).toBe('revise');
    expect(state.entries[0].revisions).toBe(1);
    expect(state.entries[0].points).toBe(0);
    expect(state.currentIndex).toBe(0);
    expect(state.phase).toBe('desk');
    expect(totalPoints(state)).toBe(0);
  });

  it('accepts a revised submission: no first-time bonus, then advances', () => {
    let state = recordReview(createInitialState(), review({ accepted: false, score: 4 }));
    state = recordReview(state, review({ accepted: true, score: 9 }));
    expect(state.entries[0].status).toBe('accepted');
    expect(state.entries[0].revisions).toBe(2);
    expect(state.entries[0].points).toBe(90);
    expect(state.currentIndex).toBe(1);
    expect(firstTryCount(state)).toBe(0);
    expect(acceptedCount(state)).toBe(1);
  });

  it('rejects a second time: closed with half points, advances', () => {
    let state = recordReview(createInitialState(), review({ accepted: false, score: 5 }));
    state = recordReview(state, review({ accepted: false, score: 6, remark: 'RETURNED. FILED ANYWAY.' }));
    expect(state.entries[0].status).toBe('closed');
    expect(state.entries[0].revisions).toBe(2);
    expect(state.entries[0].points).toBe(30);
    expect(state.currentIndex).toBe(1);
    expect(acceptedCount(state)).toBe(0);
    expect(state.phase).toBe('desk');
  });

  it('ignores a review when no memo is open (week done)', () => {
    const done = playWeek(createInitialState());
    expect(done.phase).toBe('week-done');
    expect(recordReview(done, review())).toBe(done);
  });

  it('ignores a review for a closed or accepted entry', () => {
    const state = recordReview(createInitialState(), review());
    const again = recordReview({ ...state, currentIndex: 0 }, review());
    expect(again.currentIndex).toBe(0);
    expect(again.entries[0].score).toBe(8);
  });

  it('finishes a week after five accepted memos and opens the quarterly review', () => {
    const done = playWeek(createInitialState());
    expect(done.currentIndex).toBe(5);
    expect(done.phase).toBe('week-done');
    expect(weekClosed(done)).toBe(true);
    expect(acceptedCount(done)).toBe(5);
    expect(firstTryCount(done)).toBe(5);
    expect(totalPoints(done)).toBe(85 + 95 + 85 + 95 + 85);
    const finished = finishWeeklyReview(done, weekly);
    expect(finished.phase).toBe('review-done');
    expect(finished.weekly?.headline).toBe(weekly.headline);
  });

  it('ignores a weekly review before the week is done', () => {
    const state = createInitialState();
    expect(finishWeeklyReview(state, weekly)).toBe(state);
  });

  it('allows one clarification per open memo only', () => {
    const state = clockIn(createInitialState());
    expect(canAskForClarification(state, 'mon-toaster')).toBe(true);
    const asked = markClarified(state, 'mon-toaster');
    expect(canAskForClarification(asked, 'mon-toaster')).toBe(false);
    expect(markClarified(asked, 'mon-toaster')).toBe(asked);
    const accepted = recordReview(asked, review());
    expect(canAskForClarification(accepted, 'mon-toaster')).toBe(false);
    expect(canAskForClarification(accepted, 'tue-motto')).toBe(true);
  });

  it('maps entry states to rubber stamps', () => {
    const pending = createInitialState().entries[0];
    expect(stampFor(pending)).toEqual({ label: 'On the desk', tone: 'ink' });
    const revise = recordReview(createInitialState(), review({ accepted: false })).entries[0];
    expect(stampFor(revise)).toEqual({ label: 'Returned — revise', tone: 'orange' });
    let second = recordReview(createInitialState(), review({ accepted: false }));
    second = recordReview(second, review({ accepted: false }));
    expect(stampFor(second.entries[0])).toEqual({ label: 'Filed — returned', tone: 'red' });
    const accepted = recordReview(createInitialState(), review()).entries[0];
    expect(stampFor(accepted)).toEqual({ label: 'Filed — accepted', tone: 'green' });
  });

  it('treats a week of closed memos as finished too', () => {
    let state = createInitialState();
    for (let i = 0; i < 5; i += 1) {
      state = recordReview(state, review({ accepted: false, score: 4 }));
      state = recordReview(state, review({ accepted: false, score: 4 }));
    }
    expect(state.phase).toBe('week-done');
    expect(weekClosed(state)).toBe(true);
    expect(totalPoints(state)).toBe(5 * 20);
    expect(acceptedCount(state)).toBe(0);
  });

  it('starts a clean new week and archives the closed week with Friday feedback', () => {
    const fridayText = 'The true line is specific, the lie is harmless, and the wish starts with I wish.';
    let state = playWeek(createInitialState(), fridayText);
    state = { ...state, clarified: ['mon-toaster'] };
    state = finishWeeklyReview(state, weekly);
    const before = state;

    const next = startNewWeek(state);
    expect(next).not.toBe(state);
    expect(next.phase).toBe('desk');
    expect(next.currentIndex).toBe(0);
    expect(next.clockedIn).toBe(true);
    expect(next.weekly).toBeNull();
    expect(next.clarified).toEqual([]);
    expect(next.entries).toHaveLength(5);
    expect(
      next.entries.every(
        (entry) => entry.status === 'pending' && entry.review === null && entry.score === null && entry.points === 0 && entry.deliverable === '',
      ),
    ).toBe(true);
    expect(totalPoints(next)).toBe(0);
    expect(acceptedCount(next)).toBe(0);
    expect(weekClosed(next)).toBe(false);

    // The closed week stays on file, including Friday's detailed feedback and the quarterly review.
    expect(next.history).toHaveLength(1);
    expect(next.history[0].weekNumber).toBe(14);
    expect(next.history[0].entries).toHaveLength(5);
    expect(next.history[0].entries[4].status).toBe('accepted');
    expect(next.history[0].entries[4].score).toBe(8);
    expect(next.history[0].entries[4].review).toBe(fridayText);
    expect(next.history[0].entries[4].remark).toBe(review().remark);
    expect(next.history[0].weekly?.headline).toBe(weekly.headline);
    expect(next.history[0].entries[0]).not.toBe(state.entries[0]);

    // The previous state is untouched.
    expect(before.phase).toBe('review-done');
    expect(before.weekly?.headline).toBe(weekly.headline);
    expect(currentWeekNumber(state)).toBe(14);
    expect(currentWeekNumber(next)).toBe(15);
  });

  it('keeps Friday feedback when a new week starts without a quarterly review', () => {
    const fridayText = 'Friday verdict without a quarterly review.';
    const done = playWeek(createInitialState(), fridayText);
    expect(done.phase).toBe('week-done');
    const next = startNewWeek(done);
    expect(next.phase).toBe('desk');
    expect(next.weekly).toBeNull();
    expect(next.history).toHaveLength(1);
    expect(next.history[0].weekly).toBeNull();
    expect(next.history[0].entries[4].review).toBe(fridayText);
    expect(next.entries[4].review).toBeNull();
  });

  it('refuses to start a new week while the week is still open', () => {
    const fresh = createInitialState();
    expect(startNewWeek(fresh)).toBe(fresh);
    const monday = recordReview(fresh, review());
    expect(startNewWeek(monday)).toBe(monday);
  });

  it('archives consecutive weeks oldest first and numbers the new week up', () => {
    let state = finishWeeklyReview(playWeek(createInitialState(), 'Week 14 Friday.'), weekly);
    state = startNewWeek(state);
    expect(currentWeekNumber(state)).toBe(15);
    state = finishWeeklyReview(playWeek(state, 'Week 15 Friday.'), { ...weekly, headline: 'Another Adequate Week' });
    state = startNewWeek(state);
    expect(currentWeekNumber(state)).toBe(16);
    expect(state.history.map((week) => week.weekNumber)).toEqual([14, 15]);
    expect(state.history[0].entries[4].review).toBe('Week 14 Friday.');
    expect(state.history[1].entries[4].review).toBe('Week 15 Friday.');
    expect(state.history[1].weekly?.headline).toBe('Another Adequate Week');
    expect(state.entries.every((entry) => entry.review === null)).toBe(true);
  });

  it('caps the archive at the newest weeks', () => {
    let state: OfficeState = finishWeeklyReview(playWeek(createInitialState(), 'Friday 14.'), weekly);
    for (let i = 1; i < MAX_HISTORY + 2; i += 1) {
      state = finishWeeklyReview(playWeek(startNewWeek(state), `Friday ${14 + i}.`), weekly);
    }
    state = startNewWeek(state);
    expect(state.history).toHaveLength(MAX_HISTORY);
    expect(state.history[0].weekNumber).toBe(14 + 2);
    expect(state.history[state.history.length - 1].entries[4].review).toBe(`Friday ${14 + MAX_HISTORY + 1}.`);
  });
});
