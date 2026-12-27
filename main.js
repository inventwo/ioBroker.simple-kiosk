'use strict';

/*
 * Created with @iobroker/create-adapter v4.3.0
 */

const utils = require('@iobroker/adapter-core');
const {
	DEFAULT_TIMEOUT,
	DEFAULT_HINT_COLOR,
	DEFAULT_ZOOM,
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
	sanitizeDeviceId,
	parseRegisterValue,
	parseDiscoveredTablets,
	normalizeTabletConfig,
	mergeTabletConfig,
	objectsHaveCustomSettings,
} = require('./lib/kiosk');
const { objectName } = require('./lib/i18n-names');

class SimpleKiosk extends utils.Adapter {
	/**
	 * @param {Partial<utils.AdapterOptions>} [options] - Adapter options
	 */
	constructor(options) {
		super({
			...options,
			name: 'simple-kiosk',
		});
		this.on('ready', this.onReady.bind(this));
		this.on('stateChange', this.onStateChange.bind(this));
		this.on('message', this.onMessage.bind(this));
		this.on('unload', this.onUnload.bind(this));

		this.refreshTimer = undefined;
		this.refreshing = false;
		this.discoveredIds = [];
		this.detectedUrl = '';
		this.keptCustomTablets = new Set();
	}

	/**
	 * Is called when databases are connected and adapter received configuration.
	 */
	async onReady() {
		try {
			await this.ensureStates();
			await this.loadDiscoveredTablets();
			// Array patterns are not prefixed with the instance namespace, so subscribe to all own states.
			this.subscribeStates('*');
			await this.ingestCurrentRegister();
			await this.refreshKioskSettings(true);
			this.scheduleRefresh();
		} catch (error) {
			this.log.error(`Could not start simple-kiosk: ${error.message}`);
			await this.setStateChangedAsync('info.connection', false, true);
		}
	}

	/**
	 * Creates adapter states if they are missing.
	 */
	async ensureStates() {
		await this.ensureNamedObject('info', {
			type: 'channel',
			common: {
				name: objectName('info'),
			},
			native: {},
		});
		await this.ensureNamedObject('info.connection', {
			type: 'state',
			common: {
				name: objectName('info.connection'),
				type: 'boolean',
				role: 'indicator.connected',
				read: true,
				write: false,
				def: false,
			},
			native: {},
		});
		await this.ensureNamedObject('info.discovered', {
			type: 'state',
			common: {
				name: objectName('info.discovered'),
				type: 'string',
				role: 'json',
				read: true,
				write: false,
				def: '[]',
			},
			native: {},
		});
		await this.ensureSettingStates('');
		await this.ensureNamedObject('host', {
			type: 'state',
			common: {
				name: objectName('host'),
				type: 'string',
				role: 'text',
				read: true,
				write: false,
				def: '',
			},
			native: {},
		});
		await this.ensureNamedObject('apiPort', {
			type: 'state',
			common: {
				name: objectName('apiPort'),
				type: 'number',
				role: 'value',
				read: true,
				write: false,
				def: 8087,
			},
			native: {},
		});
		await this.extendObjectAsync('apiPort', {
			common: {
				role: 'value',
			},
		});
		await this.ensureNamedObject('register', {
			type: 'state',
			common: {
				name: objectName('register'),
				type: 'string',
				role: 'text',
				read: true,
				write: true,
				def: '',
			},
			native: {},
		});
		await this.ensureNamedObject('assignments', {
			type: 'state',
			common: {
				name: objectName('assignments'),
				type: 'string',
				role: 'json',
				read: true,
				write: false,
				def: '{}',
			},
			native: {},
		});
		await this.ensureNamedObject('tablets', {
			type: 'folder',
			common: {
				name: objectName('tablets'),
			},
			native: {},
		});
	}

	/**
	 * Creates an object if it is missing and keeps the translated name up to date.
	 *
	 * @param {string} id - Object id
	 * @param {ioBroker.SettableObject} obj - Object definition
	 */
	async ensureNamedObject(id, obj) {
		await this.setObjectNotExistsAsync(id, obj);
		if (!obj.common) {
			return;
		}
		await this.extendObjectAsync(id, {
			common: {
				name: obj.common.name,
			},
		});
	}

	/**
	 * @param {string} prefix - Empty for defaults, otherwise tablets.<id>
	 */
	async ensureSettingStates(prefix) {
		const base = prefix ? `${prefix}.` : '';
		if (prefix) {
			await this.setObjectNotExistsAsync(prefix, {
				type: 'channel',
				common: {
					name: prefix,
				},
				native: {},
			});
		}
		await this.ensureNamedObject(`${base}url`, {
			type: 'state',
			common: {
				name: objectName('url'),
				type: 'string',
				role: 'url',
				read: true,
				write: true,
				def: '',
			},
			native: {},
		});
		await this.ensureNamedObject(`${base}screensaverTimeout`, {
			type: 'state',
			common: {
				name: objectName('screensaverTimeout'),
				type: 'number',
				role: 'level',
				read: true,
				write: true,
				unit: 's',
				min: 10,
				max: 3600,
				def: DEFAULT_TIMEOUT,
			},
			native: {},
		});
		await this.ensureNamedObject(`${base}zoom`, {
			type: 'state',
			common: {
				name: objectName('zoom'),
				type: 'number',
				role: 'level',
				read: true,
				write: true,
				unit: '%',
				min: 50,
				max: 200,
				def: DEFAULT_ZOOM,
			},
			native: {},
		});
		await this.ensureNamedObject(`${base}hint`, {
			type: 'state',
			common: {
				name: objectName('hint'),
				type: 'string',
				role: 'text',
				read: true,
				write: true,
				def: '',
			},
			native: {},
		});
		await this.ensureNamedObject(`${base}hintColor`, {
			type: 'state',
			common: {
				name: objectName('hintColor'),
				type: 'string',
				role: 'level.color.rgb',
				read: true,
				write: true,
				def: DEFAULT_HINT_COLOR,
			},
			native: {},
		});
	}

	/**
	 * Loads previously discovered tablet IDs.
	 */
	async loadDiscoveredTablets() {
		const state = await this.getStateAsync('info.discovered');
		this.discoveredIds = parseDiscoveredTablets(state && state.val);
	}

	/**
	 * Reads the current register state because subscriptions only deliver changes.
	 */
	async ingestCurrentRegister() {
		const state = await this.getStateAsync('register');
		if (state && !isEmptyValue(state.val)) {
			await this.rememberTablet(state.val);
		}
	}

	/**
	 * Reloads discovered tablet IDs from the adapter states.
	 */
	async refreshDiscoveredTablets() {
		await this.loadDiscoveredTablets();
		await this.ingestCurrentRegister();
	}

	/**
	 * Detects local adapters and publishes kiosk settings.
	 *
	 * @param {boolean} applySettings - True on adapter start, false for background refresh
	 */
	async refreshKioskSettings(applySettings) {
		if (this.refreshing) {
			return;
		}
		this.refreshing = true;
		try {
			const web = await this.findEnabledInstance('web');
			if (!web) {
				this.log.error('No enabled web instance found. The kiosk needs the web adapter.');
				await this.setStateChangedAsync('info.connection', false, true);
				return;
			}

			const api = await this.findEnabledInstance('simple-api');
			if (!api) {
				this.log.error(
					'simple-api is missing. Install and start the adapter so the tablet can read the settings.',
				);
				await this.setStateChangedAsync('info.connection', false, true);
				return;
			}

			const webNative = web.native || {};
			const apiNative = api.native || {};
			const host = String(this.config.hostOverride || '').trim() || hostFromBind(webNative.bind) || detectLanIp();
			if (!host) {
				this.log.warn('No LAN IP found. Set a host override in the adapter settings.');
				await this.setStateChangedAsync('info.connection', false, true);
				return;
			}

			const webPort = Number(webNative.port || 8082);
			const webSecure = isTrue(webNative.secure);
			const protocol = webSecure ? 'https' : 'http';
			const visPath = await this.detectVisPath();
			this.detectedUrl = buildVisUrl(protocol, host, webPort, visPath);
			const apiInfo = await this.resolveApi(apiNative, webPort, webSecure);

			await this.publishSettingStates(
				'',
				{
					url: this.config.url,
					screensaverTimeout: this.config.screensaverTimeout,
					zoom: this.config.zoom,
					hint: this.config.hint,
					hintColor: this.config.hintColor,
				},
				applySettings,
			);
			await this.syncTabletChannels(applySettings);
			await this.setStateChangedAsync('host', host, true);
			await this.setStateChangedAsync('apiPort', apiInfo.port, true);

			if (isTrue(webNative.auth)) {
				this.log.warn('web authentication is enabled. The tablet app currently expects VIS without login.');
			}
			if (apiInfo.auth) {
				this.log.warn(
					'simple-api authentication is enabled. The tablet app currently expects access without login.',
				);
			}
			if (apiInfo.secure) {
				this.log.warn('simple-api uses HTTPS. The tablet app currently talks to simple-api over HTTP.');
			}

			await this.setStateChangedAsync('info.connection', true, true);
			this.log.info(`Kiosk ready. URL=${this.detectedUrl} API=${host}:${apiInfo.port}`);
			this.log.info(`Enter ${host} and port ${apiInfo.port} on the tablet during the first start.`);
		} finally {
			this.refreshing = false;
		}
	}

	/**
	 * @param {string} prefix - Empty for defaults, otherwise tablets.<id>
	 * @param {{ url?: unknown, screensaverTimeout?: unknown, zoom?: unknown, hint?: unknown, hintColor?: unknown }} settings - Desired values
	 * @param {boolean} applySettings - True to apply config values
	 */
	async publishSettingStates(prefix, settings, applySettings) {
		const base = prefix ? `${prefix}.` : '';
		let url;
		let timeout;
		let zoom;
		let hint;
		let hintColor;
		if (applySettings) {
			url = await this.resolveUrl(settings.url, `${base}url`);
			timeout = clampTimeout(settings.screensaverTimeout);
			zoom = clampZoom(settings.zoom);
			hint = String(settings.hint || '');
			hintColor = normalizeHintColor(settings.hintColor);
		} else {
			url = await this.resolveUrl('', `${base}url`);
			timeout = clampTimeout((await this.getStateAsync(`${base}screensaverTimeout`))?.val);
			zoom = clampZoom((await this.getStateAsync(`${base}zoom`))?.val);
			hint = String((await this.getStateAsync(`${base}hint`))?.val || '');
			hintColor = normalizeHintColor((await this.getStateAsync(`${base}hintColor`))?.val);
		}

		await this.setStateChangedAsync(`${base}url`, url, true);
		await this.setStateChangedAsync(`${base}screensaverTimeout`, timeout, true);
		await this.setStateChangedAsync(`${base}zoom`, zoom, true);
		await this.setStateChangedAsync(`${base}hint`, hint, true);
		await this.setStateChangedAsync(`${base}hintColor`, hintColor, true);
	}

	/**
	 * Creates or removes named tablet channels and publishes the assignment map.
	 *
	 * @param {boolean} applySettings - True on adapter start
	 */
	async syncTabletChannels(applySettings) {
		const tablets = normalizeTabletConfig(this.config.tablets);
		const named = tablets.filter(tablet => tablet.name);
		const keep = new Set(named.map(tablet => tablet.id));
		const assignments = {};

		for (const tablet of named) {
			const prefix = `tablets.${tablet.id}`;
			await this.ensureSettingStates(prefix);
			await this.extendObjectAsync(prefix, {
				common: {
					name: tablet.name,
				},
				native: {
					id: tablet.id,
				},
			});
			await this.publishSettingStates(prefix, tablet, applySettings);
			assignments[tablet.id] = tablet.name;
		}

		const objects = await this.getAdapterObjectsAsync();
		for (const fullId of Object.keys(objects)) {
			const shortId = fullId.startsWith(`${this.namespace}.`) ? fullId.slice(this.namespace.length + 1) : fullId;
			if (!shortId.startsWith('tablets.') || objects[fullId].type !== 'channel') {
				continue;
			}
			const id = sanitizeDeviceId(shortId.slice('tablets.'.length));
			if (id && !keep.has(id)) {
				if (objectsHaveCustomSettings(objects, fullId)) {
					if (!this.keptCustomTablets.has(id)) {
						this.log.warn(
							`Tablet channel tablets.${id} was kept because it has custom settings such as history.`,
						);
						this.keptCustomTablets.add(id);
					}
					continue;
				}
				this.keptCustomTablets.delete(id);
				await this.delObjectAsync(`tablets.${id}`, { recursive: true });
			}
		}

		await this.setStateChangedAsync('assignments', JSON.stringify(assignments), true);
	}

	/**
	 * @param {unknown} configuredUrl - URL from adapter config
	 * @param {string} stateId - URL state to keep when config is empty
	 * @returns {Promise<string>} URL the tablet should open
	 */
	async resolveUrl(configuredUrl, stateId) {
		const configured = String(configuredUrl || '').trim();
		if (configured) {
			return configured;
		}
		const current = await this.getStateAsync(stateId);
		if (current && !isEmptyValue(current.val) && String(current.val) !== this.detectedUrl) {
			return String(current.val);
		}
		return this.detectedUrl;
	}

	/**
	 * @returns {Promise<string>} VIS path for vis-2 or classic vis
	 */
	async detectVisPath() {
		if (await this.findEnabledInstance('vis-2')) {
			return '/vis-2/';
		}
		if (await this.findEnabledInstance('vis')) {
			return '/vis/';
		}
		this.log.warn('Neither vis-2 nor vis is enabled, using /vis-2/');
		return '/vis-2/';
	}

	/**
	 * @param {string} adapter - Adapter name
	 * @returns {Promise<ioBroker.InstanceObject | null>} First enabled instance
	 */
	async findEnabledInstance(adapter) {
		for (let i = 0; i < 10; i++) {
			const obj = await this.getForeignObjectAsync(`system.adapter.${adapter}.${i}`);
			if (obj && obj.common && obj.common.enabled) {
				return obj;
			}
		}
		return null;
	}

	/**
	 * @param {Record<string, unknown>} apiNative - simple-api native config
	 * @param {number} webPort - web adapter port
	 * @param {boolean} webSecure - web adapter HTTPS flag
	 * @returns {Promise<{ port: number, auth: boolean, secure: boolean }>} Resolved API access
	 */
	async resolveApi(apiNative, webPort, webSecure) {
		if (apiNative && apiNative.webInstance) {
			const web = await this.getForeignObjectAsync(webInstanceId(String(apiNative.webInstance)));
			const native = web && web.native ? web.native : {};
			return resolveApiInfo(apiNative, webPort, webSecure, native);
		}
		return resolveApiInfo(apiNative, webPort, webSecure, null);
	}

	/**
	 * Schedules the next detection pass.
	 */
	scheduleRefresh() {
		this.refreshTimer = this.setTimeout(() => {
			this.refreshTimer = undefined;
			this.refreshKioskSettings(false)
				.catch(error => this.log.error(`Kiosk refresh failed: ${error.message}`))
				.finally(() => this.scheduleRefresh());
		}, 60000);
	}

	/**
	 * Remembers a tablet ID reported by the app.
	 *
	 * @param {unknown} value - Register payload
	 */
	async rememberTablet(value) {
		const id = parseRegisterValue(value);
		if (!id) {
			return;
		}
		if (!this.discoveredIds.includes(id)) {
			this.discoveredIds.push(id);
			await this.setStateChangedAsync('info.discovered', JSON.stringify(this.discoveredIds), true);
			this.log.info(`Tablet discovered: ${id}`);
		}
		await this.setStateChangedAsync('register', String(value || ''), true);
	}

	/**
	 * Is called when adapter shuts down - callback has to be called under any circumstances!
	 *
	 * @param {() => void} callback - Callback function
	 */
	onUnload(callback) {
		try {
			if (this.refreshTimer) {
				this.clearTimeout(this.refreshTimer);
				this.refreshTimer = undefined;
			}
			callback();
		} catch (error) {
			this.log.error(`Error during unloading: ${error.message}`);
			callback();
		}
	}

	/**
	 * Answers admin requests for discovered tablets.
	 *
	 * @param {ioBroker.Message} obj - Message object
	 */
	onMessage(obj) {
		if (!obj || !obj.command) {
			return;
		}
		if (obj.command === 'help') {
			this.sendTo(
				obj.from,
				obj.command,
				{
					getTablets: 'Returns the adapter configuration with discovered tablets merged into native.tablets.',
				},
				obj.callback,
			);
			return;
		}
		if (obj.command === 'getTablets') {
			void this.answerGetTablets(obj);
		}
	}

	/**
	 * Returns discovered tablets for the instance settings.
	 *
	 * @param {ioBroker.Message} obj - Message object
	 */
	async answerGetTablets(obj) {
		try {
			await this.refreshDiscoveredTablets();
			const tablets = mergeTabletConfig(this.config.tablets, this.discoveredIds, {
				url: this.config.url,
				screensaverTimeout: this.config.screensaverTimeout,
				zoom: this.config.zoom,
				hint: this.config.hint,
				hintColor: this.config.hintColor,
			});
			this.sendTo(
				obj.from,
				obj.command,
				{
					native: {
						url: this.config.url || '',
						hostOverride: this.config.hostOverride || '',
						screensaverTimeout: clampTimeout(this.config.screensaverTimeout),
						zoom: clampZoom(this.config.zoom),
						hint: this.config.hint || '',
						hintColor: normalizeHintColor(this.config.hintColor),
						tablets,
					},
				},
				obj.callback,
			);
		} catch (error) {
			this.log.error(`Could not load tablets: ${error.message}`);
			this.sendTo(obj.from, obj.command, { error: error.message }, obj.callback);
		}
	}

	/**
	 * Is called if a subscribed state changes
	 *
	 * @param {string} id - State ID
	 * @param {ioBroker.State | null | undefined} state - State object
	 */
	async onStateChange(id, state) {
		if (!state || state.ack) {
			return;
		}

		const shortId = id.startsWith(`${this.namespace}.`) ? id.slice(this.namespace.length + 1) : id;
		try {
			if (shortId === 'register') {
				await this.rememberTablet(state.val);
				return;
			}

			const parts = shortId.split('.');
			const key = parts[parts.length - 1];
			const prefix = parts.length === 3 && parts[0] === 'tablets' ? `tablets.${parts[1]}.` : '';
			if (parts.length !== 1 && !prefix) {
				return;
			}

			if (key === 'url') {
				await this.setStateChangedAsync(`${prefix}url`, String(state.val || '').trim(), true);
				return;
			}
			if (key === 'screensaverTimeout') {
				await this.setStateChangedAsync(`${prefix}screensaverTimeout`, clampTimeout(state.val), true);
				return;
			}
			if (key === 'zoom') {
				await this.setStateChangedAsync(`${prefix}zoom`, clampZoom(state.val), true);
				return;
			}
			if (key === 'hint') {
				await this.setStateChangedAsync(`${prefix}hint`, String(state.val || ''), true);
				return;
			}
			if (key === 'hintColor') {
				await this.setStateChangedAsync(`${prefix}hintColor`, normalizeHintColor(state.val), true);
			}
		} catch (error) {
			this.log.error(`Could not apply ${shortId}: ${error.message}`);
		}
	}
}

if (require.main !== module) {
	// Export the constructor in compact mode
	/**
	 * @param {Partial<utils.AdapterOptions>} [options] - Adapter options
	 */
	module.exports = options => new SimpleKiosk(options);
} else {
	// otherwise start the instance directly
	new SimpleKiosk();
}
