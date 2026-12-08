import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setGameEndsAt } from '~/lib/game';
import { LATEST_STORAGE_KEY, type LatestSchema } from '~/lib/settings';

import { clientLoader } from './play';

describe('clientLoader — /play settings params', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(window.history, 'replaceState').mockImplementation(vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const existing: LatestSchema = { autoVoice: true, mode: 'vanilla', topic: 'indonesian-politician-quotes', difficulty: 'easy' };

  it('applies topic, difficulty, and mode params when no game is in progress and strips them from the URL', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const result = clientLoader({ request: new Request('http://localhost/play?topic=english-words&difficulty=medium&mode=blind') });

    const expected = { autoVoice: true, mode: 'blind', topic: 'english-words', difficulty: 'medium' };
    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(expected);
    expect(result).toEqual({ shouldFetch: false, settings: expected });

    expect(window.history.replaceState).toHaveBeenCalledWith(null, '', '/play');
  });

  it('falls back to defaults for omitted difficulty and mode params', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const result = clientLoader({ request: new Request('http://localhost/play?topic=english-words') });

    const expected = { autoVoice: true, mode: 'vanilla', topic: 'english-words', difficulty: 'hard' };
    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(expected);
    expect(result).toEqual({ shouldFetch: false, settings: expected });
  });

  it('applies the quotes topic with vanilla mode and keeps the stored difficulty', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const result = clientLoader({ request: new Request('http://localhost/play?topic=indonesian-politician-quotes&mode=blind') });

    const expected = { autoVoice: true, mode: 'vanilla', topic: 'indonesian-politician-quotes', difficulty: 'easy' };
    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(expected);
    expect(result).toEqual({ shouldFetch: false, settings: expected });
  });

  it('ignores a difficulty param alongside the quotes topic', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const result = clientLoader({ request: new Request('http://localhost/play?topic=indonesian-politician-quotes&difficulty=easy') });

    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(existing);
    expect(result).toEqual({ shouldFetch: false, settings: existing });

    expect(window.history.replaceState).toHaveBeenCalledWith(null, '', '/play');
  });

  it('ignores params when a game is in progress but still strips them from the URL', () => {
    setGameEndsAt(30);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const result = clientLoader({ request: new Request('http://localhost/play?topic=english-words&difficulty=easy') });

    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(existing);
    expect(result).toEqual({ shouldFetch: true, settings: existing });

    expect(window.history.replaceState).toHaveBeenCalledWith(null, '', '/play');
  });

  it('ignores invalid topic values', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const result = clientLoader({ request: new Request('http://localhost/play?topic=not-a-topic') });

    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(existing);
    expect(result).toEqual({ shouldFetch: false, settings: existing });

    expect(window.history.replaceState).toHaveBeenCalledWith(null, '', '/play');
  });

  it('does nothing when params are absent', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const result = clientLoader({ request: new Request('http://localhost/play') });

    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(existing);
    expect(result).toEqual({ shouldFetch: false, settings: existing });

    expect(window.history.replaceState).not.toHaveBeenCalled();
  });
});
