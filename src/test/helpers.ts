import { Response } from 'express';

export interface Spy<Args extends unknown[], Ret> {
	fn: (...args: Args) => Ret;
	calls: Args[];
	reset: () => void;
}

export function createSpy<Args extends unknown[], Ret = void>(
	impl?: (...args: Args) => Ret
): Spy<Args, Ret> {
	const calls: Args[] = [];
	const fn = (...args: Args): Ret => {
		calls.push(args);
		return (impl ? impl(...args) : undefined) as Ret;
	};
	return {
		fn,
		calls,
		reset: () => {
			calls.length = 0;
		}
	};
}

export function stubMethod<T, K extends keyof T>(
	target: T,
	key: K,
	replacement: T[K]
): () => void {
	const descriptor = Object.getOwnPropertyDescriptor(target, key);
	const hadOwn = Object.prototype.hasOwnProperty.call(target, key);
	const original = target[key];

	Object.defineProperty(target, key, {
		configurable: true,
		writable: true,
		value: replacement
	});

	return () => {
		if (hadOwn && descriptor) {
			Object.defineProperty(target, key, descriptor);
		} else {
			delete (target as Record<PropertyKey, unknown>)[key];
			if (!hadOwn && original !== undefined) {
				target[key] = original;
			}
		}
	};
}

export function createMockResponse(onDone?: () => void): {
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
