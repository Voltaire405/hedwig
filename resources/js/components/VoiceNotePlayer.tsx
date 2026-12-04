import { useRef, useState } from 'react';

import { minutesAndSeconds } from '@/components/duration';
import { PauseIcon, PlayIcon } from '@/components/icons';

type Props = { src: string; durationMs: number; onError?: () => void };

// A position bar of its own, because Chrome records WebM without a duration and its native
// controls then can neither show the length nor move through it. The duration comes with the
// Nota de audio, so nothing needs loading before the user plays it.
export function VoiceNotePlayer({ src, durationMs, onError }: Props) {
    const audio = useRef<HTMLAudioElement>(null);
    const [playing, setPlaying] = useState(false);
    const [positionMs, setPositionMs] = useState(0);
    const shownMs = Math.min(positionMs, durationMs);

    const toggle = () => {
        if (!audio.current) {
            return;
        }
        if (audio.current.paused) {
            void audio.current.play();
        } else {
            audio.current.pause();
        }
    };

    return (
        <div className="flex w-full max-w-sm items-center gap-2 rounded-md border border-zinc-200 bg-white px-2 py-1">
            <audio
                ref={audio}
                src={src}
                preload="none"
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => setPlaying(false)}
                onTimeUpdate={(event) => setPositionMs(event.currentTarget.currentTime * 1000)}
                onError={onError}
            />
            <button
                type="button"
                onClick={toggle}
                aria-label={playing ? 'Pausar la nota de audio' : 'Reproducir la nota de audio'}
                className="rounded-md p-1.5 text-zinc-700 hover:bg-zinc-100"
            >
                {playing ? <PauseIcon /> : <PlayIcon />}
            </button>
            <input
                type="range"
                aria-label="Posición en la nota de audio"
                min={0}
                max={durationMs}
                step={100}
                value={shownMs}
                // Inside a form, Enter here would press its send button and send the Nota de audio unheard.
                onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
                onChange={(event) => {
                    const position = Number(event.currentTarget.value);
                    if (audio.current) {
                        audio.current.currentTime = position / 1000;
                    }
                    setPositionMs(position);
                }}
                className="min-w-0 flex-1 accent-brand-700"
            />
            <span className="text-xs whitespace-nowrap text-zinc-500 tabular-nums">
                {minutesAndSeconds(shownMs)} / {minutesAndSeconds(durationMs)}
            </span>
        </div>
    );
}
