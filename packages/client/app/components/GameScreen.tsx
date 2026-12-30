import { nanoid } from 'nanoid';
import { Fragment, type ReactNode, useEffect, useRef, useState } from 'react';

import type { GameState } from '~/lib/game';
import { isSpeechSynthesisSupported } from '~/lib/speech';

import { Keyboard } from './Keyboard';
import { StatsBar } from './StatsBar';

const DEFAULT_LANG = 'en-US';
const TEMPLATE_PRONUNCIATION: Record<string, string> = {
  [DEFAULT_LANG]: 'dot dot dot',
  'id-ID': 'titik titik titik',
};

interface GameScreenProps extends GameState {
  scrambled: string;
  definition: string;
  token: string;
  onSubmit: (answer: string, token: string, { onSuccess, onError }: { onSuccess?: () => void; onError?: () => void }) => void;
}

export function GameScreen({
  scrambled,
  definition,
  score,
  totalAttempts,
  correctAttemptTimestamps,
  remainingSeconds,
  settings,
  token,
  lang,
  onSubmit,
}: GameScreenProps) {
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState<Array<{ id: string; isCorrect: boolean; classNames: [string, string, string] }>>([]);

  const answerRef = useRef(answer);
  const isAutoVoiceEnabled = settings.autoVoice && isSpeechSynthesisSupported();

  const showFeedback = (isCorrect: boolean) => {
    const id = nanoid();

    setFeedback((prev) => prev.concat({ id, isCorrect, classNames: getClassNames() }));
    setTimeout(() => setFeedback((prev) => prev.filter((item) => item.id !== id)), 1500);
  };

  const submitIfComplete = (nextAnswer: string, token: string, wordLen: number) => {
    if (nextAnswer.trim().length !== wordLen) return;

    onSubmit(nextAnswer, token, {
      onSuccess: () => showFeedback(true),
      onError: () => showFeedback(false),
    });
    answerRef.current = '';
    setAnswer('');
  };

  const handleLetterClick = (letter: string, token: string, wordLen: number) => {
    if (answerRef.current.length >= wordLen) return;

    const next = answerRef.current + letter;
    answerRef.current = next;
    setAnswer(next);
    submitIfComplete(next, token, wordLen);
  };

  const handleBackspace = () => {
    const next = answerRef.current.slice(0, -1);
    answerRef.current = next;
    setAnswer(next);
  };

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Backspace') return handleBackspace();

      const lowerCased = e.key.toLowerCase();
      if (/^[a-z]$/.test(lowerCased)) handleLetterClick(lowerCased, token, scrambled.length);
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.speechSynthesis?.cancel();
    };
    // handleLetterClick/handleBackspace read answerRef.current (always latest);
    // submitIfComplete closes over onSubmit/token from this render.
    // Re-bind only when onSubmit/token change (rare: phase change / new word).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onSubmit, token]);

  useEffect(() => {
    const speakTimeout = setTimeout(() => {
      if (isAutoVoiceEnabled) {
        speakLetters(scrambled, definition, lang);
      }
    }, 50);
    return () => clearTimeout(speakTimeout);
  }, [scrambled, definition, isAutoVoiceEnabled, lang]);

  const accuracy = totalAttempts > 0 ? ((score / totalAttempts) * 100).toFixed(1) : '0.0';
  const bestStreak = Math.max(...correctAttemptTimestamps.map((attempts) => attempts.length), 0);
  const definitionContent = renderDefinitionVisual(definition, scrambled.length);

  return (
    <div className="w-full h-full flex flex-col gap-4 justify-end items-center">
      <StatsBar
        stats={[
          {
            label: 'Timer',
            value: `${remainingSeconds}s`,
            valueClassName: remainingSeconds <= 5 ? 'text-red-500' : 'text-dark-text-primary',
          },
          { label: `${score}/${totalAttempts} correct`, value: `${accuracy}%` },
          { label: 'Best streak', value: bestStreak },
        ]}
      />

      <div className="h-[114px] w-full">
        <div
          className="h-full border border-dark-bg-tertiary p-4 rounded-lg text-center justify-center items-center flex text-sm italic text-dark-text-secondary w-full overflow-hidden"
          hidden={settings.mode === 'blind' || isAutoVoiceEnabled}
        >
          <div className="line-clamp-4">{definitionContent}</div>
        </div>
      </div>

      <div
        className="flex gap-2 justify-center w-full"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        aria-label={`Letters to unscramble: ${scrambled}`}
      >
        {isAutoVoiceEnabled ? (
          <div className="sr-only">
            {scrambled.split('').map((letter, i) => (
              <span key={i}>{letter}</span>
            ))}
          </div>
        ) : (
          Array.from({ length: scrambled.length }, (_, i) => (
            <div
              key={i}
              className="w-12 h-12 flex items-center justify-center bg-dark-interactive-primary text-white font-bold text-2xl rounded-lg shadow uppercase"
            >
              <div className="sr-only">{ordinalLabel(i)} char: </div>
              {scrambled[i]}
            </div>
          ))
        )}
      </div>

      <button
        type="button"
        onClick={() => speakLetters(scrambled, definition, lang)}
        className="bg-dark-interactive-primary text-white w-12 h-12 rounded-full text-2xl transition duration-200 hover:bg-dark-interactive-hover hover:scale-110 active:scale-95"
        aria-label="Speak letters"
      >
        🔊
      </button>

      <div className="flex gap-2 justify-center w-full" data-testid="answer-slots">
        {Array.from({ length: scrambled.length }, (_, i) => {
          if (i < answer.length) {
            return (
              <div
                key={i}
                className="w-12 h-12 flex items-center justify-center bg-dark-bg-tertiary border-2 border-dark-border-primary font-bold text-2xl rounded-lg text-dark-text-primary"
              >
                <div className="sr-only">{ordinalLabel(i)} char: </div>
                {answer[i].toUpperCase()}
              </div>
            );
          }
          return <div key={i} className="w-12 h-12 bg-dark-bg-accent border-2 border-dark-border-primary rounded-lg" />;
        })}
      </div>

      <Keyboard
        answer={answer}
        wordLength={scrambled.length}
        onBackspace={handleBackspace}
        onClick={(letter) => handleLetterClick(letter, token, scrambled.length)}
      />

      <div className="absolute inset-0 flex justify-center overflow-hidden pointer-events-none">
        {feedback.map(({ id, isCorrect, classNames }) => {
          const className = 'px-4 py-2 rounded-full bg-black text-white text-sm font-medium animate-float-up-fade';
          const rendered = isCorrect ? '🎉' : '❌';

          return (
            <Fragment key={id}>
              <div className={'absolute -translate-x-[min(10rem,calc(50vw_-_3rem))] ' + className + ` ${classNames[0]}`}>{rendered}</div>
              <div className={'absolute ' + className + ` ${classNames[1]}`}>{rendered}</div>
              <div className={'absolute translate-x-[min(10rem,calc(50vw_-_3rem))] ' + className + ` ${classNames[2]}`}>{rendered}</div>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

function makeUtterance(text: string, lang: string) {
  const utterance = new SpeechSynthesisUtterance(text);
  if (lang !== DEFAULT_LANG) utterance.lang = lang;
  utterance.volume = 0.75;
  return utterance;
}

function speakLetters(letters: string, definition: string, lang: string) {
  if (!isSpeechSynthesisSupported()) return;
  const { speechSynthesis } = window;
  speechSynthesis.cancel();

  if (definition) {
    const speechDefinition = definition.replace(/<template>(-<template>)?/g, TEMPLATE_PRONUNCIATION[lang] ?? '...');
    const definitionUtterance = makeUtterance(speechDefinition, lang);
    definitionUtterance.rate = 0.75;
    speechSynthesis.speak(definitionUtterance);
  }

  letters.split('').forEach((letter) => {
    speechSynthesis.speak(makeUtterance(letter, lang));
  });
}

function ordinalLabel(i: number): string {
  const labels = [
    'First',
    'Second',
    'Third',
    'Fourth',
    'Fifth',
    'Sixth',
    'Seventh',
    'Eighth',
    'Ninth',
    'Tenth',
    'Eleventh',
    'Twelfth',
    'Thirteenth',
    'Fourteenth',
    'Fifteenth',
    'Sixteenth',
    'Seventeenth',
    'Eighteenth',
    'Nineteenth',
    'Twentieth',
  ];
  return i < labels.length ? labels[i] : `${i + 1}th`;
}

function renderDefinitionVisual(definition: string, scrambledLength: number): ReactNode {
  const template = '<template>';
  if (!definition.includes(template)) return definition;

  const underscores = '_'.repeat(scrambledLength);
  return definition.replace(/<template>/g, underscores);
}

function getClassNames() {
  const translates = ['translate-y-10', 'translate-y-20', 'translate-y-30'];
  return Array.from({ length: 3 }, () => translates[Math.floor(Math.random() * translates.length)]) as [string, string, string];
}
