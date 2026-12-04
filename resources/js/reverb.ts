type ReverbClient = {
    key: string | null;
    host: string | null;
    port: number | null;
    scheme: string | null;
};

// The server renders where browsers reach Reverb into the root view, so one image serves every
// environment. configureEcho spreads these over its defaults, so an unset value must be left out.
export function reverbConnection(root: Document = document) {
    const element = root.getElementById('reverb');
    if (!element?.textContent) {
        return {};
    }
    const reverb = JSON.parse(element.textContent) as ReverbClient;
    const connection = {
        key: reverb.key,
        wsHost: reverb.host,
        wsPort: reverb.port,
        wssPort: reverb.port,
        forceTLS: reverb.scheme === null ? null : reverb.scheme === 'https',
    };

    return Object.fromEntries(Object.entries(connection).filter(([, value]) => value !== null));
}
