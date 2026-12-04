import { vi } from 'vitest';

import type { Attachment } from './MessageItem';

export function attachment(content_type: string, name = 'archivo', overrides: Partial<Attachment> = {}): Attachment {
    const id = overrides.id ?? 6;

    return {
        id,
        kind: 'file',
        name,
        content_type,
        size: 1_572_864,
        duration_ms: null,
        url: `/attachments/${id}`,
        download_url: `/attachments/${id}/download`,
        ...overrides,
    };
}

export const microphone = { stop: vi.fn() };

export const getUserMedia = vi.fn(async (): Promise<unknown> => ({ getTracks: () => [microphone] }));

export class FakeMediaRecorder {
    static last: FakeMediaRecorder;
    mimeType = 'audio/webm;codecs=opus';
    state = 'inactive';
    ondataavailable: ((event: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;

    constructor() {
        FakeMediaRecorder.last = this;
    }

    start() {
        this.state = 'recording';
    }

    // The browser hands over the recorded data and then reports the stop, each on a later turn.
    stop() {
        this.state = 'inactive';
        setTimeout(() => {
            this.ondataavailable?.({ data: new Blob(['OggS'], { type: this.mimeType }) });
            this.onstop?.();
        }, 0);
    }
}
