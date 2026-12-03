import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Composer from './Composer';

afterEach(cleanup);

function renderComposer(onSend = vi.fn(), onSendVoiceNote = vi.fn()) {
    render(
        <Composer id="body" label="Mensaje" placeholder="Escribe" onSend={onSend} onSendVoiceNote={onSendVoiceNote} />,
    );
    return screen.getByLabelText<HTMLTextAreaElement>('Mensaje');
}

function type(field: HTMLTextAreaElement, value: string) {
    fireEvent.change(field, { target: { value } });
}

describe('Composer', () => {
    it('HU-02 (8): shows the count against the limit while there is text', () => {
        const field = renderComposer();
        expect(screen.queryByText(/\/ 4000/)).toBeNull();

        type(field, 'hola');

        expect(screen.getByText('4 / 4000')).toBeTruthy();
    });

    it('HU-02 (8): counts an emoji and a line break as one character each, like the server', () => {
        const field = renderComposer();

        type(field, '😀\n😀');

        expect(screen.getByText('3 / 4000')).toBeTruthy();
    });

    it('HU-02 (8): cuts pasted text that exceeds the limit', () => {
        const field = renderComposer();

        type(field, '😀'.repeat(4001));

        // oxlint-disable-next-line typescript/no-misused-spread
        expect([...field.value]).toHaveLength(4000);
        expect(screen.getByText('4000 / 4000')).toBeTruthy();
    });

    it('HU-02 (8): keeps the limit when typing past it', () => {
        const field = renderComposer();
        type(field, 'a'.repeat(4000));

        type(field, `${'a'.repeat(4000)}b`);

        expect(field.value).toBe('a'.repeat(4000));
    });

    it('HU-02 (8): sends a Mensaje of exactly the limit', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        type(field, 'a\n'.repeat(2000));

        fireEvent.submit(field.form!);

        expect(onSend).toHaveBeenCalledWith('a\n'.repeat(2000), []);
    });
});

describe('Composer with Archivos', () => {
    it('HU-02 (2): sends an Archivo without text', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        const informe = new File(['%PDF-1.7'], 'informe.pdf', { type: 'application/pdf' });

        fireEvent.change(screen.getByLabelText('Adjuntar un archivo'), { target: { files: [informe] } });
        expect(screen.getByText('informe.pdf')).toBeTruthy();
        fireEvent.submit(field.form!);

        expect(onSend).toHaveBeenCalledWith('', [informe]);
        expect(screen.queryByText('informe.pdf')).toBeNull();
    });

    it('HU-02 (2): returns to the text field after choosing an Archivo, so Enter sends it', () => {
        const field = renderComposer();
        const informe = new File(['%PDF-1.7'], 'informe.pdf', { type: 'application/pdf' });

        fireEvent.change(screen.getByLabelText('Adjuntar un archivo'), { target: { files: [informe] } });

        expect(document.activeElement).toBe(field);
    });

    it('HU-02 (2): does not send without text or Archivos', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);

        type(field, '  \n ');
        fireEvent.submit(field.form!);

        expect(onSend).not.toHaveBeenCalled();
    });
});

class FakeMediaRecorder {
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

const microphone = { stop: vi.fn() };
const revokeObjectURL = vi.fn();
const getUserMedia = vi.fn(async () => ({ getTracks: () => [microphone] }));

async function pressRecord() {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Grabar una nota de audio' }));
    });
}

async function wait(ms: number) {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
}

describe('Composer recording a Nota de audio', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('MediaRecorder', FakeMediaRecorder);
        vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
        URL.createObjectURL = vi.fn(() => 'blob:nota-de-audio');
        URL.revokeObjectURL = revokeObjectURL;
        revokeObjectURL.mockClear();
        getUserMedia.mockClear();
        microphone.stop.mockClear();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('HU-11 (1): records with the microphone and shows the time elapsed', async () => {
        renderComposer();

        await pressRecord();
        await wait(65_000);

        expect(getUserMedia).toHaveBeenCalledWith({ audio: true });
        expect(FakeMediaRecorder.last.state).toBe('recording');
        expect(screen.getByText('1:05')).toBeTruthy();
    });

    it('HU-11 (2): cancelling discards the recording and sends nothing', async () => {
        const onSendVoiceNote = vi.fn();
        renderComposer(vi.fn(), onSendVoiceNote);
        await pressRecord();
        await wait(3_000);

        fireEvent.click(screen.getByRole('button', { name: 'Cancelar la grabación' }));
        await wait(0);

        expect(onSendVoiceNote).not.toHaveBeenCalled();
        expect(microphone.stop).toHaveBeenCalled();
        expect(screen.queryByRole('button', { name: 'Enviar la nota de audio' })).toBeNull();
        expect(screen.getByRole('button', { name: 'Grabar una nota de audio' })).toBeTruthy();
    });

    it('HU-11 (3): after stopping, the Nota de audio waits by the field with its duration, ready to listen', async () => {
        renderComposer();
        await pressRecord();
        await wait(42_000);

        fireEvent.click(screen.getByRole('button', { name: 'Detener la grabación' }));
        await wait(0);

        expect(microphone.stop).toHaveBeenCalled();
        expect(screen.getByText('0:00 / 0:42')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Reproducir la nota de audio' })).toBeTruthy();
        expect(document.querySelector('audio')?.getAttribute('src')).toBe('blob:nota-de-audio');
    });

    it('HU-11 (4): the recording stops by itself at 15 minutes', async () => {
        const onSendVoiceNote = vi.fn();
        renderComposer(vi.fn(), onSendVoiceNote);
        await pressRecord();

        await wait(15 * 60 * 1000 + 5_000);

        expect(FakeMediaRecorder.last.state).toBe('inactive');
        expect(screen.getByText('0:00 / 15:00')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Enviar la nota de audio' }));
        expect(onSendVoiceNote).toHaveBeenCalledWith({ blob: expect.any(Blob), durationMs: 15 * 60 * 1000 });
    });

    it('HU-11 (5): sends the Nota de audio alone and leaves the text in the field', async () => {
        const onSend = vi.fn();
        const onSendVoiceNote = vi.fn();
        const field = renderComposer(onSend, onSendVoiceNote);
        type(field, 'luego te escribo');
        await pressRecord();
        await wait(42_000);
        fireEvent.click(screen.getByRole('button', { name: 'Detener la grabación' }));
        await wait(0);

        fireEvent.click(screen.getByRole('button', { name: 'Enviar la nota de audio' }));

        expect(onSendVoiceNote).toHaveBeenCalledTimes(1);
        const [{ blob, durationMs }] = onSendVoiceNote.mock.calls[0];
        expect(durationMs).toBe(42_000);
        expect(blob.type).toBe('audio/webm;codecs=opus');
        expect(onSend).not.toHaveBeenCalled();
        expect(field.value).toBe('luego te escribo');
        expect(screen.queryByRole('button', { name: 'Enviar la nota de audio' })).toBeNull();
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:nota-de-audio');
    });

    it('HU-11 (3): discarding the Nota de audio sends nothing', async () => {
        const onSendVoiceNote = vi.fn();
        renderComposer(vi.fn(), onSendVoiceNote);
        await pressRecord();
        await wait(5_000);
        fireEvent.click(screen.getByRole('button', { name: 'Detener la grabación' }));
        await wait(0);

        fireEvent.click(screen.getByRole('button', { name: 'Descartar la nota de audio' }));

        expect(onSendVoiceNote).not.toHaveBeenCalled();
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:nota-de-audio');
        expect(screen.getByRole('button', { name: 'Grabar una nota de audio' })).toBeTruthy();
    });

    it('HU-11: leaving the Conversación while recording discards the recording', async () => {
        renderComposer();
        await pressRecord();
        await wait(5_000);

        cleanup();

        expect(microphone.stop).toHaveBeenCalled();
        expect(FakeMediaRecorder.last.state).toBe('inactive');
    });

    it('HU-11 (3): a recording the browser ends on its own waits by the field like a stopped one', async () => {
        renderComposer();
        await pressRecord();
        await wait(7_000);

        act(() => FakeMediaRecorder.last.stop());
        await wait(5_000);

        expect(screen.getByText('0:00 / 0:07')).toBeTruthy();
        expect(screen.queryByRole('timer')).toBeNull();
    });
});

describe('Composer announcing that it is recording', () => {
    const onRecordingChange = vi.fn();

    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('MediaRecorder', FakeMediaRecorder);
        vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
        URL.createObjectURL = vi.fn(() => 'blob:nota-de-audio');
        URL.revokeObjectURL = revokeObjectURL;
        onRecordingChange.mockClear();
        render(
            <Composer
                id="body"
                label="Mensaje"
                placeholder="Escribe"
                onSend={vi.fn()}
                onSendVoiceNote={vi.fn()}
                onRecordingChange={onRecordingChange}
            />,
        );
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('HU-03 (6): announces when the recording starts and when it is stopped, not when it is sent', async () => {
        await pressRecord();
        expect(onRecordingChange.mock.calls).toEqual([[true]]);

        fireEvent.click(screen.getByRole('button', { name: 'Detener la grabación' }));
        await wait(0);
        expect(onRecordingChange.mock.calls).toEqual([[true], [false]]);

        fireEvent.click(screen.getByRole('button', { name: 'Enviar la nota de audio' }));
        expect(onRecordingChange.mock.calls).toEqual([[true], [false]]);
    });

    it('HU-03 (6): announces that the recording ended when it is cancelled', async () => {
        await pressRecord();

        fireEvent.click(screen.getByRole('button', { name: 'Cancelar la grabación' }));
        await wait(0);

        expect(onRecordingChange.mock.calls).toEqual([[true], [false]]);
    });
});
