import { strict as assert } from 'assert';
import { mkdtemp, mkdir, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import path from 'path';
import command = require('../utils/exec');
import { installDependencies } from '../utils/install';

describe('installDependencies', function () {
	it('should install dependencies from a deployment path containing parentheses', async () => {
		const appsDir = await mkdtemp(path.join(tmpdir(), 'faas-install-'));
		const appDir = path.join(appsDir, 'demo(copy)');
		const packageDir = path.join(appDir, 'backend');
		const calls: Array<{ program: string; cwd: string }> = [];
		const originalExec = command.exec;

		Object.assign(command, {
			exec: (program: string, { cwd }: { cwd: string }) => {
				calls.push({ program, cwd });
				return Promise.resolve({ stdout: '', stderr: '' });
			}
		});

		try {
			await mkdir(packageDir, { recursive: true });
			await writeFile(path.join(packageDir, 'package.json'), '{}');
			await installDependencies({
				id: 'demo(copy)',
				path: appDir,
				jsons: [],
				runners: ['nodejs']
			});

			assert.deepStrictEqual(calls, [
				{ program: 'metacall npm i', cwd: packageDir }
			]);
		} finally {
			Object.assign(command, { exec: originalExec });
			await rm(appsDir, { recursive: true, force: true });
		}
	});
});
