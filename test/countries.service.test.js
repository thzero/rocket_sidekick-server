import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fake, logger } from './helpers.js';

import CountriesService from '../service/countries.js';

function create(get) {
	const repository = fake();
	const service = new CountriesService();
	service._logger = logger;
	service._repositoryCountries = repository;
	if (get)
		service._get = get;
	return { repository, service };
}

describe('CountriesService.sync', () => {
	it('saves the countries and their states', async () => {
		const { repository, service } = create(async () => JSON.stringify([
			{ name: 'Canada', iso3: 'CAN', iso2: 'CA', numeric_code: '124', extra: 'x', states: [ { name: 'Ontario', state_code: 'ON', extra: 'x' } ] },
			{ name: 'Nauru', iso3: 'NRU', iso2: 'NR', numeric_code: '520' }
		]));
		const response = await service.sync('test', {});
		assert.equal(response.success, true);
		assert.deepEqual(repository.calls.sync[0][1], [
			{ name: 'Canada', iso3: 'CAN', iso2: 'CA', numeric_code: '124', states: [ { name: 'Ontario', state_code: 'ON' } ] },
			{ name: 'Nauru', iso3: 'NRU', iso2: 'NR', numeric_code: '520', states: [] }
		]);
	});

	it('fails without saving when the download fails', async () => {
		const { repository, service } = create(async () => { throw new Error('offline'); });
		assert.equal((await service.sync('test', {})).success, false);
		assert.equal(repository.calls.sync, undefined);
	});

	it('fails without saving on data that is not a list', async () => {
		const { repository, service } = create(async () => '{"countries":[]}');
		assert.equal((await service.sync('test', {})).success, false);
		assert.equal(repository.calls.sync, undefined);
	});
});

describe('CountriesService._get', () => {
	// Before, a failed request had no error listener, so it crashed the process.
	it('rejects when the connection fails', async () => {
		const { service } = create();
		await assert.rejects(service._get('test', 'https://127.0.0.1:1/'));
	});
});
