import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ModeBanner, topicLabel } from './ModeBanner';

describe('ModeBanner', () => {
  afterEach(() => {
    cleanup();
  });

  it.each([
    {
      mode: 'vanilla' as const,
      topic: 'english-words' as const,
      difficulty: 'hard' as const,
      expected: '🍦 Vanilla mode + English Words · Hard 🍦',
    },
    {
      mode: 'blind' as const,
      topic: 'english-words' as const,
      difficulty: 'easy' as const,
      expected: '🚫 BLIND MODE + English Words · Easy 🚫',
    },
    {
      mode: 'vanilla' as const,
      topic: 'indonesian-politician-quotes' as const,
      difficulty: 'hard' as const,
      expected: '🍦 Vanilla mode + Indonesian Politician Quotes 🍦',
    },
    {
      mode: 'blind' as const,
      topic: 'indonesian-politician-quotes' as const,
      difficulty: 'medium' as const,
      expected: '🚫 BLIND MODE + Indonesian Politician Quotes 🚫',
    },
  ])('renders topic label: $topic with mode: $mode and difficulty: $difficulty', ({ mode, topic, difficulty, expected }) => {
    render(<ModeBanner mode={mode} topic={topic} difficulty={difficulty} />);

    const banner = screen.getByRole('status');
    expect(banner.textContent).toBe(expected);
  });

  it('renders with correct aria-label for each topic', () => {
    render(<ModeBanner mode="vanilla" topic="indonesian-politician-quotes" difficulty="hard" />);

    expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'Vanilla mode, Indonesian Politician Quotes topic');
  });
});

describe('topicLabel', () => {
  it.each([
    { topic: 'english-words' as const, difficulty: 'easy' as const, expected: 'English Words · Easy' },
    { topic: 'english-words' as const, difficulty: 'medium' as const, expected: 'English Words · Medium' },
    { topic: 'english-words' as const, difficulty: 'hard' as const, expected: 'English Words · Hard' },
  ])('appends the difficulty for $difficulty', ({ topic, difficulty, expected }) => {
    expect(topicLabel(topic, difficulty)).toBe(expected);
  });

  it('omits the difficulty for the quotes topic', () => {
    expect(topicLabel('indonesian-politician-quotes', 'easy')).toBe('Indonesian Politician Quotes');
  });
});
