import AppConstants from '../constants.js';
import LibraryServerConstants from '@thzero/library_server/constants.js';

import AppService from './index.js';

class LaunchesService extends AppService {
	constructor() {
		super();

		this._repositoryLaunches = null;
		
		this._serviceChecklists = null;
		this._serviceUsers = null;
	}

	async init(injector) {
		await super.init(injector);

		this._repositoryLaunches = this._injector.getService(AppConstants.InjectorKeys.REPOSITORY_LAUNCHES);
		
		this._serviceChecklists = this._injector.getService(AppConstants.InjectorKeys.SERVICE_CHECKLISTS);
		this._serviceUsers = this._injector.getService(LibraryServerConstants.InjectorKeys.SERVICE_USERS);
	}

	async delete(correlationId, user, id) {
		this._enforceNotNull('LaunchesService', 'delete', user, 'user', correlationId);

		try {
			const validationResponsUser = this._validateUser(correlationId, user);
			if (this._hasFailed(validationResponsUser))
				return validationResponsUser;
			
			const validationResponse = this._serviceValidation.check(correlationId, this._serviceValidation.launchId, id);
			if (this._hasFailed(validationResponse))
				return validationResponse;

			const responseLookup = await this._repositoryLaunches.retrieveSecurity(correlationId, user.id, id);
			if (this._hasFailed(responseLookup))
				return responseLookup;

			// SECURITY: Check is the owner
			if (!this._isOwner(correlationId, user, responseLookup.results))
				return this._securityErrorResponse(correlationId, 'LaunchesService', 'delete');

			// // See if its used in a checklist
			// const checklistResponse = await this._serviceChecklists.hasLaunch(correlationId, user, id);
			// if (this._hasFailed(checklistResponse))
			// 	return checklistResponse;
	
			return await this._repositoryLaunches.delete(correlationId, user.id, id);
		}
		catch (err) {
			return this._error('LaunchesService', 'delete', null, err, null, null, correlationId);
		}
	}

	async hasLocation(correlationId, user, id) {
		this._enforceNotNull('LaunchesService', 'hasLocation', user, 'user', correlationId);

		try {
			const validationResponsUser = this._validateUser(correlationId, user);
			if (this._hasFailed(validationResponsUser))
				return validationResponsUser;
			
			const validationResponse = this._serviceValidation.check(correlationId, this._serviceValidation.locationId, id);
			if (this._hasFailed(validationResponse))
				return validationResponse;

			return await this._repositoryLaunches.hasLocation(correlationId, user.id, id);
		}
		catch (err) {
			return this._error('LaunchesService', 'hasLocation', null, err, null, null, correlationId);
		}
	}

	async hasRocket(correlationId, user, id) {
		this._enforceNotNull('LaunchesService', 'hasRocket', user, 'user', correlationId);

		try {
			const validationResponsUser = this._validateUser(correlationId, user);
			if (this._hasFailed(validationResponsUser))
				return validationResponsUser;
			
			const validationResponse = this._serviceValidation.check(correlationId, this._serviceValidation.rocketId, id);
			if (this._hasFailed(validationResponse))
				return validationResponse;

			return await this._repositoryLaunches.hasRocket(correlationId, user.id, id);
		}
		catch (err) {
			return this._error('LaunchesService', 'hasRocket', null, err, null, null, correlationId);
		}
	}

	async hasRocketSetup(correlationId, user, id) {
		this._enforceNotNull('LaunchesService', 'hasRocketSetup', user, 'user', correlationId);

		try {
			const validationResponsUser = this._validateUser(correlationId, user);
			if (this._hasFailed(validationResponsUser))
				return validationResponsUser;
			
			const validationResponse = this._serviceValidation.check(correlationId, this._serviceValidation.rocketSetupId, id);
			if (this._hasFailed(validationResponse))
				return validationResponse;

			return await this._repositoryLaunches.hasRocket(correlationId, user.id, id);
		}
		catch (err) {
			return this._error('LaunchesService', 'hasRocketSetup', null, err, null, null, correlationId);
		}
	}

	async refreshSearchName(correlationId) {
		return await this._repositoryLaunches.refreshSearchName(correlationId);
	}

	async retrieve(correlationId, user, id) {
		this._enforceNotNull('LaunchesService', 'retrieve', user, 'user', correlationId);

		try {
			const validationResponsUser = this._validateUser(correlationId, user);
			if (this._hasFailed(validationResponsUser))
				return validationResponsUser;
			
			const validationResponse = this._serviceValidation.check(correlationId, this._serviceValidation.launchId, id);
			if (this._hasFailed(validationResponse))
				return validationResponse;
	
			return await this._repositoryLaunches.retrieve(correlationId, user.id, id);
		}
		catch (err) {
			return this._error('LaunchesService', 'retrieve', null, err, null, null, correlationId);
		}
	}

	async retrieveGallery(correlationId, id) {
		try {
			const validationResponse = this._serviceValidation.check(correlationId, this._serviceValidation.launchId, id);
			if (this._hasFailed(validationResponse))
				return validationResponse;
	
			const response =  await this._repositoryLaunches.retrieveGallery(correlationId, id);
			if (this._hasFailed(response))
				return response;

			const responseUser =  await this._serviceUsers.fetch(correlationId, response.results.ownerId);
			if (this._hasFailed(responseUser))
				return responseUser;

			let userName = responseUser.results.settings && responseUser.results.settings.gamerTagDisplay ? responseUser.results.settings.gamerTagDisplay : null;
			if (!userName)
				userName = responseUser.results.settings && responseUser.results.settings.gamerTag ? responseUser.results.settings.gamerTag : null;
			if (!userName)
				userName = responseUser.results.external && responseUser.results.external.name ? responseUser.results.external.name : '******';

			response.results.owner = {
				name: userName,
				gamerTag: responseUser.results.settings ? responseUser.results.settings.gamerTag : null
			};
	
			return response;
		}
		catch (err) {
			return this._error('LaunchesService', 'retrieveGallery', null, err, null, null, correlationId);
		}
	}

	async search(correlationId, user, params) {
		this._enforceNotNull('LaunchesService', 'search', user, 'user', correlationId);
		
		try {
			const validationResponsUser = this._validateUser(correlationId, user);
			if (this._hasFailed(validationResponsUser))
				return validationResponsUser;
			
			const validationResponse = this._serviceValidation.check(correlationId, this._serviceValidation.launchesParams, params);
			if (this._hasFailed(validationResponse))
				return validationResponse;
	
			return await this._repositoryLaunches.search(correlationId, user.id, params);
		}
		catch (err) {
			return this._error('LaunchesService', 'search', null, err, null, null, correlationId);
		}
	}

	async searchGallery(correlationId, params) {
		try {
			const validationResponse = this._serviceValidation.check(correlationId, this._serviceValidation.launchesParams, params);
			if (this._hasFailed(validationResponse))
				return validationResponse;

			if (params && params.gamerTag) {
				const responseGamerTag = await this._serviceUsers.fetchByGamerTag(correlationId, params.gamerTag);
				if (this._hasFailed(responseGamerTag))
					return responseGamerTag;
				params.userId = responseGamerTag.results.id;
			}
	
			return await this._repositoryLaunches.searchGallery(correlationId, params);
		}
		catch (err) {
			return this._error('LaunchesService', 'searchGallery', null, err, null, null, correlationId);
		}
	}

	async update(correlationId, user, launchUpdate) {
		try {
			const validationResponsUser = this._validateUser(correlationId, user);
			if (this._hasFailed(validationResponsUser))
				return validationResponsUser;

			if (launchUpdate) {
				delete launchUpdate.location;
				delete launchUpdate.rocket;
				delete launchUpdate.rocketSetup;
			}
			
			const validationChecklistResponse = this._serviceValidation.check(correlationId, this._serviceValidation.launches, launchUpdate);
			if (this._hasFailed(validationChecklistResponse))
				return validationChecklistResponse;
	
			const fetchRespositoryResponse = await this._repositoryLaunches.retrieve(correlationId, user.id, launchUpdate.id);
			if (this._hasFailed(fetchRespositoryResponse))
				return fetchRespositoryResponse;

			// SECURITY: Check is the owner
			if (fetchRespositoryResponse.results && !this._isOwner(correlationId, user, fetchRespositoryResponse.results))
				return this._securityErrorResponse(correlationId, 'LaunchesService', 'update');
	
			const launch = fetchRespositoryResponse.results;
			if (launch) {
				const validResponse = this._checkUpdatedTimestamp(correlationId, launch, launchUpdate, 'launch');
				if (this._hasFailed(validResponse))
					return validResponse;
			}
			
			// Only admins may promote a launch to the front page gallery.
			const options = { privileged: await this._hasPermission(correlationId, user, 'admin') };
			return await this._repositoryLaunches.update(correlationId, user.id, launchUpdate, options);
		}
		catch (err) {
			return this._error('LaunchesService', 'update', null, err, null, null, correlationId);
		}
	}
}

export default LaunchesService;
