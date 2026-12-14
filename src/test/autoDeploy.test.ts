import { strict as assert } from 'assert';
import { mkdtemp, mkdir, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import path from 'path';
import { Applications, Resource } from '../app';
import { autoDeployApps } from '../utils/autoDeploy';
import deploy = require('../utils/deploy');

describe('autoDeployApps', function () {
	it('should preserve equals signs in environment values on restart', async () => {
		const appsDir = await mkdtemp(path.join(tmpdir(), 'faas-auto-deploy-'));
		const id = path.basename(appsDir);
		const appDir = path.join(appsDir, id);
		const originalDeployProcess = deploy.deployProcess;
		let receivedEnv: Record<string, string> | undefined;

		Object.assign(deploy, {
			deployProcess: (
				_resource: Resource,
				env: Record<string, string>
			) => {
				receivedEnv = env;
				return Promise.resolve();
			}
		});

		try {
			await mkdir(appDir);
			await writeFile(
				path.join(appDir, '.env'),
				'TOKEN=dGVzdA==\nEMPTY=\nMODE=local\n'
			);
			await autoDeployApps(appsDir);

			assert.ok(receivedEnv);
			assert.strictEqual(receivedEnv['EMPTY'], '');
			assert.strictEqual(receivedEnv['MODE'], 'local');
			assert.strictEqual(receivedEnv['TOKEN'], 'dGVzdA==');
		} finally {
			Object.assign(deploy, { deployProcess: originalDeployProcess });
			delete Applications[id];
			await rm(appsDir, { recursive: true, force: true });
		}
	});
});
