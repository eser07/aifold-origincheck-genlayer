// Development helper: verified PyPI wheel, isolated project-local package directory.
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
const python = process.argv[2];
if (!python || !path.isAbsolute(python)) throw new Error('Pass an absolute Python 3.12+ executable path');
const folder = path.resolve('.tools');
await mkdir(folder, { recursive: true });
const metadata = await (await fetch('https://pypi.org/pypi/pip/26.3.1/json', { signal: AbortSignal.timeout(30000) })).json();
const wheel = metadata.urls.find(x => x.filename.endsWith('py3-none-any.whl'));
const bytes = Buffer.from(await (await fetch(wheel.url, { signal: AbortSignal.timeout(60000) })).arrayBuffer());
if (createHash('sha256').update(bytes).digest('hex') !== wheel.digests.sha256) throw new Error('PyPI wheel integrity mismatch');
const wheelFile = path.join(folder, wheel.filename);
await writeFile(wheelFile, bytes);
const py = `import sys,runpy;sys.path.insert(0,sys.argv.pop(1));runpy.run_module('pip',run_name='__main__')`;
const args = ['-c', py, wheelFile, 'install', '--target', path.join(folder, 'packages'),
  '--cache-dir', path.join(folder, 'pip-cache'), '--only-binary=:all:', '--disable-pip-version-check', 'genvm-linter==0.11.1rc2', 'genlayer-test==0.30.2'];
const result = spawnSync(python, args, { stdio: 'inherit', shell: false, timeout: 600000 });
process.exitCode = result.status ?? 1;
