'use strict';

const os = require('node:os');

const DEFAULT_TIMEOUT = 120;
const DEFAULT_HINT_COLOR = '#FFFFFF';
const DEFAULT_ZOOM = 100;
const MIN_TIMEOUT = 10;
const MAX_TIMEOUT = 3600;
const MIN_ZOOM = 50;
const MAX_ZOOM = 200;

/**
 * @param {unknown} value - Raw value from adapter config or a datapoint
 * @returns {boolean} True for common truthy ioBroker flags
 */
function isTrue(value) {
	return value === true || value === 'true' || value === 1 || value === '1';
}

/**
 * @param {unknown} value - State or config value
 * @returns {boolean} True when the value should be treated as missing
 */
function isEmptyValue(value) {
	return value === null || value === undefined || value === '';
}

/**
 * @param {unknown} bind - web adapter bind address
 * @returns {string} Usable host or empty string
 */
function hostFromBind(bind) {
	if (!bind || bind === '0.0.0.0' || bind === '::' || bind === '::0') {
		return '';
	}
	return String(bind);
}

/**
 * @param {Record<string, Array<{ address?: string, family?: string | number, internal?: boolean }> | undefined>} [networkInterfaces] - Optional interfaces for tests
 * @returns {string} Preferred LAN IPv4 address
 */
function detectLanIp(networkInterfaces) {
	const nets = networkInterfaces || os.networkInterfaces();
	const found = [];
	for (const name of Object.keys(nets)) {
		for (const info of nets[name] || []) {
			const family = String(info.family);
			if ((family === 'IPv4' || family === '4') && !info.internal && info.address) {
				found.push(info.address);
			}
		}
	}
	const preferred = found.find(
		ip => ip.startsWith('192.168.') || ip.startsWith('10.') || /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip),
	);
	return preferred || found[0] || '';
}

/**
 * @param {unknown} value - Timeout in seconds
 * @returns {number} Timeout clamped to 10..3600
 */
function clampTimeout(value) {
	const numeric = Math.round(Number(value));
	if (!Number.isFinite(numeric)) {
		return DEFAULT_TIMEOUT;
	}
	return Math.min(MAX_TIMEOUT, Math.max(MIN_TIMEOUT, numeric));
}

/**
 * @param {unknown} value - Zoom factor in percent
 * @returns {number} Zoom clamped to 50..200
 */
function clampZoom(value) {
	if (isEmptyValue(value)) {
		return DEFAULT_ZOOM;
	}
	const numeric = Math.round(Number(value));
	if (!Number.isFinite(numeric)) {
		return DEFAULT_ZOOM;
	}
	return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, numeric));
}

/**
 * @param {unknown} value - HEX color
 * @returns {string} Normalized #RGB or #RRGGBB color
 */
function normalizeHintColor(value) {
	const raw = String(value || '').trim();
	if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw)) {
		return raw.toUpperCase();
	}
	return DEFAULT_HINT_COLOR;
}

/**
 * @param {string} protocol - http or https
 * @param {string} host - LAN host
 * @param {number} port - web adapter port
 * @param {string} visPath - /vis-2/ or /vis/
 * @returns {string} Absolute VIS URL
 */
function buildVisUrl(protocol, host, port, visPath) {
	return `${protocol}://${host}:${port}${visPath}`;
}

/**
 * @param {Record<string, unknown>} apiNative - simple-api native config
 * @param {number} webPort - Fallback web port
 * @param {boolean} webSecure - Whether the web adapter uses HTTPS
 * @param {{ port?: unknown, auth?: unknown, secure?: unknown } | null} [webNative] - Linked web instance
 * @returns {{ port: number, auth: boolean, secure: boolean }} Resolved simple-api access
 */
function resolveApiInfo(apiNative, webPort, webSecure, webNative) {
	if (apiNative && apiNative.webInstance) {
		const native = webNative || {};
		return {
			port: Number(native.port || webPort),
			auth: isTrue(native.auth),
			secure: isTrue(native.secure) || webSecure,
		};
	}
	return {
		port: Number((apiNative && apiNative.port) || 8087),
		auth: isTrue(apiNative && apiNative.auth),
		secure: isTrue(apiNative && apiNative.secure),
	};
}

/**
 * @param {string} webInstance - simple-api webInstance value
 * @returns {string} Full system.adapter id
 */
function webInstanceId(webInstance) {
	const value = String(webInstance || '');
	return value.indexOf('system.adapter.') === 0 ? value : `system.adapter.${value}`;
}

/**
 * @param {unknown} custom - common.custom of an ioBroker object
 * @returns {boolean} True when history or other custom settings exist
 */
function hasCustomSettings(custom) {
	return Boolean(custom && typeof custom === 'object' && !Array.isArray(custom) && Object.keys(custom).length > 0);
}

/**
 * @param {Record<string, { common?: { custom?: unknown } }> | null | undefined} objects - Adapter objects
 * @param {string} prefix - Full object ID of a channel or state
 * @returns {boolean} True when the object or one of its children has custom settings
 */
function objectsHaveCustomSettings(objects, prefix) {
	if (!objects || !prefix) {
		return false;
	}
	for (const [id, obj] of Object.entries(objects)) {
		if (
			(id === prefix || id.startsWith(`${prefix}.`)) &&
			hasCustomSettings(obj && obj.common && obj.common.custom)
		) {
			return true;
		}
	}
	return false;
}

/**
 * @param {unknown} value - Raw tablet ID from the app
 * @returns {string} Stable object ID fragment
 */
function sanitizeDeviceId(value) {
	return String(value || '')
		.trim()
		.replace(/[^A-Za-z0-9-_]/g, '_')
		.slice(0, 64);
}

/**
 * @param {unknown} value - User assigned tablet name
 * @returns {string} Trimmed display name
 */
function sanitizeTabletName(value) {
	return String(value || '')
		.trim()
		.replace(/\s+/g, ' ')
		.slice(0, 32);
}

/**
 * @param {unknown} value - Register payload from the tablet
 * @returns {string} Device ID or empty string
 */
function parseRegisterValue(value) {
	const raw = String(value || '').trim();
	if (!raw) {
		return '';
	}
	const id = raw.split('|')[0];
	return sanitizeDeviceId(id);
}

/**
 * @param {unknown} value - JSON list of discovered tablet IDs
 * @returns {string[]} Unique device IDs
 */
function parseDiscoveredTablets(value) {
	try {
		const parsed = JSON.parse(String(value || '[]'));
		if (!Array.isArray(parsed)) {
			return [];
		}
		return [...new Set(parsed.map(sanitizeDeviceId).filter(Boolean))];
	} catch {
		return [];
	}
}

/**
 * @param {unknown} tablets - Configured tablet rows
 * @returns {Array<{ id: string, name: string, url: string, screensaverTimeout: number, zoom: number, hint: string, hintColor: string }>} Normalized tablet rows
 */
function normalizeTabletConfig(tablets) {
	if (!Array.isArray(tablets)) {
		return [];
	}
	const seen = new Set();
	const rows = [];
	for (const tablet of tablets) {
		const id = sanitizeDeviceId(tablet && tablet.id);
		if (!id || seen.has(id)) {
			continue;
		}
		seen.add(id);
		rows.push({
			id,
			name: sanitizeTabletName(tablet && tablet.name),
			url: String((tablet && tablet.url) || '').trim(),
			screensaverTimeout: clampTimeout(tablet && tablet.screensaverTimeout),
			zoom: clampZoom(tablet && tablet.zoom),
			hint: String((tablet && tablet.hint) || ''),
			hintColor: normalizeHintColor(tablet && tablet.hintColor),
		});
	}
	return rows;
}

/**
 * @param {Array<{ id: string, name: string, url: string, screensaverTimeout: number, zoom: number, hint: string, hintColor: string }>} configured - Saved tablet rows
 * @param {string[]} discoveredIds - Tablet IDs reported by the apps
 * @param {{ url?: string, screensaverTimeout?: unknown, zoom?: unknown, hint?: string, hintColor?: unknown }} defaults - Fallback settings
 * @returns {Array<{ id: string, name: string, url: string, screensaverTimeout: number, zoom: number, hint: string, hintColor: string }>} Merged tablet rows
 */
function mergeTabletConfig(configured, discoveredIds, defaults) {
	const rows = normalizeTabletConfig(configured);
	const known = new Set(rows.map(row => row.id));
	for (const id of discoveredIds.map(sanitizeDeviceId).filter(Boolean)) {
		if (known.has(id)) {
			continue;
		}
		known.add(id);
		rows.push({
			id,
			name: '',
			url: String((defaults && defaults.url) || '').trim(),
			screensaverTimeout: clampTimeout(defaults && defaults.screensaverTimeout),
			zoom: clampZoom(defaults && defaults.zoom),
			hint: String((defaults && defaults.hint) || ''),
			hintColor: normalizeHintColor(defaults && defaults.hintColor),
		});
	}
	return rows;
}

module.exports = {
	DEFAULT_TIMEOUT,
	DEFAULT_HINT_COLOR,
	DEFAULT_ZOOM,
	MIN_TIMEOUT,
	MAX_TIMEOUT,
	MIN_ZOOM,
	MAX_ZOOM,
	isTrue,
	isEmptyValue,
	hostFromBind,
	detectLanIp,
	clampTimeout,
	clampZoom,
	normalizeHintColor,
	buildVisUrl,
	resolveApiInfo,
	webInstanceId,
	hasCustomSettings,
	objectsHaveCustomSettings,
	sanitizeDeviceId,
	sanitizeTabletName,
	parseRegisterValue,
	parseDiscoveredTablets,
	normalizeTabletConfig,
	mergeTabletConfig,
};
