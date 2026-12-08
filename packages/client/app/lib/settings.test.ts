import { beforeEach, describe, expect, it } from 'vitest';

import {
  LATEST_STORAGE_KEY,
  readStoredSettings,
  resolveSessionTopic,
  settingsFromSessionTopic,
  type LatestSchema,
  type V1SettingsSchema,
} from './settings';

describe('settings', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('migrates v1 settings to v3 with topic: english-words and difficulty: hard', () => {
    localStorage.setItem('atoyr:settings:v1', JSON.stringify({ autoVoice: true, mode: 'blind' } satisfies V1SettingsSchema));

    const settings = readStoredSettings();

    expect(settings).toEqual({ autoVoice: true, mode: 'blind', topic: 'english-words', difficulty: 'hard' });
    expect(localStorage.getItem(LATEST_STORAGE_KEY)).toBe(JSON.stringify(settings));
  });

  it('migrates v2 settings to v3: quotes gets medium, english-words gets hard', () => {
    localStorage.setItem('atoyr:settings:v2', JSON.stringify({ autoVoice: false, mode: 'vanilla', topic: 'indonesian-politician-quotes' }));

    const settings = readStoredSettings();

    expect(settings).toEqual({ autoVoice: false, mode: 'vanilla', topic: 'indonesian-politician-quotes', difficulty: 'medium' });
    expect(localStorage.getItem(LATEST_STORAGE_KEY)).toBe(JSON.stringify(settings));
  });

  it('returns defaults when no stored settings exist', () => {
    const settings = readStoredSettings();

    expect(settings).toEqual({ autoVoice: false, mode: 'vanilla', topic: 'english-words', difficulty: 'hard' });
  });

  it('reads existing v3 settings directly', () => {
    localStorage.setItem(
      LATEST_STORAGE_KEY,
      JSON.stringify({ autoVoice: true, mode: 'blind', topic: 'indonesian-politician-quotes', difficulty: 'easy' }),
    );

    const settings = readStoredSettings();

    expect(settings).toEqual({ autoVoice: true, mode: 'blind', topic: 'indonesian-politician-quotes', difficulty: 'easy' });
  });
});

describe('resolveSessionTopic', () => {
  it.each([
    { difficulty: 'easy', expected: 'english-words-easy' },
    { difficulty: 'medium', expected: 'english-words-medium' },
  ] as const)('maps english-words + $difficulty to $expected', ({ difficulty, expected }) => {
    const settings: LatestSchema = { autoVoice: false, mode: 'vanilla', topic: 'english-words', difficulty };

    expect(resolveSessionTopic(settings)).toBe(expected);
  });

  it('keeps hard on the original english-words topic id', () => {
    const settings: LatestSchema = { autoVoice: false, mode: 'vanilla', topic: 'english-words', difficulty: 'hard' };

    expect(resolveSessionTopic(settings)).toBe('english-words');
  });

  it('keeps the quotes topic as-is', () => {
    const settings: LatestSchema = { autoVoice: false, mode: 'vanilla', topic: 'indonesian-politician-quotes', difficulty: 'easy' };

    expect(resolveSessionTopic(settings)).toBe('indonesian-politician-quotes');
  });
});

describe('settingsFromSessionTopic', () => {
  it.each([
    { topic: 'english-words-easy', difficulty: 'easy' },
    { topic: 'english-words-medium', difficulty: 'medium' },
    { topic: 'english-words', difficulty: 'hard' },
  ] as const)('maps $topic back to english-words + $difficulty', ({ topic, difficulty }) => {
    const base: LatestSchema = { autoVoice: false, mode: 'blind', topic: 'english-words', difficulty: 'hard' };

    expect(settingsFromSessionTopic(topic, base)).toEqual({ ...base, difficulty });
  });

  it('maps the quotes topic back as-is', () => {
    const base: LatestSchema = { autoVoice: false, mode: 'vanilla', topic: 'english-words', difficulty: 'hard' };

    expect(settingsFromSessionTopic('indonesian-politician-quotes', base)).toEqual({ ...base, topic: 'indonesian-politician-quotes' });
  });
});
