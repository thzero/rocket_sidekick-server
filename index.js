// import IdGenerator from '@thzero/library_id_nanoid';

import AppConstants from './constants.js';
import AppSharedConstants from 'rocket_sidekick_common/constants.js';

import AdminPlugin from './boot/plugins/admin/admin.js';
import NewsAdminPlugin from './boot/plugins/admin/news.js';
import UsersAdminPlugin from './boot/plugins/admin/users.js';

import ApiPlugin from './boot/plugins/fastify/api.js';
import NewsApiPlugin from './boot/plugins/fastify/news.js';
import UsersApiPlugin from './boot/plugins/fastify/users.js';

import BootMain from '@thzero/library_server_fastify/boot/index.js';

import usageMetricsRepository from '@thzero/library_server_repository_mongo/usageMetrics.js';

import pinoLoggerService from '@thzero/library_server_logger_pino';

class AppBootMain extends BootMain {
	// _initIdGenerator() {
	// 	return IdGenerator;
	// }

	_initIdGeneratorAlphabet() {
		return AppSharedConstants.IdGenerator.alphabet;
	}

	// _initIdGeneratorLengthLong() {
	// 	return AppSharedConstants.IdGenerator.lengthLong;
	// }

	// _initIdGeneratorLengthShort() {
	// 	return AppSharedConstants.IdGenerator.lengthShort;
	// }

	// The library hard-codes origin '*'. This applies config app.cors.origin
	// (env CORS_ORIGIN): '*', one origin, or a comma separated list. Auth is a
	// bearer header, never a cookie, so credentials are not needed.
	_initCors(options) {
		const origin = String(this._appConfig.get('cors.origin', '*') ?? '*').trim();
		const origins = origin.split(',').map(l => l.trim()).filter(l => l);
		options.origin = ((origins.length === 0) || origins.includes('*')) ? '*' : origins;
		options.credentials = false;
		return options;
	}

	_initRepositoriesUsageMetrics() {
		return new usageMetricsRepository();
	}

	_initServicesLoggers() {
		this._registerServicesLogger(AppConstants.InjectorKeys.SERVICE_LOGGER_PINO, new pinoLoggerService());
	}
}

(async function() {
	await (new AppBootMain()).start(ApiPlugin, NewsApiPlugin, UsersApiPlugin, AdminPlugin, NewsAdminPlugin, UsersAdminPlugin);
})();
