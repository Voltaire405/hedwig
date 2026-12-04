const BASE = process.env.APP_URL ?? 'http://localhost:18000';
const REVERB = process.env.REVERB_URL ?? 'ws://127.0.0.1:18080';
const KEY = process.env.REVERB_APP_KEY ?? 'hedwig-key';
const EMAIL = process.env.EMAIL ?? 'ana@hedwig.test';
const PASSWORD = process.env.PASSWORD ?? 'password';
const [mode, arg1, arg2] = process.argv.slice(2);

const jar = new Map();
function store(res) {
    for (const c of res.headers.getSetCookie()) {
        const [pair] = c.split(';');
        const i = pair.indexOf('=');
        jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
}
const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
const xsrf = () => decodeURIComponent(jar.get('XSRF-TOKEN') ?? '');

async function request(method, path, body) {
    const res = await fetch(BASE + path, {
        method,
        redirect: 'manual',
        headers: {
            cookie: cookie(),
            'x-xsrf-token': xsrf(),
            'content-type': 'application/json',
            accept: 'text/html, application/json',
            'x-requested-with': 'XMLHttpRequest',
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    store(res);
    await res.arrayBuffer();
    return res.status;
}

async function send(conversation, seconds, concurrency) {
    await request('GET', '/login');
    const login = await request('POST', '/login', { email: EMAIL, password: PASSWORD });
    console.log('login', login);
    const end = Date.now() + seconds * 1000;
    const latencies = [];
    const statuses = {};
    await Promise.all(
        Array.from({ length: concurrency }, async () => {
            while (Date.now() < end) {
                const t = performance.now();
                const s = await request('POST', `/conversations/${conversation}/messages`, {
                    body: 'carga',
                    client_id: crypto.randomUUID(),
                });
                latencies.push(performance.now() - t);
                statuses[s] = (statuses[s] ?? 0) + 1;
            }
        }),
    );
    latencies.sort((a, b) => a - b);
    const p = (q) => latencies[Math.floor(latencies.length * q)].toFixed(0);
    console.log(
        JSON.stringify({
            sent: latencies.length,
            per_second: (latencies.length / seconds).toFixed(0),
            p50: p(0.5),
            p99: p(0.99),
            statuses,
        }),
    );
}

async function sockets(count) {
    const open = [];
    let established = 0;
    for (let i = 0; i < count; i++) {
        const ws = new WebSocket(`${REVERB}/app/${KEY}?protocol=7&client=js&version=8.4.0`);
        ws.onmessage = (e) => {
            if (String(e.data).includes('connection_established')) established++;
        };
        open.push(ws);
        if (i % 200 === 199) await new Promise((r) => setTimeout(r, 100));
    }
    await new Promise((r) => setTimeout(r, 5000));
    console.log(JSON.stringify({ requested: count, established }));
    await new Promise((r) => setTimeout(r, 15000));
    open.forEach((ws) => ws.close());
}

if (mode === 'send') await send(Number(arg1), 20, Number(arg2));
if (mode === 'sockets') await sockets(Number(arg1));
process.exit(0);
