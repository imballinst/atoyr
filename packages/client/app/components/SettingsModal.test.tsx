import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useGame } from '~/api/hooks';
import { DEFAULT_LATEST_SCHEMA, type LatestSchema } from '~/lib/settings';

import { SettingsModal } from './SettingsModal';

function renderModal(initial?: Partial<LatestSchema>) {
  const client = new QueryClient();

  function Wrapper() {
    const { state, updateSettings } = useGame(false, { ...DEFAULT_LATEST_SCHEMA, ...initial });

    return <SettingsModal settings={state.settings} updateSettings={updateSettings} />;
  }

  return render(
    <QueryClientProvider client={client}>
      <Wrapper />
    </QueryClientProvider>,
  );
}

describe('SettingsModal — share settings', () => {
  let writeText: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('copies a share URL to the clipboard and shows Copied! feedback', async () => {
    renderModal({ mode: 'blind' });

    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Copy' }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${location.origin}/play?topic=english-words&difficulty=hard&mode=blind`));

    expect(screen.getByRole('button', { name: 'Copied!' })).toBeInTheDocument();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument(), { timeout: 2500 });
  });

  it('omits default difficulty and mode from the share URL', async () => {
    renderModal({ topic: 'indonesian-politician-quotes' });

    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await userEvent.click(screen.getByRole('button', { name: 'Copy' }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${location.origin}/play?topic=indonesian-politician-quotes`));
  });

  it('includes a non-default difficulty in the share URL', async () => {
    renderModal({ difficulty: 'easy' });

    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await userEvent.click(screen.getByRole('button', { name: 'Copy' }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${location.origin}/play?topic=english-words&difficulty=easy`));
  });
});

describe('SettingsModal — text-to-speech', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('shows the text-to-speech setting when speech synthesis is supported', async () => {
    vi.stubGlobal('speechSynthesis', {});
    vi.stubGlobal('SpeechSynthesisUtterance', class {});
    renderModal();

    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));

    expect(screen.getByText('Text-to-speech')).toBeInTheDocument();
  });

  it.each(['speechSynthesis', 'SpeechSynthesisUtterance'] as const)(
    'hides the text-to-speech setting when %s is unavailable',
    async (missingKey) => {
      vi.stubGlobal('speechSynthesis', {});
      vi.stubGlobal('SpeechSynthesisUtterance', class {});
      vi.stubGlobal(missingKey, undefined);
      renderModal();

      await userEvent.click(screen.getByRole('button', { name: 'Settings' }));

      expect(screen.queryByText('Text-to-speech')).not.toBeInTheDocument();
    },
  );
});

describe('SettingsModal — difficulty', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows the difficulty selector with copy for the english-words topic', async () => {
    renderModal({ difficulty: 'medium' });

    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));

    expect(screen.getByText('Difficulty')).toBeInTheDocument();
    expect(screen.getByText('Words you have probably seen before.')).toBeInTheDocument();
  });

  it('updates the difficulty copy when the selection changes', async () => {
    renderModal();

    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));

    await userEvent.selectOptions(screen.getByDisplayValue('Hard'), 'easy');

    expect(screen.getByText('Common English words with several meanings.')).toBeInTheDocument();
  });

  it('hides the difficulty selector for the quotes topic', async () => {
    renderModal({ topic: 'indonesian-politician-quotes' });

    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));

    expect(screen.queryByText('Difficulty')).not.toBeInTheDocument();
  });
});
