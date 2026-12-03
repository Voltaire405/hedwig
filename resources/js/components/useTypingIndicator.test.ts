import { act, renderHook } from '@testing-library/react';
import { useCallback, useEffect, useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useTypingIndicator } from './useTypingIndicator';

const whispered = vi.hoisted(() => [] as unknown[]);
const listeners = vi.hoisted(() => new Map<string, Set<(signal: unknown) => void>>());

// Like the real one: `channel` is stable across renders, and it leaves the channel in an effect cleanup, and whispering afterwards throws.
vi.mock('@laravel/echo-react', () => ({
    useEcho: () => {
        const joined = useRef(false);
        useEffect(() => {
            joined.current = true;
            return () => {
                joined.current = false;
            };
        }, []);
        const subscription = useRef({
            listenForWhisper: (event: string, listener: (signal: unknown) => void) => {
                listeners.set(event, (listeners.get(event) ?? new Set()).add(listener));
            },
            stopListeningForWhisper: (event: string, listener: (signal: unknown) => void) => {
                listeners.get(event)?.delete(listener);
            },
            whisper: (_event: string, signal: unknown) => {
                if (!joined.current) {
                    throw new TypeError('whisper on a channel already left');
                }
                whispered.push(signal);
            },
        });

        const channel = useCallback(() => subscription.current, []);

        return { channel };
    },
}));

afterEach(() => {
    whispered.length = 0;
    listeners.clear();
    vi.useRealTimers();
});

const hear = (signal: { recording: boolean; user_id: number; thread: number | null }) =>
    act(() => listeners.get('recording')?.forEach((listener) => listener(signal)));

describe('useTypingIndicator', () => {
    it('HU-03 (2): leaving mid-sentence takes the indicator down without breaking the page', () => {
        const { result, unmount } = renderHook(() => useTypingIndicator({ conversationId: 7, me: 1, other: 2 }));
        act(() => result.current.onDraftChange('Hola'));

        expect(() => unmount()).not.toThrow();

        expect(whispered.at(-1)).toEqual({ typing: false, user_id: 1, thread: null });
    });

    it('HU-03 (6): shows that the other participant is recording until they stop or cancel', () => {
        const { result } = renderHook(() => useTypingIndicator({ conversationId: 7, me: 1, other: 2 }));

        hear({ recording: true, user_id: 2, thread: null });
        expect(result.current.otherIsRecording).toBe(true);

        hear({ recording: false, user_id: 2, thread: null });
        expect(result.current.otherIsRecording).toBe(false);
    });

    it('HU-03 (6): tells the other participant when this one starts and stops recording', () => {
        const { result } = renderHook(() => useTypingIndicator({ conversationId: 7, me: 1, other: 2 }));

        act(() => result.current.onRecordingChange(true));
        expect(whispered.at(-1)).toEqual({ recording: true, user_id: 1, thread: null });

        act(() => result.current.onRecordingChange(false));
        expect(whispered.at(-1)).toEqual({ recording: false, user_id: 1, thread: null });
    });

    it('HU-03 (6): a recording in the Conversación is not shown in the Hilo, nor the other way round', () => {
        const inHilo = renderHook(() => useTypingIndicator({ conversationId: 7, me: 1, other: 2, threadId: 30 }));
        const inConversation = renderHook(() => useTypingIndicator({ conversationId: 7, me: 1, other: 2 }));

        hear({ recording: true, user_id: 2, thread: null });
        expect(inHilo.result.current.otherIsRecording).toBe(false);
        expect(inConversation.result.current.otherIsRecording).toBe(true);

        hear({ recording: true, user_id: 2, thread: 30 });
        expect(inHilo.result.current.otherIsRecording).toBe(true);
    });

    it('HU-03 (6): a recording announced from a Hilo carries that Hilo', () => {
        const { result } = renderHook(() => useTypingIndicator({ conversationId: 7, me: 1, other: 2, threadId: 30 }));

        act(() => result.current.onRecordingChange(true));

        expect(whispered.at(-1)).toEqual({ recording: true, user_id: 1, thread: 30 });
    });

    it('HU-03 (4): the Usuario recording on their own other tab, or talking to themself, shows and sends nothing', () => {
        const { result } = renderHook(() => useTypingIndicator({ conversationId: 7, me: 1, other: 1 }));

        act(() => result.current.onRecordingChange(true));
        hear({ recording: true, user_id: 1, thread: null });

        expect(whispered).toEqual([]);
        expect(result.current.otherIsRecording).toBe(false);
    });

    it('HU-03 (6): keeps announcing while recording, so a Hilo opened midway still shows it', () => {
        vi.useFakeTimers();
        const { result } = renderHook(() => useTypingIndicator({ conversationId: 7, me: 1, other: 2 }));

        act(() => result.current.onRecordingChange(true));
        act(() => {
            vi.advanceTimersByTime(6000);
        });

        expect(whispered.length).toBeGreaterThan(2);
        expect(whispered.every((signal) => (signal as { recording: boolean }).recording)).toBe(true);

        act(() => result.current.onRecordingChange(false));
        const announced = whispered.length;
        act(() => {
            vi.advanceTimersByTime(6000);
        });
        expect(whispered.length).toBe(announced);
    });

    it('HU-03 (6): drops the indicator if the announcements stop, such as when the other tab closes', () => {
        vi.useFakeTimers();
        const { result } = renderHook(() => useTypingIndicator({ conversationId: 7, me: 1, other: 2 }));

        hear({ recording: true, user_id: 2, thread: null });
        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(result.current.otherIsRecording).toBe(true);

        act(() => {
            vi.advanceTimersByTime(8000);
        });
        expect(result.current.otherIsRecording).toBe(false);
    });

    it('HU-03 (6): leaving while recording takes the indicator down without breaking the page', () => {
        const { result, unmount } = renderHook(() => useTypingIndicator({ conversationId: 7, me: 1, other: 2 }));
        act(() => result.current.onRecordingChange(true));

        expect(() => unmount()).not.toThrow();

        expect(whispered.at(-1)).toEqual({ recording: false, user_id: 1, thread: null });
    });

    it('HU-03 (6): stopping a recording that was never announced sends nothing', () => {
        const { result } = renderHook(() => useTypingIndicator({ conversationId: 7, me: 1, other: 2 }));

        act(() => result.current.onRecordingChange(false));

        expect(whispered).toEqual([]);
    });
});
