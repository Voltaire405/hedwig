import { act, renderHook } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useTypingIndicator } from './useTypingIndicator';

const whispered = vi.hoisted(() => [] as unknown[]);

// Like the real one: it leaves the channel in an effect cleanup, and whispering afterwards throws.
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
            listenForWhisper: () => {},
            stopListeningForWhisper: () => {},
            whisper: (_event: string, signal: unknown) => {
                if (!joined.current) {
                    throw new TypeError('whisper on a channel already left');
                }
                whispered.push(signal);
            },
        });

        return { channel: () => subscription.current };
    },
}));

afterEach(() => {
    whispered.length = 0;
});

describe('useTypingIndicator', () => {
    it('HU-03 (2): leaving mid-sentence takes the indicator down without breaking the page', () => {
        const { result, unmount } = renderHook(() => useTypingIndicator({ conversationId: 7, me: 1, other: 2 }));
        act(() => result.current.onDraftChange('Hola'));

        expect(() => unmount()).not.toThrow();

        expect(whispered.at(-1)).toEqual({ typing: false, user_id: 1, thread: null });
    });
});
