import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SessionTopicLeaderboard } from '~/api/gen';

import { Leaderboard } from './Leaderboard';

vi.mock('../api/hooks', () => ({
  useLeaderboard: vi.fn(() => ({ data: undefined, isFetching: false, error: null })),
  useLeaderboardPercentile: vi.fn(() => ({ data: undefined })),
}));

function renderLeaderboard(
  settings?: { mode: 'vanilla' | 'blind'; topic: SessionTopicLeaderboard },
  isBoardSelectionShown?: boolean,
  isPlacementShown?: boolean,
) {
  return render(
    <Leaderboard
      settings={settings}
      isBoardSelectionShown={isBoardSelectionShown}
      isPlacementShown={isPlacementShown}
      HeadingComponent="h2"
    />,
  );
}

describe('Leaderboard', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows mode, topic, and difficulty selects with difficulty defaulting to Hard', () => {
    renderLeaderboard();

    expect(screen.getByLabelText('Mode')).toBeInTheDocument();
    expect(screen.getByLabelText('Topic')).toBeInTheDocument();
    expect(screen.getByLabelText('Difficulty')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Hard')).toBeInTheDocument();
  });

  it('hides the mode and difficulty selects for the quotes topic', async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    await user.selectOptions(screen.getByLabelText('Topic'), 'indonesian-politician-quotes');

    expect(screen.queryByLabelText('Mode')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Difficulty')).not.toBeInTheDocument();
  });

  it('hides the mode and difficulty selects for the frozen legacy boards', async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    await user.selectOptions(screen.getByLabelText('Topic'), 'english-words-july-2026');

    expect(screen.queryByLabelText('Mode')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Difficulty')).not.toBeInTheDocument();
  });

  it('seeds the selects from settings but keeps them visible and editable', () => {
    renderLeaderboard({ mode: 'blind', topic: 'english-words-easy' });

    expect(screen.getByLabelText('Mode')).toHaveDisplayValue('Blind');
    expect(screen.getByLabelText('Topic')).toHaveDisplayValue('English Words');
    expect(screen.getByLabelText('Difficulty')).toHaveDisplayValue('Easy');
    expect(screen.getByLabelText('Topic')).toBeEnabled();
  });

  it('hides the board selects when isBoardSelectionShown is false but keeps the period group and queries from settings', async () => {
    const { useLeaderboard } = await import('../api/hooks');

    renderLeaderboard({ mode: 'blind', topic: 'english-words-easy' }, false);

    expect(screen.getByRole('radiogroup', { name: 'Leaderboard period' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Mode')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Topic')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Difficulty')).not.toBeInTheDocument();
    expect(useLeaderboard).toHaveBeenCalledWith({ mode: 'blind', topic: 'english-words-easy' }, 'alltime', undefined, undefined);
  });

  it.each([
    {
      description: 'hides the placement line and disables the percentile query by default',
      isPlacementShown: undefined,
      isEnabled: false,
      isPlacementTextShown: false,
    },
    {
      description: 'shows the placement line when isPlacementShown is true',
      isPlacementShown: true,
      isEnabled: true,
      isPlacementTextShown: true,
    },
  ])('$description', async ({ isPlacementShown, isEnabled, isPlacementTextShown }) => {
    const { useLeaderboardPercentile } = await import('../api/hooks');
    vi.mocked(useLeaderboardPercentile).mockReturnValueOnce({ data: { percentile: 75, rank: 3 } } as any);

    renderLeaderboard(undefined, undefined, isPlacementShown);

    const placementText = screen.queryByText(
      (_, element) => element?.tagName === 'P' && element?.textContent.includes('Your result was better than 75% of players!'),
    );

    if (isPlacementTextShown) {
      expect(placementText).toBeInTheDocument();
    } else {
      expect(placementText).not.toBeInTheDocument();
    }

    expect(useLeaderboardPercentile).toHaveBeenCalledWith(expect.any(Object), 'alltime', { enabled: isEnabled });
  });
});
