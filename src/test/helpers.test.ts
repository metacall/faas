import { strict as assert } from 'assert';
import { createMockResponse, createSpy, stubMethod } from './helpers';

describe('Test Infrastructure: Stubbing and Spy Helpers', function () {
	it('records calls and resets cleanly with createSpy', () => {
		const spy = createSpy((a: number, b: number) => a + b);
		assert.strictEqual(spy.fn(2, 3), 5);
		assert.deepStrictEqual(spy.calls, [[2, 3]]);
		spy.reset();
		assert.deepStrictEqual(spy.calls, []);
	});

	it('stubs and restores object methods safely', () => {
		const originalCwd = process.cwd;
		const spy = createSpy(() => '/stubbed/dir');
		const restore = stubMethod(process, 'cwd', spy.fn);

		try {
			assert.strictEqual(process.cwd(), '/stubbed/dir');
			assert.strictEqual(spy.calls.length, 1);
		} finally {
			restore();
		}

		assert.strictEqual(process.cwd, originalCwd);
	});

	it('captures status and JSON body via createMockResponse', () => {
		let done = false;
		const { res, getStatus, getBody } = createMockResponse(() => {
			done = true;
		});
		res.status(201).json({ ok: true });
		assert.strictEqual(done, true);
		assert.strictEqual(getStatus(), 201);
		assert.deepStrictEqual(getBody(), { ok: true });
	});
});
