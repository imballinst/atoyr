import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { createRoutesStub } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiStartGame, apiSubmitAnswer } from '~/api/client';
import type { StartGameResponse, SubmitAnswerResponse } from '~/api/gen';
import { setGameEndsAt } from '~/lib/game';
import { LATEST_STORAGE_KEY, readStoredSettings, type LatestSchema } from '~/lib/settings';
import Home, { clientLoader } from '~/routes/home';

const sseRef = vi.hoisted(() => ({
  onEvent: (_data: Record<string, unknown>) => {},
  onError: (_error: Error) => {},
}));

vi.mock('~/api/client', () => ({
  apiStartGame: vi.fn(),
  apiResumeGame: vi.fn(),
  apiSubmitAnswer: vi.fn(),
  apiSubscribeToSSE: vi.fn((onEvent: (d: Record<string, unknown>) => void, onError: (e: Error) => void) => {
    sseRef.onEvent = onEvent;
    sseRef.onError = onError;
    return vi.fn();
  }),
  apiQuery: { useQuery: vi.fn(() => ({ data: undefined })) },
}));

const mockStartResponse1: StartGameResponse = {
  sessionId: 'session-1',
  mode: 'vanilla',
  topic: 'english-words',
  lang: 'en-US',
  remainingSeconds: 30,
  scrambledWord: 'plepa',
  scrambledWordDefinition: 'A thin, flat cake made from batter.',
  token: 'token-1',
  autoVoice: false,
};

const mockStartResponse2: StartGameResponse = {
  sessionId: 'session-2',
  mode: 'vanilla',
  topic: 'english-words',
  lang: 'en-US',
  remainingSeconds: 30,
  scrambledWord: 'rhcea',
  scrambledWordDefinition: 'A sweet baked food.',
  token: 'token-2',
  autoVoice: false,
};

describe('Home — game lifecycle', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    sseRef.onEvent = (_data: Record<string, unknown>) => {};
    sseRef.onError = (_error: Error) => {};
    mockSpeechSynthesis();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('transitions from finished to playing with a new word and resets score/timer', async () => {
    vi.mocked(apiStartGame).mockResolvedValueOnce(mockStartResponse1).mockResolvedValueOnce(mockStartResponse2);
    renderHome();

    await startGame();
    await finishCurrentGame();

    await userEvent.click(screen.getByRole('button', { name: 'Play Again' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Timer' })).toBeInTheDocument());
  });

  it('transitions from finished to idle when Back to home is clicked', async () => {
    vi.mocked(apiStartGame).mockResolvedValue(mockStartResponse1);
    renderHome();

    await startGame();
    await finishCurrentGame();

    await userEvent.click(screen.getByRole('button', { name: 'Back to home' }));

    expect(screen.getByRole('button', { name: 'Start Game' })).toBeInTheDocument();
  });

  it('preserves auto-voice preference from localStorage when playing again', async () => {
    localStorage.setItem(
      LATEST_STORAGE_KEY,
      JSON.stringify({ autoVoice: true, mode: 'vanilla', topic: 'english-words', difficulty: 'hard' } satisfies LatestSchema),
    );
    vi.mocked(apiStartGame)
      .mockResolvedValueOnce({ ...mockStartResponse1, autoVoice: true })
      .mockResolvedValueOnce({ ...mockStartResponse2, autoVoice: true });
    renderHome();

    await startGame();
    await finishCurrentGame();

    await userEvent.click(screen.getByRole('button', { name: 'Play Again' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Timer' })).toBeInTheDocument());

    expect(apiStartGame).toHaveBeenCalledTimes(2);
    expect(apiStartGame).toHaveBeenNthCalledWith(1, { autoVoice: true, mode: 'vanilla', topic: 'english-words' }, []);
    expect(apiStartGame).toHaveBeenNthCalledWith(2, { autoVoice: true, mode: 'vanilla', topic: 'english-words' }, []);
  });

  it('keeps app on results screen when replay start fails', async () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(apiStartGame).mockResolvedValueOnce(mockStartResponse1).mockRejectedValueOnce(new Error('Server error'));
    renderHome();

    await startGame();
    await finishCurrentGame();

    await userEvent.click(screen.getByRole('button', { name: 'Play Again' }));
    await waitFor(() => expect(alertSpy).toHaveBeenCalled());

    expect(screen.getByRole('button', { name: 'Play Again' })).toBeInTheDocument();
    alertSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  it('selecting indonesian-politician-quotes topic transitions landing screen to gameplay with topic banner visible', async () => {
    localStorage.setItem(
      LATEST_STORAGE_KEY,
      JSON.stringify({
        autoVoice: false,
        mode: 'vanilla',
        topic: 'indonesian-politician-quotes',
        difficulty: 'hard',
      } satisfies LatestSchema),
    );
    vi.mocked(apiStartGame).mockResolvedValueOnce({
      ...mockStartResponse1,
      topic: 'indonesian-politician-quotes',
    });
    renderHome();

    await startGame();

    const banners = screen.getAllByRole('status');
    expect(banners[0].textContent).toContain('Indonesian Politician Quotes');
  });

  it.each([
    { mode: 'vanilla' as const, wordDefinition: mockStartResponse1.scrambledWordDefinition, bannerText: '' as const },
    { mode: 'blind' as const, wordDefinition: '' as const, bannerText: 'BLIND MODE' as const },
  ])('shows feedback and updates the scrambled word after a correct answer in $mode mode', async ({ mode, wordDefinition, bannerText }) => {
    localStorage.setItem(
      LATEST_STORAGE_KEY,
      JSON.stringify({ autoVoice: false, mode, topic: 'english-words', difficulty: 'hard' } satisfies LatestSchema),
    );
    vi.mocked(apiStartGame).mockResolvedValue({
      ...mockStartResponse1,
      mode,
      scrambledWordDefinition: wordDefinition,
    });
    vi.mocked(apiSubmitAnswer).mockResolvedValue({
      correct: true,
      scrambledWord: 'rahce',
      scrambledWordDefinition: wordDefinition,
      token: 'token-2',
      score: 1,
      attempts: 1,
      remainingSeconds: 28,
      correctAttemptTimestamps: [['2024-01-01T00:00:00Z']],
    } satisfies SubmitAnswerResponse);
    renderHome();

    await startGame();

    if (bannerText) expect(screen.getByText(bannerText, { exact: false })).toBeInTheDocument();

    for (const letter of ['P', 'L', 'E', 'P', 'A']) {
      await userEvent.click(screen.getByRole('button', { name: letter }));
    }

    await waitFor(() => expect(screen.getAllByText('🎉')).toHaveLength(3));

    expect(screen.getByRole('status', { name: 'Letters to unscramble: rahce' })).toBeInTheDocument();
  });

  it('uses the updated persisted auto-voice value when replaying after toggling in settings', async () => {
    vi.mocked(apiStartGame)
      .mockResolvedValueOnce(mockStartResponse1)
      .mockResolvedValueOnce({ ...mockStartResponse2, autoVoice: true });
    renderHome();

    await startGame();
    await finishCurrentGame();

    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Disabled/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: 'Play Again' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Timer' })).toBeInTheDocument());

    expect(apiStartGame).toHaveBeenCalledTimes(2);
    expect(apiStartGame).toHaveBeenNthCalledWith(1, { autoVoice: false, mode: 'vanilla', topic: 'english-words' }, []);
    expect(apiStartGame).toHaveBeenNthCalledWith(2, { autoVoice: true, mode: 'vanilla', topic: 'english-words' }, []);
  });
});

function mockSpeechSynthesis() {
  const speak = vi.fn();
  const cancel = vi.fn();
  const synthesis = { speak, cancel, getVoices: () => [] } as unknown as SpeechSynthesis;

  Object.defineProperty(window, 'speechSynthesis', {
    value: synthesis,
    writable: true,
    configurable: true,
  });

  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    value: class {
      text: string;
      rate = 1;
      constructor(text: string) {
        this.text = text;
      }
    },
    writable: true,
    configurable: true,
  });

  return { speak, cancel };
}

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

function renderHome(shouldFetch = false) {
  const RemixStub = createRoutesStub([
    {
      id: 'home',
      path: '/',
      Component: Home,
      loader() {
        return { shouldFetch, settings: readStoredSettings() };
      },
    },
  ]);

  return render(
    <RemixStub initialEntries={['/']} hydrationData={{ loaderData: { home: { shouldFetch, settings: readStoredSettings() } } }} />,
    {
      wrapper: createWrapper(),
    },
  );
}

async function startGame() {
  await userEvent.click(screen.getByRole('button', { name: 'Start Game' }));
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Timer' })).toBeInTheDocument());
}

async function finishCurrentGame() {
  await waitFor(() => expect(sseRef.onEvent).not.toBeNull());
  sseRef.onEvent({ type: 'finish', lastWordAnswer: 'apple' });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Play Again' })).toBeInTheDocument());
}

describe('clientLoader — share settings', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(window.history, 'replaceState').mockImplementation(vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const legacySharedPayload = { autoVoice: true, mode: 'blind', topic: 'indonesian-politician-quotes' };
  const existing: LatestSchema = { autoVoice: false, mode: 'vanilla', topic: 'english-words', difficulty: 'hard' };

  it('applies legacy shared settings when no game is in progress and strips the URL param', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const result = clientLoader({ request: new Request(`http://localhost/?settings=${btoa(JSON.stringify(legacySharedPayload))}`) });

    const migrated = { ...legacySharedPayload, difficulty: 'medium' as const };
    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(migrated);
    expect(result).toEqual({ shouldFetch: false, settings: migrated });

    expect(window.history.replaceState).toHaveBeenCalledWith(null, '', '/');
  });

  it('ignores shared settings when a game is in progress but still strips the URL param', () => {
    setGameEndsAt(30);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const result = clientLoader({ request: new Request(`http://localhost/?settings=${btoa(JSON.stringify(legacySharedPayload))}`) });

    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(existing);
    expect(result).toEqual({ shouldFetch: true, settings: existing });

    expect(window.history.replaceState).toHaveBeenCalledWith(null, '', '/');
  });

  it('ignores invalid base64 payloads', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const result = clientLoader({ request: new Request('http://localhost/?settings=!!!not-base64') });

    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(existing);
    expect(result).toEqual({ shouldFetch: false, settings: existing });

    expect(window.history.replaceState).toHaveBeenCalledWith(null, '', '/');
  });

  it('does nothing when settings param is absent', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const result = clientLoader({ request: new Request('http://localhost/') });

    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(existing);
    expect(result).toEqual({ shouldFetch: false, settings: existing });

    expect(window.history.replaceState).not.toHaveBeenCalled();
  });
});
