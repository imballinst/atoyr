import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setGameEndsAt } from '~/lib/game';
import { LATEST_STORAGE_KEY, type LatestSchema } from '~/lib/settings';

import { clientLoader } from './play';

describe('clientLoader — /play settings params', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const existing: LatestSchema = { autoVoice: true, mode: 'vanilla', topic: 'indonesian-politician-quotes', difficulty: 'easy' };

  it('applies topic, difficulty, and mode params and redirects to /', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const response = clientLoader({ request: new Request('http://localhost/play?topic=english-words&difficulty=medium&mode=blind') });

    const expected = { autoVoice: true, mode: 'blind', topic: 'english-words', difficulty: 'medium' };
    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(expected);
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/');
  });

  it('falls back to defaults for omitted difficulty and mode params', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    clientLoader({ request: new Request('http://localhost/play?topic=english-words') });

    const expected = { autoVoice: true, mode: 'vanilla', topic: 'english-words', difficulty: 'hard' };
    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(expected);
  });

  it('applies the quotes topic with vanilla mode and keeps the stored difficulty', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    clientLoader({ request: new Request('http://localhost/play?topic=indonesian-politician-quotes&mode=blind') });

    const expected = { autoVoice: true, mode: 'vanilla', topic: 'indonesian-politician-quotes', difficulty: 'easy' };
    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(expected);
  });

  it('ignores a difficulty param alongside the quotes topic', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    clientLoader({ request: new Request('http://localhost/play?topic=indonesian-politician-quotes&difficulty=easy') });

    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(existing);
  });

  it('ignores params when a game is in progress but still redirects to /', () => {
    setGameEndsAt(30);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const response = clientLoader({ request: new Request('http://localhost/play?topic=english-words&difficulty=easy') });

    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(existing);
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/');
  });

  it('ignores invalid topic values', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    clientLoader({ request: new Request('http://localhost/play?topic=not-a-topic') });

    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(existing);
  });

  it('redirects to / even when params are absent', () => {
    setGameEndsAt(-10);
    localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(existing));

    const response = clientLoader({ request: new Request('http://localhost/play') });

    expect(JSON.parse(localStorage.getItem(LATEST_STORAGE_KEY)!)).toEqual(existing);
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/');
  });
});
