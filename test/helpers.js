import '@thzero/library_common/utility/string.js';

import LibraryCommonServiceConstants from '@thzero/library_common_service/constants.js';

import Response from '@thzero/library_common/response/index.js';

import JoiValidationService from '../service/validation/joi/index.js';

// Swallows everything the services log, so test output stays readable.
export const logger = {
	debug() {},
	error() {},
	exception() {},
	info() {},
	isDebugEnabled() { return false; },
	warn() {},
	warn2() {}
};

export const validation = new JoiValidationService();
validation._logger = logger;

export function injector(services) {
	const map = {
		[LibraryCommonServiceConstants.InjectorKeys.SERVICE_CONFIG]: {},
		[LibraryCommonServiceConstants.InjectorKeys.SERVICE_LOGGER]: logger,
		[LibraryCommonServiceConstants.InjectorKeys.SERVICE_VALIDATION]: validation,
		...services
	};
	return {
		getService(key) {
			return map[key] ?? null;
		}
	};
}

// A fake whose methods record every call and answer with the given handler,
// or with an empty success when there is none.
export function fake(handlers = {}) {
	const calls = {};
	return new Proxy({ calls }, {
		get(target, name) {
			if (name in target)
				return target[name];
			return async (...args) => {
				(calls[name] ??= []).push(args);
				const handler = handlers[name];
				return handler ? handler(...args) : Response.success(args[0]);
			};
		}
	});
}

export const success = (results) => Response.success('test', results);
export const failure = () => Response.error('test', 'test', 'failed', null, null, null, 'test');

export const user = { id: 'user-0123456789abcdefghij' };
