'use strict';

const assert = require('node:assert/strict');
const { LANGS, OBJECT_NAMES, objectName } = require('./i18n-names');

describe('translated object names', () => {
	it('provides every supported language for each object', () => {
		for (const [id, name] of Object.entries(OBJECT_NAMES)) {
			assert.deepEqual(Object.keys(name).sort(), [...LANGS].sort(), id);
			for (const lang of LANGS) {
				assert.equal(typeof name[lang], 'string');
				assert.ok(name[lang].trim(), `${id}.${lang}`);
			}
		}
	});

	it('returns a copy of the translated name', () => {
		const name = objectName('url');
		assert.equal(name.en, 'VIS URL');
		assert.equal(name.de, 'VIS-URL');
		name.en = 'changed';
		assert.equal(objectName('url').en, 'VIS URL');
	});
});
