# Simple Kiosk documentation

This guide is for users who want to show ioBroker VIS on an Android wall tablet and let the tablet switch to a clock screensaver after a period of inactivity.

The adapter and the Android app work together:

- The **adapter** `simple-kiosk` stores the VIS address and screensaver settings in ioBroker.
- The **Simple Kiosk** app on the tablet reads those settings and opens VIS.

The VIS address is **not** stored in the app. After the first connection, you can change the start page and screensaver later in ioBroker without touching the tablet again.

## What you need

- ioBroker with Node.js 22 or newer
- Adapter `web`
- Adapter `vis-2` or `vis`
- Adapter `simple-api`
- An Android tablet with Android 8 or newer

The tablet and ioBroker must be in the same local network.

VIS and simple-api currently need to work **without login** and **without HTTPS**. If authentication or HTTPS is enabled, the app cannot read the settings.

## Recommended installation order

Install the **adapter first**, then the **app**.

1. Make sure `web`, `vis-2` or `vis`, and `simple-api` are installed and running.
2. Install and start the `simple-kiosk` adapter.
3. Read the host and port from the adapter.
4. Install the Simple Kiosk app on the tablet and enter those two values.

You can install the app first, but the tablet cannot load VIS until the adapter is running. The adapter creates the host and port values that you type into the app.

## 1. Prepare ioBroker

1. Open ioBroker Admin.
2. Check that these adapters are installed and started:
   - `web`
   - `vis-2` or `vis`
   - `simple-api`
3. Open the settings of `web` and `simple-api`.
4. Turn **authentication off**.
5. Use **HTTP**, not HTTPS.

If `simple-api` is linked to a `web` instance, the tablet later uses the port of that web instance. Otherwise the default simple-api port is `8087`.

## 2. Install the adapter

1. In ioBroker Admin, open **Adapters**.
2. Search for `simple-kiosk`.
3. Install the adapter and create an instance.
4. New instances are **disabled**. Start `simple-kiosk.0`.

The adapter then:

- Detects the LAN address of ioBroker
- Detects the simple-api port
- Builds a VIS address
- Creates the data points under `simple-kiosk.0.*`

Wait until `simple-kiosk.0.info.connection` is `true`. Then open the objects of `simple-kiosk.0` and note:

- `simple-kiosk.0.host` — the ioBroker address, for example `192.168.1.10`
- `simple-kiosk.0.apiPort` — the port, for example `8087` or `8082`

You will enter these two values on the tablet.

If no host is found, open the instance settings and enter the ioBroker IP address in **Host override**.

## 3. Install the Android app

The app file is [`apk/Simple-Kiosk.apk`](../../apk/Simple-Kiosk.apk). After the adapter is installed, the same file is also in the adapter folder.

1. Copy `Simple-Kiosk.apk` to the tablet.
2. Open the file on the tablet.
3. Allow installation from unknown sources if Android asks for it.
4. Start **Simple Kiosk** from the home screen.
5. On first start, enter:
   - **ioBroker IP or hostname**: the value from `simple-kiosk.0.host`
   - **Simple-API port**: the value from `simple-kiosk.0.apiPort`
6. Tap **Save**.

The tablet then loads VIS. Keep the tablet and ioBroker in the same network.

To change the connection later, tap **seven times** in the upper left corner of the screen.

## 4. Basic adapter settings

Open **Instances**, then the settings of `simple-kiosk.0`.

| Setting | Meaning |
| --- | --- |
| VIS URL | Leave empty to open vis-2 or vis automatically. Enter a full address if the tablet should open a specific VIS view. |
| Host override | Leave empty to use the detected LAN address. Enter an IP if the automatic address is wrong. |
| Screensaver timeout | Seconds without touch before the clock appears. Default: 120. Allowed: 10 to 3600. |
| Zoom | Scales the VIS page. Default: 100. Allowed: 50 to 200. Use a smaller value if parts of the page are cut off. Use a larger value if everything looks too small. |
| Screensaver hint | Optional text under the clock and date. |
| Hint color | Color of that text, for example `#FFFFFF`. |

Save the settings. The tablet reads them about every 5 seconds.

To open a specific VIS project, open that view in a browser, copy the full address and paste it into **VIS URL**.

## 5. Use one or more tablets

Every tablet with the Simple Kiosk app registers itself with the adapter.

1. Start the app on the tablet and wait a few seconds.
2. Open the instance settings of `simple-kiosk.0`.
3. Click **Refresh tablet list**.
4. The tablet appears in the table with its **Tablet ID**.

### All tablets use the same settings

Leave the **Name** field empty. The tablet then uses the default settings at the top of the page.

This is enough if every tablet should show the same VIS page and the same screensaver.

### Each tablet gets its own settings

1. Enter a name such as `Haus` or `Garten`.
2. Set the VIS URL, timeout, zoom, hint and hint color for that row.
3. Save the instance settings.

The adapter then creates a separate channel, for example:

- `simple-kiosk.0.tablets.<tablet-id>.url`
- `simple-kiosk.0.tablets.<tablet-id>.screensaverTimeout`
- `simple-kiosk.0.tablets.<tablet-id>.zoom`
- `simple-kiosk.0.tablets.<tablet-id>.hint`
- `simple-kiosk.0.tablets.<tablet-id>.hintColor`

The named tablet reads those values. Other tablets without a name continue to use the default settings.

Example:

- Tablet in the hallway: name `Haus`, VIS URL of the ground-floor view
- Tablet in the garden: name `Garten`, VIS URL of the garden view

Do not type a Tablet ID yourself. The ID comes from the app. If a tablet is missing, start the app, wait a few seconds and refresh the list.

If you delete the name and save again, that tablet goes back to the default settings. If that tablet channel has history or other custom settings, the adapter keeps the channel instead of deleting it.

## Everyday use

- The screen stays on while the app is open.
- After the configured idle time, a black screensaver with a clock appears.
- The clock moves slowly so the display is protected.
- A tap ends the screensaver.
- The Home button and other apps still work.
- Settings in ioBroker are picked up automatically after a few seconds.

## Data points

| State | Meaning |
| --- | --- |
| `simple-kiosk.0.url` | VIS address used by tablets without their own name |
| `simple-kiosk.0.screensaverTimeout` | Default screensaver delay in seconds |
| `simple-kiosk.0.zoom` | Default VIS zoom in percent |
| `simple-kiosk.0.hint` | Default screensaver hint |
| `simple-kiosk.0.hintColor` | Default hint color |
| `simple-kiosk.0.host` | Address to enter on the tablet |
| `simple-kiosk.0.apiPort` | Port to enter on the tablet |
| `simple-kiosk.0.info.connection` | `true` if web, simple-api and a LAN host were found |
| `simple-kiosk.0.info.discovered` | List of tablets that have contacted the adapter |
| `simple-kiosk.0.register` | Last registration message from a tablet |
| `simple-kiosk.0.assignments` | Which tablet ID has which name |

You can also change the default URL, timeout, zoom, hint and hint color in the objects view. The instance settings are the easier place for beginners.

The zoom works only with the current Simple Kiosk app. After an adapter update, install the new APK on the tablet.

## Troubleshooting

**The tablet list stays empty**

- The adapter instance must be started.
- The app must be open and connected with the correct host and port.
- `simple-api` must be running and reachable from the tablet.
- Click **Refresh tablet list** after the app has been open for a few seconds.

**The tablet shows that VIS is not reachable**

- Check that the tablet is in the same network as ioBroker.
- Check `simple-kiosk.0.url`.
- Check that `web` and `vis-2` or `vis` are running.
- Turn authentication and HTTPS off for `web` and `simple-api`.

**The tablet shows that no VIS address is available yet**

- Start the `simple-kiosk` adapter.
- Check `simple-kiosk.0.info.connection`.
- Check the adapter log for a missing `web` or `simple-api` instance.

**The wrong address is used**

- Enter the correct IP in **Host override**.
- Or enter a full VIS address in **VIS URL**.

**A named tablet still shows the default page**

- Save the instance settings after entering the name.
- Wait about 5 seconds.
- Check that a channel `simple-kiosk.0.tablets.<tablet-id>` exists.

**The connection data on the tablet is wrong**

Tap seven times in the upper left corner and enter host and port again.

**The VIS page is too large or too small**

- Open the instance settings and change **Zoom**.
- For a named tablet, change the zoom in that tablet row.
- Wait about 5 seconds.
- If nothing changes, install the current `Simple-Kiosk.apk` on the tablet.
