import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const types = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
    '.txt': 'text/plain; charset=utf-8'
};
const port = Number(process.env.PORT ?? 8765);

createServer(async (request, response) => {
    try {
        const url = new URL(request.url, 'http://127.0.0.1');
        const path = decodeURIComponent(url.pathname).replace(/^\/crossword-solver(?=\/)/, '').replace(/^\/+/, '');
        const file = resolve(root, path || 'index.html');
        const within = relative(root, file);
        const type = types[extname(file)];
        if (!type || isAbsolute(within) || within.split(sep).some(part => part.startsWith('.'))) {
            response.writeHead(404).end();
            return;
        }
        const info = await stat(file);
        if (!info.isFile()) {
            response.writeHead(404).end();
            return;
        }
        response.writeHead(200, {
            'Content-Type': type,
            'Content-Length': info.size
        });
        createReadStream(file).pipe(response);
    } catch {
        response.writeHead(404).end();
    }
}).listen(port, '127.0.0.1', () => console.log(`Listening on http://127.0.0.1:${port}/`));
