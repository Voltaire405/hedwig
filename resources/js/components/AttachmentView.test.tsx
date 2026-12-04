import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AttachmentView } from './AttachmentView';
import type { Attachment } from './MessageItem';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

function attachment(content_type: string, name = 'archivo', overrides: Partial<Attachment> = {}): Attachment {
    return {
        id: 6,
        kind: 'file',
        name,
        content_type,
        size: 1_572_864,
        duration_ms: null,
        url: '/attachments/6',
        download_url: '/attachments/6/download',
        ...overrides,
    };
}

function browserPlays(answer: '' | 'maybe' | 'probably') {
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue(answer);
}

describe('AttachmentView de una imagen', () => {
    it('HU-12 (2): shows the image reduced and loads it only when it is in view', () => {
        render(<AttachmentView attachment={attachment('image/png', 'foto.png')} />);

        const image = screen.getByRole('img', { name: 'foto.png' });
        expect(image.getAttribute('src')).toBe('/attachments/6');
        expect(image.getAttribute('loading')).toBe('lazy');
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('HU-12 (2): enlarges the same image on screen when pressed, and closes it again', () => {
        render(<AttachmentView attachment={attachment('image/png', 'foto.png')} />);

        fireEvent.click(screen.getByRole('button', { name: 'Ampliar foto.png' }));

        const dialog = screen.getByRole('dialog', { name: 'foto.png' });
        expect(dialog.querySelector('img')?.getAttribute('src')).toBe('/attachments/6');

        fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('HU-12 (2): closes the enlarged image with Escape', () => {
        render(<AttachmentView attachment={attachment('image/png', 'foto.png')} />);
        fireEvent.click(screen.getByRole('button', { name: 'Ampliar foto.png' }));

        fireEvent.keyDown(document, { key: 'Escape' });

        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('HU-12 (6): falls back to the download card when the browser cannot show the image', () => {
        render(<AttachmentView attachment={attachment('image/tiff', 'escaneo.tiff')} />);

        fireEvent.error(screen.getByRole('img', { name: 'escaneo.tiff' }));

        expect(screen.queryByRole('img')).toBeNull();
        expect(screen.getByText('image/tiff · 1,5 MB')).toBeTruthy();
        expect(screen.getByRole('link', { name: 'Descargar escaneo.tiff' }).getAttribute('href')).toBe(
            '/attachments/6/download',
        );
    });
});

describe('AttachmentView de un PDF', () => {
    it('HU-12 (3): opens the PDF inside Hedwig, in a panel with the PDF viewer, and closes it again', () => {
        render(<AttachmentView attachment={attachment('application/pdf', 'informe.pdf')} />);
        expect(document.querySelector('iframe')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Abrir informe.pdf' }));

        const dialog = screen.getByRole('dialog', { name: 'informe.pdf' });
        expect(dialog.querySelector('iframe')?.getAttribute('src')).toBe('/attachments/6');

        fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('HU-12 (3, 7): offers the download from the card and from the panel, for browsers that cannot show it', () => {
        render(<AttachmentView attachment={attachment('application/pdf', 'informe.pdf')} />);
        expect(screen.getByText('application/pdf · 1,5 MB')).toBeTruthy();
        expect(screen.getByRole('link', { name: 'Descargar informe.pdf' }).getAttribute('href')).toBe(
            '/attachments/6/download',
        );

        fireEvent.click(screen.getByRole('button', { name: 'Abrir informe.pdf' }));

        expect(screen.getAllByRole('link', { name: 'Descargar informe.pdf' })).toHaveLength(2);
    });
});

describe('AttachmentView de un vídeo', () => {
    it('HU-12 (4): plays the video inside the Message, with controls', () => {
        browserPlays('maybe');
        render(<AttachmentView attachment={attachment('video/mp4', 'demo.mp4')} />);

        const video = screen.getByLabelText('demo.mp4') as HTMLVideoElement;
        expect(video.tagName).toBe('VIDEO');
        expect(video.getAttribute('src')).toBe('/attachments/6');
        expect(video.controls).toBe(true);
        expect(video.getAttribute('preload')).toBe('metadata');
    });

    it('HU-12 (6): shows the download card when the browser cannot play the video type', () => {
        browserPlays('');
        render(<AttachmentView attachment={attachment('video/x-matroska', 'demo.mkv')} />);

        expect(document.querySelector('video')).toBeNull();
        expect(screen.getByText('video/x-matroska · 1,5 MB')).toBeTruthy();
        expect(screen.getByRole('link', { name: 'Descargar demo.mkv' })).toBeTruthy();
    });

    it('HU-12 (6): falls back to the download card when the video fails to load', () => {
        browserPlays('maybe');
        render(<AttachmentView attachment={attachment('video/mp4', 'demo.mp4')} />);

        fireEvent.error(screen.getByLabelText('demo.mp4'));

        expect(document.querySelector('video')).toBeNull();
        expect(screen.getByRole('link', { name: 'Descargar demo.mp4' })).toBeTruthy();
    });
});

describe('AttachmentView de un audio', () => {
    it('HU-12 (4): plays the audio file inside the Message, with controls', () => {
        browserPlays('probably');
        render(<AttachmentView attachment={attachment('audio/mpeg', 'cancion.mp3')} />);

        const audio = screen.getByLabelText('cancion.mp3') as HTMLAudioElement;
        expect(audio.tagName).toBe('AUDIO');
        expect(audio.getAttribute('src')).toBe('/attachments/6');
        expect(audio.controls).toBe(true);
    });

    it('HU-12 (6): shows the download card when the browser cannot play the audio type', () => {
        browserPlays('');
        render(<AttachmentView attachment={attachment('audio/x-aiff', 'toma.aiff')} />);

        expect(document.querySelector('audio')).toBeNull();
        expect(screen.getByText('audio/x-aiff · 1,5 MB')).toBeTruthy();
    });

    it('HU-12 (6): falls back to the download card when the audio fails to load', () => {
        browserPlays('maybe');
        render(<AttachmentView attachment={attachment('audio/mpeg', 'cancion.mp3')} />);

        fireEvent.error(screen.getByLabelText('cancion.mp3'));

        expect(document.querySelector('audio')).toBeNull();
        expect(screen.getByRole('link', { name: 'Descargar cancion.mp3' })).toBeTruthy();
    });
});

describe('AttachmentView de cualquier otro Archivo', () => {
    it('HU-12 (6): shows the name, type and size, ready to download', () => {
        render(<AttachmentView attachment={attachment('application/zip', 'todo.zip')} />);

        expect(screen.getByText('todo.zip')).toBeTruthy();
        expect(screen.getByText('application/zip · 1,5 MB')).toBeTruthy();
        expect(screen.getByRole('link', { name: 'Descargar todo.zip' }).getAttribute('href')).toBe(
            '/attachments/6/download',
        );
    });

    it('HU-12 (6): never tries to show a type the browser could run as a page', () => {
        render(<AttachmentView attachment={attachment('text/html', 'pagina.html')} />);

        expect(document.querySelector('iframe, img, video, audio')).toBeNull();
        expect(screen.getByRole('link', { name: 'Descargar pagina.html' })).toBeTruthy();
    });
});

describe('AttachmentView de una Nota de audio', () => {
    const note = () =>
        attachment('audio/webm;codecs=opus', 'Nota de audio', { kind: 'voice_note', duration_ms: 42_000 });

    it('HU-12 (5): shows the Nota de audio with its duration and plays it inside the Mensaje', () => {
        browserPlays('probably');
        const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();

        render(<AttachmentView attachment={note()} />);

        expect(screen.getByText('0:00 / 0:42')).toBeTruthy();
        expect(document.querySelector('audio')?.getAttribute('src')).toBe('/attachments/6');
        fireEvent.click(screen.getByRole('button', { name: 'Reproducir la nota de audio' }));
        expect(play).toHaveBeenCalled();
    });

    it('HU-12 (7): offers the Nota de audio for download with the time zone of the browser', () => {
        browserPlays('probably');
        vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
            timeZone: 'America/Bogota',
        } as Intl.ResolvedDateTimeFormatOptions);

        render(<AttachmentView attachment={note()} />);

        expect(screen.getByRole('link', { name: 'Descargar Nota de audio' }).getAttribute('href')).toBe(
            '/attachments/6/download?tz=America%2FBogota',
        );
    });

    it('HU-12 (5): pauses while it plays', () => {
        browserPlays('probably');
        const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
        vi.spyOn(HTMLMediaElement.prototype, 'paused', 'get').mockReturnValue(false);
        render(<AttachmentView attachment={note()} />);
        fireEvent.play(document.querySelector('audio')!);

        fireEvent.click(screen.getByRole('button', { name: 'Pausar la nota de audio' }));

        expect(pause).toHaveBeenCalled();
    });

    it('HU-12 (5): moves to another point of the Nota de audio', () => {
        browserPlays('probably');
        render(<AttachmentView attachment={note()} />);

        fireEvent.change(screen.getByRole('slider', { name: 'Posición en la nota de audio' }), {
            target: { value: '30000' },
        });

        expect(document.querySelector('audio')!.currentTime).toBe(30);
        expect(screen.getByText('0:30 / 0:42')).toBeTruthy();
    });

    it('HU-12 (6): shows the download card when the browser cannot play the recording format', () => {
        browserPlays('');
        render(<AttachmentView attachment={note()} />);

        expect(document.querySelector('audio')).toBeNull();
        expect(screen.getByRole('link', { name: 'Descargar Nota de audio' })).toBeTruthy();
    });

    it('HU-12 (6): falls back to the download card when the Nota de audio fails to load', () => {
        browserPlays('probably');
        render(<AttachmentView attachment={note()} />);

        fireEvent.error(document.querySelector('audio')!);

        expect(document.querySelector('audio')).toBeNull();
        expect(screen.getByText('audio/webm;codecs=opus · 1,5 MB')).toBeTruthy();
    });
});
