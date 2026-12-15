import { strict as assert } from 'assert';
import { execFile as syncExecFile } from 'child_process';
import { NextFunction, Request, Response } from 'express';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { promisify } from 'util';
import { pathToFileURL } from 'url';
import {
	repositoryBranchList,
	repositoryFileList
} from '../controller/repository';
import AppError from '../utils/appError';

const execFile = promisify(syncExecFile);

function createMockResponse(onDone?: () => void): {
	res: Response;
	getStatus: () => number | undefined;
	getBody: () => unknown;
} {
	let statusCode: number | undefined;
	let responseBody: unknown;
	const res = {
		status(code: number) {
			statusCode = code;
			return this;
		},
		json(body: unknown) {
			responseBody = body;
			if (onDone) onDone();
			return this;
		},
		send(body?: unknown) {
			responseBody = body;
			if (onDone) onDone();
			return this;
		}
	} as unknown as Response;

	return {
		res,
		getStatus: () => statusCode,
		getBody: () => responseBody
	};
}

describe('Security: Repository Controller execFile Usage', function () {
	let tempDir: string;
	let repoDir: string;
	let repoUrl: string;

	before(async () => {
		tempDir = mkdtempSync(join(tmpdir(), 'faas-repo-test-'));
		repoDir = join(tempDir, 'sample-repo');
		repoUrl = pathToFileURL(repoDir).href;
		await execFile('git', ['init', '-b', 'main', repoDir]);
		await execFile('git', [
			'-C',
			repoDir,
			'config',
			'user.email',
			'test@example.com'
		]);
		await execFile('git', [
			'-C',
			repoDir,
			'config',
			'user.name',
			'Test User'
		]);
		writeFileSync(join(repoDir, 'hello.txt'), 'hello\n');
		await execFile('git', ['-C', repoDir, 'add', 'hello.txt']);
		await execFile('git', ['-C', repoDir, 'commit', '-m', 'init']);
	});

	after(() => {
		if (tempDir && existsSync(tempDir)) {
			rmSync(tempDir, { recursive: true, force: true });
		}
	});

	it('lists branches from a local git repository without shell execution', async () => {
		let nextErr: unknown;
		let mockRes: ReturnType<typeof createMockResponse> | undefined;
		const req = { body: { url: repoUrl } } as unknown as Request;

		await new Promise<void>(resolve => {
			mockRes = createMockResponse(resolve);
			repositoryBranchList(req, mockRes.res, ((err?: unknown) => {
				nextErr = err;
				resolve();
			}) as NextFunction);
		});

		assert.strictEqual(nextErr, undefined);
		assert.strictEqual(mockRes?.getStatus(), 200);
		assert.deepStrictEqual(mockRes?.getBody(), { branches: ['main'] });
	});

	it('lists files from a branch without shell execution', async () => {
		let nextErr: unknown;
		let mockRes: ReturnType<typeof createMockResponse> | undefined;
		const req = {
			body: { url: repoUrl, branch: 'main' }
		} as unknown as Request;

		await new Promise<void>(resolve => {
			mockRes = createMockResponse(resolve);
			repositoryFileList(req, mockRes.res, ((err?: unknown) => {
				nextErr = err;
				resolve();
			}) as NextFunction);
		});

		assert.strictEqual(nextErr, undefined);
		assert.strictEqual(mockRes?.getStatus(), 200);
		assert.deepStrictEqual(mockRes?.getBody(), { files: ['hello.txt'] });
	});

	it('does not execute shell metacharacters in url', async () => {
		const marker = join(tempDir, 'injected.txt');
		const { res } = createMockResponse();
		let nextErr: unknown;
		const req = {
			body: { url: `${repoUrl}; echo pwned > ${marker}` }
		} as unknown as Request;

		await new Promise<void>(resolve => {
			repositoryBranchList(req, res, ((err?: unknown) => {
				nextErr = err;
				resolve();
			}) as NextFunction);
		});

		assert.strictEqual(existsSync(marker), false);
		assert.ok(nextErr instanceof AppError);
		assert.strictEqual(nextErr.statusCode, 500);
	});
});
