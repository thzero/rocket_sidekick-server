import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fake, logger, success, validation } from './helpers.js';

import AppUtilityService from '../service/utility.js';

const hour = 1000 * 60 * 60;

// init() also scans node_modules for open source notices, so the service is
// wired by hand instead.
function create(handlers = {}) {
	const repository = fake({
		contentListing: () => success({
			info: [
				{ id: 'about', enabled: true, markup: true, title: 'About' },
				{ id: 'hidden', enabled: false },
				{ id: 'plain', enabled: true, title: 'Plain' }
			],
			links: [ { id: 'link', enabled: true } ],
			tools: null
		}),
		contentListingLocaleTitlesDescriptions: () => success([
			{ id: 'info.about', title: 'Acerca de', description: 'es', locales: [ 'ES' ] },
			{ id: 'info.about', title: 'About Us', description: 'en', locales: [ 'en' ] }
		]),
		contentMarkup: (correlationId, contentId, locale) => success({ contentId, locale, markup: '# Hello' }),
		...handlers
	});
	const pubSub = fake();
	const service = new AppUtilityService();
	service._logger = logger;
	service._serviceValidation = validation;
	service._repositoryContent = repository;
	service._servicePubSub = pubSub;
	return { pubSub, repository, service };
}

describe('AppUtilityService._contentListingFilter', () => {
	const { service } = create();
	const now = Date.now();

	it('drops disabled items', () => {
		assert.equal(service._contentListingFilter({ enabled: false }, now), false);
	});

	it('keeps enabled items with no dates', () => {
		assert.equal(service._contentListingFilter({ enabled: true }, now), true);
	});

	it('drops items not yet published', () => {
		assert.equal(service._contentListingFilter({ enabled: true, publishedEffDt: now + hour }, now), false);
	});

	it('keeps items already published', () => {
		assert.equal(service._contentListingFilter({ enabled: true, publishedEffDt: now - hour }, now), true);
	});

	it('keeps items whose end date is still ahead', () => {
		assert.equal(service._contentListingFilter({ enabled: true, publishedEndDt: now + hour }, now), true);
	});

	it('drops items whose end date has passed', () => {
		assert.equal(service._contentListingFilter({ enabled: true, publishedEndDt: now - hour }, now), false);
	});
});

describe('AppUtilityService.contentListing', () => {
	it('filters the listing and applies the requested locale', async () => {
		const { service } = create();
		const response = await service.contentListing('test', { locale: 'es' });
		assert.equal(response.success, true);
		assert.deepEqual(response.results.info.map(l => l.id), [ 'about', 'plain' ]);
		assert.equal(response.results.info[0].title, 'Acerca de');
		assert.equal(response.results.info[1].title, 'Plain');
		assert.deepEqual(response.results.links.map(l => l.id), [ 'link' ]);
		assert.deepEqual(response.results.tools, []);
	});

	it('falls back to the default locale', async () => {
		const { service } = create();
		const response = await service.contentListing('test', { locale: 'fr' });
		assert.equal(response.results.info[0].title, 'About Us');
	});

	it('uses the default locale when none is given', async () => {
		const { service } = create();
		const response = await service.contentListing('test', {});
		assert.equal(response.results.info[0].title, 'About Us');
	});

	it('serves a locale from the cache on the second call', async () => {
		const { repository, service } = create();
		await service.contentListing('test', { locale: 'es' });
		await service.contentListing('test', { locale: 'es' });
		await service.contentListing('test', { locale: 'en' });
		assert.equal(repository.calls.contentListing.length, 1);
		assert.equal(repository.calls.contentListingLocaleTitlesDescriptions.length, 1);
	});

	it('keeps each locale separate', async () => {
		const { service } = create();
		const es = await service.contentListing('test', { locale: 'es' });
		const en = await service.contentListing('test', { locale: 'en' });
		assert.equal(es.results.info[0].title, 'Acerca de');
		assert.equal(en.results.info[0].title, 'About Us');
	});

	it('rejects an invalid locale', async () => {
		const { repository, service } = create();
		assert.equal((await service.contentListing('test', { locale: 'x' })).success, false);
		assert.equal(repository.calls.contentListing, undefined);
	});

	// Anyone may ask for any locale, so each made up one must not add a cache entry.
	it('caches an unknown locale under the default locale', async () => {
		const { service } = create();
		for (const locale of [ 'fr', 'zz', 'qq-qq', 'EN' ])
			await service.contentListing('test', { locale });
		assert.deepEqual(Object.keys(service._cacheContentListingLocales), [ 'en' ]);
	});

	it('uses the trimmed locale, not the raw one, as the cache key', async () => {
		const { service } = create();
		const response = await service.contentListing('test', { locale: ' es' + ' '.repeat(1000) });
		assert.equal(response.results.info[0].title, 'Acerca de');
		assert.deepEqual(Object.keys(service._cacheContentListingLocales), [ 'es' ]);
	});
});

describe('AppUtilityService.contentMarkup', () => {
	it('retrieves the markup with the default locale as fallback', async () => {
		const { repository, service } = create();
		const response = await service.contentMarkup('test', { contentId: 'info.about', locale: 'es' });
		assert.equal(response.success, true);
		assert.equal(response.results.markup, '# Hello');
		assert.deepEqual(repository.calls.contentMarkup, [ [ 'test', 'info.about', 'es', 'en' ] ]);
	});

	it('returns the same markup from the compressed cache', async () => {
		const { repository, service } = create();
		const first = await service.contentMarkup('test', { contentId: 'info.about', locale: 'es' });
		const second = await service.contentMarkup('test', { contentId: 'info.about', locale: 'es' });
		assert.deepEqual(second.results, first.results);
		assert.equal(repository.calls.contentMarkup.length, 1);
	});

	it('caches each content id and locale separately', async () => {
		const { repository, service } = create();
		await service.contentMarkup('test', { contentId: 'info.about', locale: 'es' });
		await service.contentMarkup('test', { contentId: 'info.about', locale: 'en' });
		await service.contentMarkup('test', { contentId: 'tools.calc', locale: 'en' });
		assert.equal(repository.calls.contentMarkup.length, 3);
	});

	it('does not cache missing markup', async () => {
		const { repository, service } = create({ contentMarkup: () => success(null) });
		await service.contentMarkup('test', { contentId: 'info.none' });
		await service.contentMarkup('test', { contentId: 'info.none' });
		assert.equal(repository.calls.contentMarkup.length, 2);
	});

	it('caches markup for an unknown locale under the default locale', async () => {
		const { repository, service } = create();
		for (const locale of [ 'fr', 'zz', 'qq-qq' ])
			await service.contentMarkup('test', { contentId: 'info.about', locale });
		assert.deepEqual(Object.keys(service._cacheContentMarkup), [ 'info.abouten' ]);
		assert.deepEqual(repository.calls.contentMarkup, [ [ 'test', 'info.about', 'en', 'en' ] ]);
	});

	it('rejects an invalid content id', async () => {
		const { repository, service } = create();
		assert.equal((await service.contentMarkup('test', { contentId: '../secret' })).success, false);
		assert.equal(repository.calls.contentMarkup, undefined);
	});
});

describe('AppUtilityService.contentReset', () => {
	it('publishes a contentReset', async () => {
		const { pubSub, service } = create();
		await service.contentReset('test', {});
		assert.deepEqual(pubSub.calls.send, [ [ 'test', 'contentReset' ] ]);
	});

	it('clears every content cache', async () => {
		const { repository, service } = create();
		await service.contentListing('test', { locale: 'en' });
		await service.contentMarkup('test', { contentId: 'info.about' });

		const response = await service.contentResetPerform('test', { type: 'contentReset' });
		assert.equal(response.success, true);

		await service.contentListing('test', { locale: 'en' });
		await service.contentMarkup('test', { contentId: 'info.about' });
		assert.equal(repository.calls.contentListing.length, 2);
		assert.equal(repository.calls.contentListingLocaleTitlesDescriptions.length, 2);
		assert.equal(repository.calls.contentMarkup.length, 2);
	});
});

describe('AppUtilityService._openSource', () => {
	it('lists the server packages', () => {
		const { service } = create();
		const list = [];
		service._openSource('test', list);
		assert.ok(list.length > 0);
		for (const item of list) {
			assert.equal(item.category, 'server');
			assert.ok(item.name && item.url && item.licenseName && item.licenseUrl, item.name);
		}
	});
});
