import { afterEach, describe, expect, it } from 'vitest';

import { reverbConnection } from './reverb';

function renderReverb(reverb: object) {
    document.head.innerHTML = `<script type="application/json" id="reverb">${JSON.stringify(reverb)}</script>`;
}

afterEach(() => {
    document.head.innerHTML = '';
});

describe('reverb connection', () => {
    it('connects where the server says browsers reach Reverb', () => {
        renderReverb({ key: 'public-key', host: 'ws.hedwig.test', port: 443, scheme: 'https' });

        expect(reverbConnection()).toEqual({
            key: 'public-key',
            wsHost: 'ws.hedwig.test',
            wsPort: 443,
            wssPort: 443,
            forceTLS: true,
        });
    });

    it('leaves out what the server does not set, so Echo keeps its default', () => {
        renderReverb({ key: 'public-key', host: null, port: null, scheme: 'http' });

        expect(reverbConnection()).toEqual({ key: 'public-key', forceTLS: false });
    });

    it('changes nothing without the server config', () => {
        expect(reverbConnection()).toEqual({});
    });
});
