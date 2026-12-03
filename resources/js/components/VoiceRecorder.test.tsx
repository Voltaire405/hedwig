import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { VoiceRecorder } from './VoiceRecorder';

const microphone = { stop: vi.fn() };
const getUserMedia = vi.fn();
let permissionStatus: EventTarget & { state: PermissionState };

class FakeMediaRecorder {
    mimeType = 'audio/webm';
    state = 'inactive';
    ondataavailable: ((event: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;

    start() {
        this.state = 'recording';
    }

    stop() {
        this.state = 'inactive';
    }
}

function rejectWith(name: string) {
    getUserMedia.mockRejectedValue(new DOMException('', name));
}

function stubBrowser(navigatorProps: object = { mediaDevices: { getUserMedia } }) {
    vi.stubGlobal('MediaRecorder', FakeMediaRecorder);
    vi.stubGlobal('navigator', {
        permissions: { query: vi.fn().mockResolvedValue(permissionStatus) },
        ...navigatorProps,
    });
}

async function renderRecorder() {
    render(<VoiceRecorder onSend={vi.fn()} />);
    await act(async () => {});
}

async function pressRecord() {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Grabar una nota de audio' }));
    });
}

beforeEach(() => {
    permissionStatus = Object.assign(new EventTarget(), { state: 'denied' as PermissionState });
    getUserMedia.mockReset();
    getUserMedia.mockResolvedValue({ getTracks: () => [microphone] });
    stubBrowser();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('VoiceRecorder permission', () => {
    it('HU-11 (7): does not ask for the microphone until the user starts recording', async () => {
        await renderRecorder();
        expect(getUserMedia).not.toHaveBeenCalled();

        await pressRecord();

        expect(getUserMedia).toHaveBeenCalledOnce();
    });

    it('HU-11 (7): records once the user grants the microphone', async () => {
        await renderRecorder();

        await pressRecord();

        expect(screen.getByRole('timer')).toBeTruthy();
        expect(screen.queryByText(/bloqueado/)).toBeNull();
    });

    it('HU-11 (8): tells how to unblock the microphone when it is blocked', async () => {
        rejectWith('NotAllowedError');
        await renderRecorder();

        await pressRecord();

        expect(screen.getByRole('status').textContent).toMatch(
            /micrófono de Hedwig está bloqueado.*configuración de tu navegador/,
        );
        expect(screen.queryByRole('timer')).toBeNull();
        expect(screen.getByRole('button', { name: 'Grabar una nota de audio' })).toBeTruthy();
    });

    it('HU-11 (8): hides the blocked notice when the user allows the microphone from the browser', async () => {
        rejectWith('NotAllowedError');
        await renderRecorder();
        await pressRecord();

        permissionStatus.state = 'granted';
        await act(async () => permissionStatus.dispatchEvent(new Event('change')));

        expect(screen.queryByRole('status')).toBeNull();
    });

    it('HU-11 (8): says nothing when the user only dismissed the browser prompt', async () => {
        permissionStatus.state = 'prompt';
        rejectWith('NotAllowedError');
        await renderRecorder();

        await pressRecord();

        expect(screen.queryByRole('status')).toBeNull();
        expect(screen.getByRole('button', { name: 'Grabar una nota de audio' })).toBeTruthy();
    });

    it('HU-11 (9): offers no recording when the browser cannot capture audio', async () => {
        stubBrowser({});
        await renderRecorder();

        expect(screen.queryByRole('button', { name: 'Grabar una nota de audio' })).toBeNull();
    });

    it('HU-11 (9): offers no recording when the browser has no MediaRecorder', async () => {
        vi.stubGlobal('MediaRecorder', undefined);
        await renderRecorder();

        expect(screen.queryByRole('button', { name: 'Grabar una nota de audio' })).toBeNull();
    });

    it('HU-11 (9): stops offering recording when the equipment has no microphone', async () => {
        rejectWith('NotFoundError');
        await renderRecorder();

        await pressRecord();

        expect(screen.queryByRole('button', { name: 'Grabar una nota de audio' })).toBeNull();
        expect(screen.queryByRole('status')).toBeNull();
    });
});
