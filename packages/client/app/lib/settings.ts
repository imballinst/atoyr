import z from 'zod';

export const LATEST_STORAGE_KEY = 'atoyr:settings:v3';

const V1Schema = z.boolean();
const V1SettingsSchema = z.object({
  autoVoice: z.boolean(),
  mode: z.enum(['vanilla', 'blind']),
});
export type V1SettingsSchema = z.infer<typeof V1SettingsSchema>;
const V2SettingsSchema = z.object({
  autoVoice: z.boolean(),
  mode: z.enum(['vanilla', 'blind']),
  topic: z.enum(['english-words', 'indonesian-politician-quotes']),
});
type V2SettingsSchema = z.infer<typeof V2SettingsSchema>;

const V3SettingsSchema = z.object({
  autoVoice: z.boolean(),
  mode: z.enum(['vanilla', 'blind']),
  topic: z.enum(['english-words', 'indonesian-politician-quotes']),
  difficulty: z.enum(['easy', 'medium', 'hard']),
});
export type V3SettingsSchema = z.infer<typeof V3SettingsSchema>;

export type LatestSchema = V3SettingsSchema;

export const DEFAULT_LATEST_SCHEMA: V3SettingsSchema = {
  autoVoice: false,
  mode: 'vanilla',
  topic: 'english-words',
  difficulty: 'hard',
};

const MIGRATIONS = {
  atoyr_auto_voice: {
    schema: z.boolean(),
    up: (cur: boolean) => cur satisfies z.infer<typeof V1Schema>,
  },
  'atoyr_auto_voice:v1': {
    schema: z.boolean(),
    up: (cur: boolean) => ({ autoVoice: cur, mode: 'vanilla' }) satisfies V1SettingsSchema,
  },
  'atoyr:settings:v1': {
    schema: V1SettingsSchema,
    up: (cur: V1SettingsSchema) => ({ ...cur, topic: 'english-words' }) satisfies V2SettingsSchema,
  },
  'atoyr:settings:v2': {
    schema: V2SettingsSchema,
    up: (cur: V2SettingsSchema) => ({ ...cur, difficulty: defaultDifficulty(cur.topic) }) satisfies V3SettingsSchema,
  },
};

function defaultDifficulty(topic: V2SettingsSchema['topic']): LatestSchema['difficulty'] {
  return topic === 'indonesian-politician-quotes' ? 'medium' : 'hard';
}

function parseSettings(value: string | null): V3SettingsSchema {
  if (value === null) return DEFAULT_LATEST_SCHEMA;

  try {
    const parsed = JSON.parse(value);
    return V3SettingsSchema.parse(parsed);
  } catch {
    return DEFAULT_LATEST_SCHEMA;
  }
}

export function readStoredSettings(): z.infer<typeof V3SettingsSchema> {
  try {
    const latestStored = localStorage.getItem(LATEST_STORAGE_KEY);
    if (latestStored !== null) {
      return parseSettings(latestStored);
    }

    const entries = Object.entries(MIGRATIONS);
    const finalMigratedData = entries.reduce((migrated, [curKey, curValue]) => {
      if (migrated !== null) return curValue.up(migrated);

      const stored = localStorage.getItem(curKey);
      if (stored === null) return null;

      const parsed = curValue.schema.safeParse(JSON.parse(stored));
      if (parsed.success) return (curValue.up as any)(parsed.data);

      return null;
    }, null as any);

    if (finalMigratedData === null) return DEFAULT_LATEST_SCHEMA;

    writeStoredSettings(finalMigratedData);
    return finalMigratedData;
  } catch (err) {
    console.error(err);

    return DEFAULT_LATEST_SCHEMA;
  } finally {
    for (const key in MIGRATIONS) {
      if (key !== LATEST_STORAGE_KEY) localStorage.removeItem(key);
    }
  }
}

export function writeStoredSettings(value: LatestSchema): void {
  localStorage.setItem(LATEST_STORAGE_KEY, JSON.stringify(value));
}

export function decodeSettings(payload: string): LatestSchema | null {
  try {
    const parsed = V3SettingsSchema.partial().parse(JSON.parse(atob(payload)));
    return { ...DEFAULT_LATEST_SCHEMA, difficulty: defaultDifficulty(parsed.topic ?? 'english-words'), ...parsed };
  } catch {
    return null;
  }
}

export function resolveSessionTopic(settings: LatestSchema): SessionTopicId {
  if (settings.topic === 'indonesian-politician-quotes') return settings.topic;
  if (settings.difficulty === 'hard') return 'english-words';
  return `english-words-${settings.difficulty}`;
}

export type SessionTopicId = LatestSchema['topic'] | 'english-words-easy' | 'english-words-medium';

export function parseSessionTopic(topic: SessionTopicId): { base: LatestSchema['topic']; difficulty?: LatestSchema['difficulty'] } {
  if (topic.startsWith('english-words-')) {
    const difficulty = topic.replace('english-words-', '');
    if (['easy', 'medium', 'hard'].includes(difficulty)) {
      return { base: 'english-words', difficulty: difficulty as LatestSchema['difficulty'] };
    }
  }

  return { base: topic as LatestSchema['topic'], difficulty: topic === 'english-words' ? 'hard' : undefined };
}

export function settingsFromSessionTopic(topic: SessionTopicId, base: LatestSchema): LatestSchema {
  const { base: baseTopic, difficulty } = parseSessionTopic(topic);
  if (baseTopic === 'indonesian-politician-quotes') return { ...base, topic: baseTopic };
  return { ...base, topic: 'english-words', difficulty: difficulty ?? 'hard' };
}
