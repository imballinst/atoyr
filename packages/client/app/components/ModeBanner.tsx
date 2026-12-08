import type { LatestSchema } from '~/lib/settings';

interface ModeBannerProps {
  mode: LatestSchema['mode'];
  topic: LatestSchema['topic'];
  difficulty: LatestSchema['difficulty'];
}

const TOPIC_LABELS: Record<LatestSchema['topic'], string> = {
  'english-words': 'English Words',
  'indonesian-politician-quotes': 'Indonesian Politician Quotes',
};

export function topicLabel(topic: LatestSchema['topic'], difficulty: LatestSchema['difficulty']) {
  if (topic === 'indonesian-politician-quotes') return TOPIC_LABELS[topic];
  return `${TOPIC_LABELS[topic]} · ${difficulty[0].toUpperCase()}${difficulty.slice(1)}`;
}

export function ModeBanner({ mode, topic, difficulty }: ModeBannerProps) {
  const isBlind = mode === 'blind';
  const emoji = isBlind ? '🚫' : '🍦';
  const modeLabel = isBlind ? 'BLIND MODE' : 'Vanilla mode';
  const label = topicLabel(topic, difficulty);
  const modeLabelAndTopic = `${modeLabel} + ${label}`;

  return (
    <div
      className={`absolute top-0 w-full py-1 text-center font-bold ${
        isBlind ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'
      } ${modeLabelAndTopic.length > 40 ? 'text-xs' : 'text-sm'}`}
      role="status"
      aria-label={`${isBlind ? 'Blind' : 'Vanilla'} mode, ${label} topic`}
    >
      {emoji} {modeLabelAndTopic} {emoji}
    </div>
  );
}
