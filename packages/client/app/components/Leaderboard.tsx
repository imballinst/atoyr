import { formatDate } from 'date-fns';
import { Loader2Icon } from 'lucide-react';
import { useId, useState, type JSX } from 'react';

import type { LeaderboardPeriod, SessionMode, SessionTopicLeaderboard } from '~/api/gen';
import { getFinalScore } from '~/lib/game';
import { parseSessionTopic, type LatestSchema } from '~/lib/settings';

import { useLeaderboard, useLeaderboardPercentile, type LeaderboardSettings } from '../api/hooks';

interface PeriodButtonGroupProps {
  period: LeaderboardPeriod;
  onChange: (period: LeaderboardPeriod) => void;
}

interface LeaderboardOption {
  label: string;
  value: string;
  topic: SessionTopicLeaderboard;
  hasDifficulty: boolean;
}

const LEADERBOARD_OPTIONS: LeaderboardOption[] = [
  { label: 'English Words', value: 'english-words', topic: 'english-words', hasDifficulty: true },
  {
    label: 'Indonesian Politician Quotes',
    value: 'indonesian-politician-quotes',
    topic: 'indonesian-politician-quotes',
    hasDifficulty: false,
  },
  { label: 'English Words, July 2026', value: 'english-words-july-2026', topic: 'english-words-july-2026', hasDifficulty: false },
];

const DIFFICULTY_OPTIONS: { value: LatestSchema['difficulty']; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

const PERIOD_OPTIONS: { value: LeaderboardPeriod; label: string }[] = [
  { value: 'alltime', label: 'All-time' },
  { value: 'monthly', label: 'This month' },
];

function PeriodButtonGroup({ period, onChange }: PeriodButtonGroupProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Leaderboard period"
      className="inline-flex border border-dark-border-primary rounded overflow-hidden text-xs"
    >
      {PERIOD_OPTIONS.map((option) => {
        const isActive = period === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onChange(option.value)}
            className={
              'px-3 py-1 transition duration-200 ' +
              (isActive
                ? 'bg-dark-interactive-primary text-white'
                : 'bg-transparent text-dark-text-secondary hover:bg-dark-bg-tertiary hover:text-dark-text-primary')
            }
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Leaderboard({
  settings,
  limit,
  isBoardSelectionShown = true,
  isPlacementShown = false,
  HeadingComponent,
}: {
  settings?: LeaderboardSettings;
  limit?: number;
  isBoardSelectionShown?: boolean;
  isPlacementShown?: boolean;
  HeadingComponent: keyof JSX.IntrinsicElements;
}) {
  const [mode, setMode] = useState(settings?.mode);
  const modeId = useId();
  const [topicValue, setTopicValue] = useState(leaderboardSelection(settings?.topic).value);
  const topicId = useId();
  const [difficulty, setDifficulty] = useState<LatestSchema['difficulty']>(leaderboardSelection(settings?.topic).difficulty ?? 'hard');
  const difficultyId = useId();
  const [period, setPeriod] = useState<LeaderboardPeriod>('alltime');

  const selected = LEADERBOARD_OPTIONS.find((option) => option.value === topicValue) ?? LEADERBOARD_OPTIONS[0];
  const sessionTopic: SessionTopicLeaderboard =
    selected.hasDifficulty && difficulty !== 'hard' ? `english-words-${difficulty}` : selected.topic;
  const isEnglishWordsTopic = selected.hasDifficulty;
  const leaderboardQuery = useLeaderboard({ mode, topic: sessionTopic }, period, undefined, limit);
  const percentileQuery = useLeaderboardPercentile({ mode, topic: sessionTopic }, period, { enabled: isPlacementShown });
  const leaderboardEntries = leaderboardQuery.data?.entries;
  const percentile = percentileQuery.data?.percentile;
  const rank = percentileQuery.data?.rank;

  const pretext = isPlacementShown ? buildPretext({ percentile, rank }) : '';

  return (
    <div className="flex flex-col h-full w-full gap-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <HeadingComponent className="text-lg font-semibold text-dark-text-primary">Leaderboard</HeadingComponent>
        <PeriodButtonGroup period={period} onChange={setPeriod} />
      </div>

      <p className="text-xs text-dark-text-secondary text-left">
        {pretext} Order priority: more correct answers → more accuracy → earlier record time.
      </p>

      {isBoardSelectionShown && (
        <div className="flex gap-3 items-start flex-wrap">
          {isEnglishWordsTopic && (
            <div className="flex flex-col gap-1 text-dark-text-secondary">
              <label htmlFor={modeId} className="text-xs">
                Mode
              </label>

              <select
                id={modeId}
                className="text-xs border border-dark-border-primary rounded px-2 py-1 bg-transparent"
                onChange={(e) => {
                  setMode(e.target.value as SessionMode);
                }}
                value={mode}
              >
                <option value="vanilla">Vanilla</option>
                <option value="blind">Blind</option>
              </select>
            </div>
          )}

          <div className="flex flex-col gap-1 text-dark-text-secondary">
            <label htmlFor={topicId} className="text-xs">
              Topic
            </label>

            <select
              id={topicId}
              className="text-xs border border-dark-border-primary rounded px-2 py-1 bg-transparent"
              onChange={(e) => {
                setTopicValue(e.target.value);

                if (e.target.value === 'indonesian-politician-quotes') {
                  setMode('vanilla' as SessionMode);
                }
              }}
              value={topicValue}
            >
              {LEADERBOARD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {isEnglishWordsTopic && (
            <div className="flex flex-col gap-1 text-dark-text-secondary">
              <label htmlFor={difficultyId} className="text-xs">
                Difficulty
              </label>

              <select
                id={difficultyId}
                className="text-xs border border-dark-border-primary rounded px-2 py-1 bg-transparent"
                onChange={(e) => {
                  setDifficulty(e.target.value as LatestSchema['difficulty']);
                }}
                value={difficulty}
              >
                {DIFFICULTY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      <div className="text-dark-text-secondary text-sm">
        {leaderboardQuery.error ? (
          <div>Error loading leaderboard</div>
        ) : leaderboardQuery.isFetching ? (
          <Loader2Icon className="animate-spin text-dark-text-primary" />
        ) : leaderboardEntries ? (
          leaderboardEntries.length === 0 ? (
            <div>No leaderboard entries yet.</div>
          ) : (
            <div className="bg-dark-bg-tertiary rounded">
              {leaderboardEntries.map((result, i) => (
                <div key={result.id} className="flex gap-2 p-2 md:p-3 text-xs tabular-nums">
                  <div className="font-semibold text-dark-text-primary min-w-6">#{i + 1}</div>
                  <div className="font-semibold text-dark-text-primary font-mono flex gap-2 items-end">
                    {result.id}

                    <span className="text-[10px] text-gray-400">
                      {result.isSessionSameAsCurrentUser ? '(you, just now)' : formatDate(result.timestamp, 'yyyy/MM/dd HH:mm')}
                    </span>
                  </div>
                  <div className="flex flex-1 gap-x-3 font-mono">
                    <div className="flex-1 text-right font-semibold text-dark-text-primary">
                      {getFinalScore(result.score, result.totalAttempts)}
                    </div>
                    <div className="font-semibold text-dark-interactive-success text-right min-w-7">{Math.round(result.accuracy)}%</div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : null}
      </div>
    </div>
  );
}

function buildPretext({ percentile, rank }: { percentile?: number; rank?: number }) {
  if (percentile === undefined || rank === undefined) return '';

  return (
    <span>
      Your result was better than <Percentile value={percentile} />% of players!
    </span>
  );
}

function leaderboardSelection(topic?: SessionTopicLeaderboard): { value: string; difficulty?: LatestSchema['difficulty'] } {
  if (!topic) return { value: 'english-words', difficulty: 'hard' };
  if (topic === 'english-words-july-2026') return { value: topic };

  const { base, difficulty } = parseSessionTopic(topic);
  return { value: base, difficulty };
}

function Percentile({ value }: { value: number }) {
  const formatted = value === Math.trunc(value) ? value : value.toFixed(2);
  return <span className={`font-bold tabular-nums ${parseColor(value)}`}>{formatted}</span>;
}

function parseColor(percentile: number) {
  if (percentile >= 99) return 'text-amber-400';
  if (percentile >= 95) return 'text-fuchsia-400';
  if (percentile >= 75) return 'text-purple-400';
  if (percentile >= 50) return 'text-blue-400';
  if (percentile >= 25) return 'text-emerald-400';
  return 'text-slate-400';
}
