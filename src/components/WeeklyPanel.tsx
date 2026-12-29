import { ASSIGNMENTS } from '../data/assignments';
import type { AuthSession } from '../engine/oauth';
import { acceptedCount, currentWeekNumber, firstTryCount, totalPoints, type OfficeState } from '../engine/office';
import type { Notice } from '../engine/notice';
import { PunchRule, Stamp } from './Art';
import { VerdictCard } from './VerdictCard';

function Banner({ notice, showSignIn, onSignIn }: { notice: Notice; showSignIn: boolean; onSignIn: () => void }) {
  return (
    <div className={`notice notice--${notice.tone}`} role="status" aria-live="polite">
      <p>{notice.text}</p>
      {showSignIn && (
        <button type="button" className="btn btn--ink btn--sm" onClick={onSignIn}>
          Sign in with Pollinations
        </button>
      )}
    </div>
  );
}

function FridayVerdict({ state }: { state: OfficeState }) {
  const friday = ASSIGNMENTS[ASSIGNMENTS.length - 1];
  const entry = state.entries[state.entries.length - 1];
  if (!friday || !entry || !entry.review) return null;
  return (
    <section className="closed-week" aria-labelledby="friday-verdict-title">
      <p className="eyebrow">Friday&rsquo;s memo · on file</p>
      <h2 id="friday-verdict-title" className="closed-week__title">
        The last verdict of week {currentWeekNumber(state)}
      </h2>
      <VerdictCard task={friday} entry={entry} showTeaser={false} />
    </section>
  );
}

function StartNewWeekButton({ state, onStartNewWeek }: { state: OfficeState; onStartNewWeek: () => void }) {
  const week = currentWeekNumber(state);
  return (
    <div className="weekly__actions">
      <button type="button" className="btn btn--ink btn--big" onClick={onStartNewWeek}>
        Start a new week
      </button>
      <p className="weekly__fine">
        Week {week} goes into the archive with every verdict and feedback. Week {week + 1} starts clean on Monday with a
        fresh timesheet. Nothing is deleted.
      </p>
    </div>
  );
}

export function WeeklyPanel({
  state,
  busy,
  auth,
  onAskWeekly,
  onStartNewWeek,
  onSignIn,
  notice,
}: {
  state: OfficeState;
  busy: 'review' | 'weekly' | null;
  auth: AuthSession | null;
  onAskWeekly: () => void;
  onStartNewWeek: () => void;
  onSignIn: () => void;
  notice: Notice | null;
}) {
  const points = totalPoints(state);
  const accepted = acceptedCount(state);
  const firstTry = firstTryCount(state);
  const week = currentWeekNumber(state);

  if (state.phase === 'week-done' || !state.weekly) {
    return (
      <>
        <article className="weekly weekly--ask" aria-labelledby="weekly-title">
          <p className="eyebrow">End of week {week}</p>
          <h2 id="weekly-title" className="weekly__title">
            The week is filed.
          </h2>
          <PunchRule />
          <dl className="weekly__stats">
            <div>
              <dt>Memos handled</dt>
              <dd>5 of 5</dd>
            </div>
            <div>
              <dt>Accepted</dt>
              <dd>{accepted} of 5</dd>
            </div>
            <div>
              <dt>First-time passes</dt>
              <dd>{firstTry} of 5</dd>
            </div>
            <div>
              <dt>Brownie Points</dt>
              <dd>{points}</dd>
            </div>
          </dl>
          <p className="weekly__copy">
            Director ORACLE-9 is required by regulation to write you a quarterly performance review. It will look back at
            all five days, quote your own words, and decide whether you are promoted.
          </p>
          {notice && <Banner notice={notice} showSignIn={!auth && notice.tone === 'info'} onSignIn={onSignIn} />}
          <div className="weekly__actions">
            {auth ? (
              <button type="button" className="btn btn--primary btn--big" onClick={onAskWeekly} disabled={busy !== null}>
                {busy === 'weekly' ? 'Director ORACLE-9 is composing…' : 'Request your quarterly performance review'}
              </button>
            ) : (
              <button type="button" className="btn btn--primary btn--big" onClick={onSignIn}>
                Sign in to request your review
              </button>
            )}
            <p className="weekly__fine">
              One model call on Pollinations, billed to your own balance. Your timesheet is saved in this browser.
            </p>
          </div>
        </article>
        <FridayVerdict state={state} />
        <article className="weekly weekly--new">
          <p className="eyebrow">Ready for Monday?</p>
          <h2 className="weekly__title weekly__title--new">Put a fresh week on the desk</h2>
          <p className="weekly__copy">
            When you are ready for another five memos, start week {week + 1}. Week {week} stays on file below.
          </p>
          <StartNewWeekButton state={state} onStartNewWeek={onStartNewWeek} />
        </article>
      </>
    );
  }

  const review = state.weekly;
  return (
    <>
      <article className="weekly weekly--cert" aria-labelledby="weekly-done-title">
        <p className="eyebrow">Quarterly performance review · Week {week}</p>
        <h2 id="weekly-done-title" className="weekly__title weekly__title--headline">
          {review.headline}
        </h2>
        <PunchRule />
        <div className="weekly__stamps">
          <Stamp label={review.rating} tone={review.promoted ? 'green' : 'ink'} animated />
          <Stamp label={review.promoted ? 'Promoted' : 'Retained at current grade'} tone={review.promoted ? 'green' : 'orange'} animated />
        </div>
        <blockquote className="weekly__quote">
          <p>&ldquo;{review.quote}&rdquo;</p>
          <cite>From your own submissions, clerk</cite>
        </blockquote>
        <p className="weekly__summary">{review.summary}</p>
        <p className="weekly__closing">{review.closing}</p>
        <footer className="weekly__foot">
          <span>Week {week}: 5 memos</span>
          <span>{accepted} accepted</span>
          <span>{firstTry} first-time passes</span>
          <span>{points} Brownie Points</span>
        </footer>
        <p className="weekly__fine">That is the quarter. The Director will see you again on Monday.</p>
      </article>
      <FridayVerdict state={state} />
      <article className="weekly weekly--new">
        <p className="eyebrow">Ready for Monday?</p>
        <h2 className="weekly__title weekly__title--new">Put a fresh week on the desk</h2>
        <p className="weekly__copy">
          The quarterly review is on file. Start week {week + 1} for a fresh desk of five memos; week {week} stays in the
          archive below.
        </p>
        <StartNewWeekButton state={state} onStartNewWeek={onStartNewWeek} />
      </article>
    </>
  );
}
