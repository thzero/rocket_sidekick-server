import LibraryServerConstants from '@thzero/library_server/constants.js';

import Service from '@thzero/library_server/service/index.js';

class AppService extends Service {
	async init(injector) {
		await super.init(injector);

		this._serviceSecurity = this._injector.getService(LibraryServerConstants.InjectorKeys.SERVICE_SECURITY);
	}

	// Whether any of the user's roles grants the permission, e.g. 'parts:public:edit'.
	// The security service's authorizationCheckRoles splits role names on '.' into
	// two parts only, so the three part permission names in
	// rocket_sidekick_common/security/admin.js are checked here directly.
	async _hasPermission(correlationId, user, permission) {
		if (!user || !Array.isArray(user.roles) || !this._serviceSecurity)
			return false;

		for (const role of user.roles) {
			if (await this._serviceSecurity.validate(correlationId, role, null, permission, null))
				return true;
		}

		return false;
	}

	_isDefault(correlationId, user, item) {
		this._enforceNotNull('LocationsService', '_isDefault', user, 'user', correlationId);
		if (!item)
			return false;

		return item.isDefault === true;
	}

	// A missing item is not owned by anyone. Callers that allow creating a new
	// item check for its absence themselves; the repository write then refuses
	// an id that already belongs to someone else.
	_isOwner(correlationId, user, item) {
		this._enforceNotNull('LocationsService', '_isOwner', user, 'user', correlationId);
		if (!item)
			return false;

		return item.ownerId === user.id;
	}

	_isPublic(correlationId, user, item) {
		this._enforceNotNull('LocationsService', '_isPublic', user, 'user', correlationId);
		if (!item)
			return false;

		return item.public === true;
	}

	_securityErrorResponse(correlationId, clazz, method) {
		// TODO: SECURITY
		return this._error(clazz, method, null, null, null, null, correlationId);
	}
}

export default AppService;
