![Logo](admin/simple-kiosk.png)

# ioBroker.simple-kiosk

![Number of Installations](https://iobroker.live/badges/simple-kiosk-installed.svg)
![Current version in stable repository](https://iobroker.live/badges/simple-kiosk-stable.svg)
[![NPM Version](https://nodei.co/npm/iobroker.simple-kiosk.svg?style=shields&data=v,u,d&color=orange)](https://www.npmjs.com/package/iobroker.simple-kiosk)
[![Downloads](https://img.shields.io/npm/dm/iobroker.simple-kiosk.svg)](https://www.npmjs.com/package/iobroker.simple-kiosk)

[![COMMUNITY](https://img.shields.io/badge/community%20-ioBroker%20|%20forum-blue.svg)](https://forum.iobroker.net)
[![MAINTAINER](https://img.shields.io/badge/maintainer-skvarel%20@%20inventwo-yellowgreen.svg)](https://github.com/skvarel)
[![AI](https://img.shields.io/badge/ai%20assisted-cursor-blue.svg)](https://github.com/inventwo/ioBroker.simple-kiosk/blob/main/.cursor/iobroker-adapter.mdc)

[![Paypal Donation](https://img.shields.io/badge/paypal-donate%20|%20spenden-green.svg)](https://www.paypal.com/donate/?hosted_button_id=7W6M3TFZ4W9LW)

---

## What this adapter does

The **Simple Kiosk** adapter provides the settings for the Simple Kiosk Android app. The tablet shows ioBroker VIS and starts a clock screensaver after a configurable idle time.

The adapter:

- Detects the enabled `web`, `simple-api` and `vis-2` / `vis` instances
- Builds a LAN VIS URL from the web adapter address and port
- Creates and maintains the kiosk data points in `simple-kiosk.0.*`
- Detects tablets that run the Simple Kiosk app and can give each named tablet its own start page, zoom and screensaver settings

The VIS URL is **not** stored in the APK. After setup, the tablet reads URL, screensaver timeout, hint text and hint color from the adapter data points.

VIS and simple-api should be reachable in the local network without login. The tablet app currently expects HTTP and no authentication.

## Detailed documentation

- 🇺🇸 [Documentation](./docs/en/README.md)
- 🇩🇪 [Dokumentation](./docs/de/README.md)

## Requirements

- Node.js 22 or newer
- Adapter `web`
- Adapter `vis-2` or `vis`
- Adapter `simple-api` without authentication
- Android 8 or newer, tested on Android 12

## Configuration

- **VIS URL**: Leave empty to detect vis-2 or vis automatically. Set a project URL if the tablet should open a specific view.
- **Host override**: Leave empty to use the web bind address or the detected LAN IP.
- **Screensaver timeout**: Idle time in seconds before the screensaver starts (10–3600, default 120).
- **Zoom**: Scales the VIS page on the tablet (50–200, default 100). Use a smaller value if parts of the page are cut off, or a larger value if everything looks too small.
- **Screensaver hint**: Optional text below the clock and date.
- **Hint color**: HEX color for the hint text, default `#FFFFFF`.
- **Tablets**: Tablets appear automatically after the app connects. Leave the name empty to use the default settings above. A name such as `Hall` or `Garden` creates a separate channel for that tablet, including its own zoom.

## Android app

The Simple Kiosk APK is included in this repository:

- [`apk/Simple-Kiosk.apk`](apk/Simple-Kiosk.apk)

The app name on the tablet is **Simple Kiosk**. It registers itself with the adapter and reads either the default data points or the named tablet channel. The older userdata data points remain as a fallback.

### Install the APK

1. Install and start this adapter in ioBroker.
2. Copy [`apk/Simple-Kiosk.apk`](apk/Simple-Kiosk.apk) to the tablet.
3. Open the APK and allow installation from unknown sources.
4. Start **Simple Kiosk** from the home screen.
5. On first start, enter the host from `simple-kiosk.0.host` and the port from `simple-kiosk.0.apiPort`.

The connection can later be changed by tapping seven times in the upper left corner.

### Usage

- The screen stays on.
- After the configured idle time without touch, a black screensaver appears.
- The screensaver shows a large clock, a smaller date below it, and an optional hint.
- The clock slowly moves across the screen.
- A tap ends the screensaver.
- Home button and other apps remain usable.
- Settings come from the adapter data points and are read about every 5 seconds over simple-api.

## Data points

| State | Type | Description |
|-------|------|-------------|
| `simple-kiosk.0.url` | string | VIS address for the tablet |
| `simple-kiosk.0.screensaverTimeout` | number | Screensaver delay in seconds |
| `simple-kiosk.0.zoom` | number | VIS zoom in percent |
| `simple-kiosk.0.hint` | string | Optional screensaver hint |
| `simple-kiosk.0.hintColor` | string | HEX color of the hint text |
| `simple-kiosk.0.host` | string | Detected LAN host |
| `simple-kiosk.0.apiPort` | number | simple-api port |
| `simple-kiosk.0.info.connection` | boolean | `true` when web, simple-api and a LAN host were found |
| `simple-kiosk.0.info.discovered` | string | JSON list of tablet IDs reported by the apps |
| `simple-kiosk.0.register` | string | Last tablet registration payload |
| `simple-kiosk.0.assignments` | string | JSON map of tablet ID to assigned name |
| `simple-kiosk.0.tablets.<id>.url` | string | VIS address for a named tablet |
| `simple-kiosk.0.tablets.<id>.screensaverTimeout` | number | Screensaver delay for a named tablet |
| `simple-kiosk.0.tablets.<id>.zoom` | number | VIS zoom in percent for a named tablet |
| `simple-kiosk.0.tablets.<id>.hint` | string | Screensaver hint for a named tablet |
| `simple-kiosk.0.tablets.<id>.hintColor` | string | Hint color for a named tablet |

## Support

If you like our work and would like to support us, we appreciate any donation.
(This link leads to our PayPal account and is not affiliated with ioBroker.)

[![Donate](img/support.png)](https://www.paypal.com/donate?hosted_button_id=7W6M3TFZ4W9LW)

## Changelog
<!--
	Placeholder for the next version (at the beginning of the line):
	### **WORK IN PROGRESS**
-->
### **WORK IN PROGRESS**
- (skvarel) Modified the English documentation to use the example tablet names Hall and Garden
- (skvarel) Modified admin texts and translations to use language-appropriate example tablet names
- (skvarel) Modified the 0.1.1 news translations
- (skvarel) Translated adapter description, news and object names into all supported languages
- (skvarel) Improved admin translations
- (skvarel) Modified Readme - copyright year

### 0.1.1 (2026-12-27)
- (skvarel) Fixed the invalid state role of `apiPort`
- (skvarel) Added documentation links in `common.docs`
- (skvarel) Fixed tablet channel deletion so history and other custom settings are kept
- (skvarel) Modified the Android app to use English by default and German on German devices

### 0.1.0 (2026-12-24)
- (skvarel) First public release

### 0.0.1
- (skvarel) Initial release

## Older changes
- [CHANGELOG_OLD.md](CHANGELOG_OLD.md)

## License
MIT License

Copyright (c) 2027 skvarel <skvarel@inventwo.com>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
