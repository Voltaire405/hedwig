import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Composer, { type ComposerHandle } from './Composer';
import { FakeMediaRecorder, getUserMedia, microphone } from './testFixtures';
import { useFileDrop } from './useFileDrop';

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

function sendButton() {
    return screen.getByRole<HTMLButtonElement>('button', { name: 'Enviar' });
}

function pressEnter(field: HTMLTextAreaElement) {
    fireEvent.keyDown(field, { key: 'Enter' });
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

describe('Composer send button', () => {
    it('HU-02 (10), autenticacion HU-06 (6): with nothing to send the button is inactive and Enter does nothing', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        expect(sendButton().disabled).toBe(true);

        type(field, '  \n ');
        pressEnter(field);

        expect(sendButton().disabled).toBe(true);
        expect(onSend).not.toHaveBeenCalled();
        expect(field.required).toBe(false);
        expect(field.form!.textContent).not.toMatch(/Escribe un|obligatorio/);
    });

    it.each([
        ['click', () => fireEvent.click(sendButton())],
        ['Enter', pressEnter],
    ])('HU-02 (10): %s sends the text and the Archivos and leaves the button inactive', (_, send) => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        const informe = new File(['%PDF-1.7'], 'informe.pdf', { type: 'application/pdf' });
        type(field, 'mira');
        expect(sendButton().disabled).toBe(false);
        fireEvent.change(screen.getByLabelText('Adjuntar un archivo'), { target: { files: [informe] } });

        send(field);

        expect(onSend).toHaveBeenCalledWith('mira', [informe]);
        expect(field.value).toBe('');
        expect(sendButton().disabled).toBe(true);
    });

    it('HU-02 (10): a rejected Mensaje put back in the field can be sent again', () => {
        const composer = createRef<ComposerHandle>();
        render(
            <Composer
                ref={composer}
                id="body"
                label="Mensaje"
                placeholder="Escribe"
                onSend={vi.fn()}
                onSendVoiceNote={vi.fn()}
            />,
        );

        act(() => composer.current?.restore('hola', 'No se pudo.'));

        expect(sendButton().disabled).toBe(false);
    });
});

describe('Composer notices', () => {
    function renderRejected() {
        const composer = createRef<ComposerHandle>();
        render(
            <Composer
                ref={composer}
                id="body"
                label="Mensaje"
                placeholder="Escribe"
                onSend={vi.fn()}
                onSendVoiceNote={vi.fn()}
            />,
        );
        act(() => composer.current?.restore('hola', 'El Mensaje no puede superar los 4000 caracteres.'));

        return screen.getByLabelText<HTMLTextAreaElement>('Mensaje');
    }

    it('autenticacion HU-06 (2): a rejected Mensaje takes the focus back to the field, next to its notice', () => {
        const field = renderRejected();

        expect(screen.getByText('El Mensaje no puede superar los 4000 caracteres.')).toBeTruthy();
        expect(document.activeElement).toBe(field);
    });

    it('autenticacion HU-06 (4): editing the text removes the notice of the rejection', () => {
        const field = renderRejected();

        type(field, 'hol');

        expect(screen.queryByText('El Mensaje no puede superar los 4000 caracteres.')).toBeNull();
    });

    it('autenticacion HU-06 (4): editing the text keeps the notice about refused Archivos', () => {
        const field = renderComposer();
        choose(...Array.from({ length: 11 }, (_, number) => pdf(`${number + 1}.pdf`)));

        type(field, 'mira');

        expect(screen.getByText('Un Mensaje lleva como máximo 10 Archivos.')).toBeTruthy();
    });
});

function pdf(name: string, contents = '%PDF-1.7') {
    return new File([contents], name, { type: 'application/pdf' });
}

function sized(name: string, bytes: number) {
    const file = pdf(name);
    Object.defineProperty(file, 'size', { value: bytes });
    return file;
}

function choose(...files: File[]) {
    fireEvent.change(screen.getByLabelText('Adjuntar un archivo'), { target: { files } });
}

describe('Composer adding and removing Archivos', () => {
    it('HU-10 (1): the selector takes several Archivos at once, each with its name and size', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        const informe = pdf('informe.pdf', 'a'.repeat(2048));
        const anexo = pdf('anexo.pdf');

        choose(informe, anexo);

        expect(screen.getByText('informe.pdf')).toBeTruthy();
        expect(screen.getByText('2 KB')).toBeTruthy();
        expect(screen.getByText('anexo.pdf')).toBeTruthy();
        fireEvent.submit(field.form!);
        expect(onSend).toHaveBeenCalledWith('', [informe, anexo]);
    });

    it('HU-10 (1): the selector allows choosing several Archivos', () => {
        renderComposer();

        expect(screen.getByLabelText<HTMLInputElement>('Adjuntar un archivo').multiple).toBe(true);
    });

    it('HU-10 (1): Archivos added in two turns pile up', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        const informe = pdf('informe.pdf');
        const anexo = pdf('anexo.pdf');

        choose(informe);
        choose(anexo);
        fireEvent.submit(field.form!);

        expect(onSend).toHaveBeenCalledWith('', [informe, anexo]);
    });

    it('HU-10 (1): pasting Archivos adds them and leaves the text paste alone', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        const captura = new File(['PNG'], 'captura.png', { type: 'image/png' });

        const pastedFile = fireEvent.paste(field, { clipboardData: { files: [captura], types: ['Files'] } });
        const pastedText = fireEvent.paste(field, { clipboardData: { files: [], types: ['text/plain'] } });

        expect(screen.getByText('captura.png')).toBeTruthy();
        expect(pastedFile).toBe(false);
        expect(pastedText).toBe(true);
        fireEvent.submit(field.form!);
        expect(onSend).toHaveBeenCalledWith('', [captura]);
    });

    it('HU-10 (1): Archivos dropped on the area that takes them are added', () => {
        const onSend = vi.fn();
        const composer = createRef<ComposerHandle>();
        function Area() {
            const drop = useFileDrop((files) => composer.current?.addFiles(files));
            return (
                <section aria-label="Conversación" {...drop.props}>
                    <Composer
                        ref={composer}
                        id="body"
                        label="Mensaje"
                        placeholder="Escribe"
                        onSend={onSend}
                        onSendVoiceNote={vi.fn()}
                    />
                </section>
            );
        }
        render(<Area />);
        const informe = pdf('informe.pdf');
        const area = screen.getByRole('region', { name: 'Conversación' });

        const dropped = fireEvent.drop(area, { dataTransfer: { files: [informe], types: ['Files'] } });
        const droppedText = fireEvent.drop(area, { dataTransfer: { files: [], types: ['text/plain'] } });

        expect(screen.getByText('informe.pdf')).toBeTruthy();
        expect(dropped).toBe(false);
        expect(droppedText).toBe(true);
        fireEvent.submit(screen.getByLabelText<HTMLTextAreaElement>('Mensaje').form!);
        expect(onSend).toHaveBeenCalledWith('', [informe]);
    });

    it('HU-10 (2): quits any Archivo before sending, and the text goes with the rest', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        const [uno, dos, tres] = [pdf('uno.pdf'), pdf('dos.pdf'), pdf('tres.pdf')];
        choose(uno, dos, tres);
        type(field, 'mira');

        fireEvent.click(screen.getByRole('button', { name: 'Quitar dos.pdf' }));

        expect(screen.queryByText('dos.pdf')).toBeNull();
        fireEvent.submit(field.form!);
        expect(onSend).toHaveBeenCalledWith('mira', [uno, tres]);
    });

    it('HU-10 (2): with every Archivo quit and no text, nothing is sent', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        choose(pdf('uno.pdf'));

        fireEvent.click(screen.getByRole('button', { name: 'Quitar uno.pdf' }));
        fireEvent.submit(field.form!);

        expect(onSend).not.toHaveBeenCalled();
        expect(sendButton().disabled).toBe(true);
    });

    it('HU-10 (7): the tenth Archivo fits and the eleventh is refused with the maximum', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        const ten = Array.from({ length: 10 }, (_, number) => pdf(`${number + 1}.pdf`));
        choose(...ten);
        expect(screen.queryByText(/como máximo 10/)).toBeNull();

        choose(pdf('11.pdf'));

        expect(screen.queryByText('11.pdf')).toBeNull();
        expect(screen.getByText('Un Mensaje lleva como máximo 10 Archivos.')).toBeTruthy();
        fireEvent.submit(field.form!);
        expect(onSend).toHaveBeenCalledWith('', ten);
    });

    it('HU-10 (7): a batch that does not fit adds none of its Archivos', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        const eight = Array.from({ length: 8 }, (_, number) => pdf(`${number + 1}.pdf`));
        choose(...eight);

        choose(pdf('9.pdf'), pdf('10.pdf'), pdf('11.pdf'));

        expect(screen.queryByText('9.pdf')).toBeNull();
        expect(screen.getByText('Un Mensaje lleva como máximo 10 Archivos.')).toBeTruthy();
        fireEvent.submit(field.form!);
        expect(onSend).toHaveBeenCalledWith('', eight);
    });

    it('HU-10 (7): quitting an Archivo makes room again and a good batch clears the notice', () => {
        renderComposer();
        choose(...Array.from({ length: 10 }, (_, number) => pdf(`${number + 1}.pdf`)));
        choose(pdf('11.pdf'));

        fireEvent.click(screen.getByRole('button', { name: 'Quitar 1.pdf' }));
        choose(pdf('11.pdf'));

        expect(screen.getByText('11.pdf')).toBeTruthy();
        expect(screen.queryByText(/como máximo 10/)).toBeNull();
    });

    it('HU-10 (8): an Archivo of exactly 1 GB is added and a bigger one is refused', () => {
        renderComposer();

        choose(sized('justo.mkv', 1024 ** 3));
        choose(sized('enorme.mkv', 1024 ** 3 + 1));

        expect(screen.getByText('justo.mkv')).toBeTruthy();
        expect(screen.queryByText('enorme.mkv')).toBeNull();
        expect(screen.getByText('«enorme.mkv» supera el máximo de 1 GB.')).toBeTruthy();
        expect(sendButton().disabled).toBe(false);
    });

    it('HU-10 (11): an empty Archivo is not added and the Usuario is told it is empty', () => {
        renderComposer();

        choose(pdf('vacio.txt', ''));

        expect(screen.queryByText('vacio.txt')).toBeNull();
        expect(screen.getByText('«vacio.txt» está vacío.')).toBeTruthy();
        expect(sendButton().disabled).toBe(true);
    });

    it('HU-10 (8, 11): the refused Archivos of a batch do not stop the good ones', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        const informe = pdf('informe.pdf');

        choose(pdf('vacio.txt', ''), informe, sized('enorme.mkv', 1024 ** 3 + 1));

        expect(screen.getByText('«vacio.txt» está vacío. «enorme.mkv» supera el máximo de 1 GB.')).toBeTruthy();
        fireEvent.submit(field.form!);
        expect(onSend).toHaveBeenCalledWith('', [informe]);
    });

    it('HU-10 (11): an empty Archivo in a full batch is told empty, not counted against the maximum', () => {
        renderComposer();
        choose(...Array.from({ length: 10 }, (_, number) => pdf(`${number + 1}.pdf`)));

        choose(pdf('vacio.txt', ''));

        expect(screen.getByText('«vacio.txt» está vacío.')).toBeTruthy();
    });
});

const revokeObjectURL = vi.fn();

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
        expect(screen.queryByRole('button', { name: 'Descartar la nota de audio' })).toBeNull();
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
        fireEvent.click(sendButton());
        expect(onSendVoiceNote).toHaveBeenCalledWith({ blob: expect.any(Blob), durationMs: 15 * 60 * 1000 });
    });

    it.each([
        ['click', () => fireEvent.click(sendButton())],
        ['Enter', pressEnter],
    ])('HU-11 (5, 11): %s sends the Nota de audio alone and leaves text and Archivos for later', async (_, send) => {
        const onSend = vi.fn();
        const onSendVoiceNote = vi.fn();
        const field = renderComposer(onSend, onSendVoiceNote);
        const informe = pdf('informe.pdf');
        type(field, 'luego te escribo');
        choose(informe);
        await pressRecord();
        await wait(42_000);
        fireEvent.click(screen.getByRole('button', { name: 'Detener la grabación' }));
        await wait(0);

        send(field);

        expect(onSendVoiceNote).toHaveBeenCalledTimes(1);
        const [{ blob, durationMs }] = onSendVoiceNote.mock.calls[0];
        expect(durationMs).toBe(42_000);
        expect(blob.type).toBe('audio/webm;codecs=opus');
        expect(onSend).not.toHaveBeenCalled();
        expect(field.value).toBe('luego te escribo');
        expect(screen.queryByRole('button', { name: 'Descartar la nota de audio' })).toBeNull();
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:nota-de-audio');

        send(field);

        expect(onSend).toHaveBeenCalledWith('luego te escribo', [informe]);
    });

    it('HU-02 (10), HU-11 (11): a waiting Nota de audio activates the only send button', async () => {
        renderComposer();
        await pressRecord();
        expect(sendButton().disabled).toBe(true);

        fireEvent.click(screen.getByRole('button', { name: 'Detener la grabación' }));
        await wait(0);

        expect(sendButton().disabled).toBe(false);
        expect(screen.getAllByRole('button', { name: /^Enviar/ })).toHaveLength(1);
    });

    it('HU-11 (3, 11): Enter on the position bar of a waiting Nota de audio does not send it', async () => {
        renderComposer();
        await pressRecord();
        await wait(5_000);
        fireEvent.click(screen.getByRole('button', { name: 'Detener la grabación' }));
        await wait(0);

        // jsdom has no implicit submission: what stops the browser's is the prevented default.
        const allowed = fireEvent.keyDown(screen.getByLabelText('Posición en la nota de audio'), { key: 'Enter' });

        expect(allowed).toBe(false);
    });

    it('HU-11 (11): holding Enter down sends the Nota de audio and leaves the draft for later', async () => {
        const onSend = vi.fn();
        const onSendVoiceNote = vi.fn();
        const field = renderComposer(onSend, onSendVoiceNote);
        type(field, 'mira');
        await pressRecord();
        await wait(5_000);
        fireEvent.click(screen.getByRole('button', { name: 'Detener la grabación' }));
        await wait(0);

        pressEnter(field);
        fireEvent.keyDown(field, { key: 'Enter', repeat: true });

        expect(onSendVoiceNote).toHaveBeenCalledTimes(1);
        expect(onSend).not.toHaveBeenCalled();
    });

    it('HU-02 (10): the send button stays in sight when the browser cannot record', () => {
        vi.stubGlobal('MediaRecorder', undefined);
        renderComposer();

        expect(sendButton()).toBeTruthy();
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

        fireEvent.click(sendButton());
        expect(onRecordingChange.mock.calls).toEqual([[true], [false]]);
    });

    it('HU-03 (6): announces that the recording ended when it is cancelled', async () => {
        await pressRecord();

        fireEvent.click(screen.getByRole('button', { name: 'Cancelar la grabación' }));
        await wait(0);

        expect(onRecordingChange.mock.calls).toEqual([[true], [false]]);
    });
});
