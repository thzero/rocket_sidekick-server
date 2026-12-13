import LibraryMomentUtility from '@thzero/library_common/utility/moment.js';

import MongoRepository from '@thzero/library_server_repository_mongo/index.js';

class AppMongoRepository extends MongoRepository {
	// Saves a user's document, scoped to its owner.
	// - No document with this id: it is inserted, owned by userId.
	// - A document owned by userId: it is replaced, keeping its created fields.
	// - A document owned by someone else: refused, unless options.allowOtherOwner
	//   is set (the service has checked an admin permission), and then the
	//   original owner is kept.
	// The library's _update replaces by id alone with upsert off, so it neither
	// checks the owner nor inserts a new document.
	//
	// options.protectedFlags: boolean fields the caller may not set, such as
	// 'promoted' or 'public' on a shared catalog item. Each keeps its stored value,
	// or is false on a new document. See _protectFlags.
	async _updateOwned(correlationId, collection, userId, value, options) {
		const protectedFlags = (options && Array.isArray(options.protectedFlags)) ? options.protectedFlags : [];

		const projection = { _id: 0, ownerId: 1, createdTimestamp: 1, createdUserId: 1 };
		for (const flag of protectedFlags)
			projection[flag] = 1;

		delete value._id;

		const existing = await collection.findOne({ id: value.id }, { projection: projection });
		for (const flag of protectedFlags)
			value[flag] = (existing && (existing[flag] !== undefined)) ? existing[flag] : false;

		if (!existing) {
			value.ownerId = userId;
			return await this._create(correlationId, collection, userId, value);
		}

		if ((existing.ownerId !== userId) && !(options && options.allowOtherOwner))
			return this._error('AppMongoRepository', '_updateOwned', 'Not the owner.', null, null, null, correlationId);

		const response = this._initResponse(correlationId);

		value.ownerId = existing.ownerId;
		value.createdTimestamp = existing.createdTimestamp;
		value.createdUserId = existing.createdUserId;
		value.updatedTimestamp = LibraryMomentUtility.getTimestamp();
		value.updatedUserId = userId;

		const results = await collection.replaceOne({ id: value.id, ownerId: existing.ownerId }, value, { upsert: false });
		if (!results || (results.matchedCount === 0))
			return this._error('AppMongoRepository', '_updateOwned', 'Not updated.', null, null, null, correlationId);

		response.results = value;
		return response;
	}

	// Options for _updateOwned that protect the given flags, unless the service
	// has checked the caller may change them (options.privileged). Protection is
	// the default, so a caller that passes no options cannot set them.
	_protectFlags(options, flags) {
		return { ...(options ?? {}), protectedFlags: (options && options.privileged) ? [] : flags };
	}

	// A $lookup pipeline stage that only joins documents owned by the same user as
	// the document doing the join, or public ones. A user can put any id into
	// their own document's references (rocketId, locationId, a stage's itemId),
	// so without this the join would hand them someone else's private record.
	// The $lookup must declare let: { parentOwnerId: '$ownerId' }.
	_lookupMatchOwnerOrPublic() {
		return {
			$match: {
				$expr: {
					$or: [
						{ $eq: [ '$ownerId', '$$parentOwnerId' ] },
						{ $eq: [ '$public', true ] }
					]
				}
			}
		};
	}

	// The same rule for a query that loads referenced documents directly.
	_matchOwnerOrPublic(ownerId) {
		return {
			$or: [
				{ 'ownerId': ownerId },
				{ 'public': true }
			]
		};
	}

	async _getCollectionByName(correlationId, collectionName) {
		return await this._getCollectionFromConfig(correlationId, this._collectionsConfig.getCollectionByName(correlationId, collectionName));
	}

	async _getCollectionChecklists(correlationId) {
		return await this._getCollectionFromConfig(correlationId, this._collectionsConfig.getCollectionChecklists(correlationId));
	}

	async _getCollectionContent(correlationId) {
		return await this._getCollectionFromConfig(correlationId, this._collectionsConfig.getCollectionContent(correlationId));
	}

	async _getCollectionCountries(correlationId) {
		return await this._getCollectionFromConfig(correlationId, this._collectionsConfig.getCollectionCountries(correlationId));
	}

	async _getCollectionInventory(correlationId) {
		return await this._getCollectionFromConfig(correlationId, this._collectionsConfig.getCollectionInventory(correlationId));
	}

	async _getCollectionLaunches(correlationId) {
		return await this._getCollectionFromConfig(correlationId, this._collectionsConfig.getCollectionLaunches(correlationId));
	}

	async _getCollectionLocations(correlationId) {
		return await this._getCollectionFromConfig(correlationId, this._collectionsConfig.getCollectionLocations(correlationId));
	}

	async _getCollectionManufacturers(correlationId) {
		return await this._getCollectionFromConfig(correlationId, this._collectionsConfig.getCollectionManufacturers(correlationId));
	}

	async _getCollectionParts(correlationId) {
		return await this._getCollectionFromConfig(correlationId, this._collectionsConfig.getCollectionParts(correlationId));
	}

	async _getCollectionRockets(correlationId) {
		return await this._getCollectionFromConfig(correlationId, this._collectionsConfig.getCollectionRockets(correlationId));
	}

	async _getCollectionRocketSetups(correlationId) {
		return await this._getCollectionFromConfig(correlationId, this._collectionsConfig.getCollectionRocketSetups(correlationId));
	}

	async _getCollectionUsageMetricsMeasurements(correlationId) {
		return await this._getCollectionFromConfig(correlationId, this._collectionsConfig.getCollectionUsageMetricsMeasurements(correlationId));
	}

	async _getCollectionUsers(correlationId) {
		return await this._getCollectionFromConfig(correlationId, this._collectionsConfig.getCollectionUsers(correlationId));
	}

	_searchFilterText(correlationId, query, name, index) {
		const filterText = super._searchFilterText(correlationId, query, name, index);
		if (filterText)
			return filterText;

		index = index ?? 'default';
		name = !String.isNullOrEmpty(name) ? name : 'searchName';

		if ('atlas' !== (this._searchFilterTextType ?? '').toLowerCase())
			return null;

		query = !String.isNullOrEmpty(query) ? query : '';
		query = query.replace(/[^\w\s\']|_/g, '').replace(/\s+/g, ' ');

		return {
			$search: {
				index: index,
				wildcard: {
					query: query + '*' , 
					path: name, 
					allowAnalyzedField: true
				}
			}
		};
	}

	async _refreshSearchName(correlationId, collection) {
		const session = await this._transactionInit(correlationId, await this._getClient(correlationId));
		try {
			await this._transactionStart(correlationId, session);

			const response = this._initResponse(correlationId);
			const queryA = [
				{ $match: { 'deleted': { $ne: true } } }
			];
	
			let results = await this._aggregate(correlationId, collection, queryA);
			results = await results.toArray();
			if (results.length <= 0)
				return this._successResponse(results[0], correlationId);

			for (const result of results) {
				result.searchName = this._createEdgeNGrams(correlationId, result.name);
				// await this._update(correlationId, collection, result.ownerId, result.id, result);
				await collection.replaceOne({id: result.id}, result, {upsert: true});
			}

			await this._transactionCommit(correlationId, session);
			return response;
		}
		catch (err) {
			return await this._transactionAbort(correlationId, session, null, err, 'AppMongoRepository', '_refreshSearchName');
		}
		finally {
			await this._transactionEnd(correlationId, session);
		}
	}
	
	_createEdgeNGrams(correlationId, str) {
		if (!str || str.length <= 3)
			return str;

		str = str.replace(/[^\w\s\']|_/g, '').replace(/\s+/g, ' ');

		const minGram = 3
		const maxGram = str.length
		
		return str.split(' ').reduce((ngrams, token) => {
			if (token.length > minGram) {   
				for (let i = minGram; i <= maxGram && i <= token.length; ++i)
					ngrams = [...ngrams, token.substr(0, i)]
			} else
				ngrams = [...ngrams, token]
			return ngrams;
		}, []).join(' ');
	}
}

export default AppMongoRepository;
