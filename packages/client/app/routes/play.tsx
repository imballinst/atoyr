import { z } from 'zod';

import { hasGameEnded } from '~/lib/game';
import { readStoredSettings, writeStoredSettings } from '~/lib/settings';

export { default, meta } from './home';

const PlayParamsSchema = z.discriminatedUnion('topic', [
  z.object({
    topic: z.literal('english-words'),
    difficulty: z.enum(['easy', 'medium', 'hard']).default('hard'),
    mode: z.enum(['vanilla', 'blind']).optional(),
  }),
  z.object({
    topic: z.literal('indonesian-politician-quotes'),
    mode: z.enum(['vanilla', 'blind']).optional(),
  }),
]);

export function clientLoader({ request }: { request: Request }) {
  const url = new URL(request.url);
  const hasParams = ['topic', 'difficulty', 'mode'].some((key) => url.searchParams.has(key));
  const params = PlayParamsSchema.safeParse(Object.fromEntries(url.searchParams));

  if (hasParams) {
    if (params.success && hasGameEnded()) {
      const current = readStoredSettings();
      if (params.data.topic === 'english-words') {
        writeStoredSettings({
          ...current,
          topic: 'english-words',
          difficulty: params.data.difficulty,
          mode: params.data.mode ?? 'vanilla',
        });
      } else {
        writeStoredSettings({ ...current, topic: 'indonesian-politician-quotes', mode: 'vanilla' });
      }
    }

    window.history.replaceState(null, '', url.pathname + url.hash);
  }

  return { shouldFetch: !hasGameEnded(), settings: readStoredSettings() };
}
