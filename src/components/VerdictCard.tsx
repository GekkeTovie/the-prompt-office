import type { Assignment } from '../data/assignments';
import { stampFor, type Entry } from '../engine/office';
import { Stamp } from './Art';

/** Director ORACLE-9's red-ruled verdict on one memo. */
export function VerdictCard({ task, entry, showTeaser = true }: { task: Assignment; entry: Entry; showTeaser?: boolean }) {
  if (!entry.review || entry.score === null) return null;
  const stamp = stampFor(entry);
  return (
    <article className={`verdict verdict--${entry.status}`} aria-label={`Director ORACLE-9's review of ${task.day}`}>
      <header className="verdict__head">
        <div>
          <p className="verdict__kicker">From the desk of Director ORACLE-9</p>
          <h3 className="verdict__title">
            {task.day}&rsquo;s memo · {task.title}
          </h3>
        </div>
        <span className="verdict__score" aria-label={`Score ${entry.score} out of 10`}>
          <strong>{entry.score}</strong>
          <span>/10</span>
        </span>
      </header>
      <div className="verdict__stamps">
        <Stamp label={stamp.label} tone={stamp.tone} animated />
        {entry.remark && <span className="verdict__remark">&ldquo;{entry.remark}&rdquo;</span>}
      </div>
      <p className="verdict__review">{entry.review}</p>
      {showTeaser && entry.status === 'accepted' && entry.hint && <p className="verdict__hint">Tomorrow&rsquo;s teaser: {entry.hint}</p>}
      {entry.status === 'revise' && (
        <p className="verdict__next">
          One revision left on this memo. Fix what the Director marked, then resubmit today. If it is returned again,
          it is filed as returned for half points.
        </p>
      )}
      {entry.status === 'closed' && (
        <p className="verdict__next">
          Returned a second time and filed as returned for half points. The Director has moved on to the next day.
        </p>
      )}
    </article>
  );
}
