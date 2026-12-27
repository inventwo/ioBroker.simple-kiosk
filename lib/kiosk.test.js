'use strict';

const assert = require('node:assert/strict');
const {
	hostFromBind,
	detectLanIp,
	clampTimeout,
	clampZoom,
	normalizeHintColor,
	buildVisUrl,
	resolveApiInfo,
	webInstanceId,
	isTrue,
	isEmptyValue,
	sanitizeDeviceId,
	objectsHaveCustomSettings,
	parseRegisterValue,
	parseDiscoveredTablets,
	normalizeTabletConfig,
	mergeTabletConfig,
} = require('./kiosk');

describe('kiosk helpers', () => {
	it('ignores wildcard bind addresses', () => {
		assert.equal(hostFromBind('0.0.0.0'), '');
		assert.equal(hostFromBind('::'), '');
		assert.equal(hostFromBind('192.168.1.10'), '192.168.1.10');
	});

	it('prefers private LAN addresses', () => {
		const ip = detectLanIp({
			eth0: [
				{ address: '8.8.8.8', family: 'IPv4', internal: false },
				{ address: '192.168.10.20', family: 'IPv4', internal: false },
			],
			lo: [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
		});
		assert.equal(ip, '192.168.10.20');
	});

	it('clamps the screensaver timeout', () => {
		assert.equal(clampTimeout(5), 10);
		assert.equal(clampTimeout(120), 120);
		assert.equal(clampTimeout(4000), 3600);
		assert.equal(clampTimeout('abc'), 120);
	});

	it('clamps the zoom factor', () => {
		assert.equal(clampZoom(20), 50);
		assert.equal(clampZoom(100), 100);
		assert.equal(clampZoom(250), 200);
		assert.equal(clampZoom('abc'), 100);
		assert.equal(clampZoom(undefined), 100);
		assert.equal(clampZoom(null), 100);
		assert.equal(clampZoom(''), 100);
	});

	it('normalizes hint colors', () => {
		assert.equal(normalizeHintColor('#ff0000'), '#FF0000');
		assert.equal(normalizeHintColor('blue'), '#FFFFFF');
	});

	it('builds the VIS URL', () => {
		assert.equal(buildVisUrl('http', '192.168.1.5', 8082, '/vis-2/'), 'http://192.168.1.5:8082/vis-2/');
	});

	it('resolves simple-api through a linked web instance', () => {
		const info = resolveApiInfo({ webInstance: 'web.0' }, 8082, false, {
			port: 8083,
			auth: true,
			secure: false,
		});
		assert.deepEqual(info, { port: 8083, auth: true, secure: false });
		assert.equal(webInstanceId('web.0'), 'system.adapter.web.0');
	});

	it('treats common flags and empty values', () => {
		assert.equal(isTrue('true'), true);
		assert.equal(isEmptyValue(''), true);
		assert.equal(isEmptyValue(0), false);
	});

	it('sanitizes tablet IDs and register payloads', () => {
		assert.equal(sanitizeDeviceId('ab.cd:12'), 'ab_cd_12');
		assert.equal(parseRegisterValue('tablet-1|171000'), 'tablet-1');
		assert.deepEqual(parseDiscoveredTablets('["a","a","b"]'), ['a', 'b']);
	});

	it('merges discovered tablets into the config list', () => {
		const merged = mergeTabletConfig(
			[
				{
					id: 'one',
					name: 'Haus',
					url: 'http://haus',
					screensaverTimeout: 90,
					zoom: 120,
					hint: 'Hi',
					hintColor: '#ff0000',
				},
			],
			['one', 'two'],
			{ url: '', screensaverTimeout: 120, zoom: 100, hint: '', hintColor: '#FFFFFF' },
		);
		assert.equal(merged.length, 2);
		assert.equal(merged[0].name, 'Haus');
		assert.equal(merged[0].zoom, 120);
		assert.equal(merged[0].hintColor, '#FF0000');
		assert.equal(merged[1].id, 'two');
		assert.equal(merged[1].name, '');
		assert.equal(merged[1].zoom, 100);
		assert.equal(normalizeTabletConfig([{ id: 'one' }, { id: 'one' }]).length, 1);
	});

	it('detects custom settings on a tablet channel and its states', () => {
		assert.equal(
			objectsHaveCustomSettings(
				{
					'simple-kiosk.0.tablets.one': { common: {} },
					'simple-kiosk.0.tablets.one.url': { common: { custom: {} } },
				},
				'simple-kiosk.0.tablets.one',
			),
			false,
		);
		assert.equal(
			objectsHaveCustomSettings(
				{
					'simple-kiosk.0.tablets.one': { common: {} },
					'simple-kiosk.0.tablets.one.url': {
						common: { custom: { history: { enabled: true } } },
					},
				},
				'simple-kiosk.0.tablets.one',
			),
			true,
		);
		assert.equal(
			objectsHaveCustomSettings(
				{
					'simple-kiosk.0.tablets.two.url': {
						common: { custom: { history: { enabled: true } } },
					},
				},
				'simple-kiosk.0.tablets.one',
			),
			false,
		);
	});
});
