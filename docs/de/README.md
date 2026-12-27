# Simple-Kiosk-Dokumentation

Diese Anleitung ist für alle, die ioBroker VIS auf einem Android-Wandtablet anzeigen und nach einer Ruhezeit einen Uhr-Screensaver starten möchten.

Adapter und Android-App arbeiten zusammen:

- Der **Adapter** `simple-kiosk` speichert VIS-Adresse und Screensaver-Einstellungen in ioBroker.
- Die App **Simple Kiosk** auf dem Tablet liest diese Einstellungen und öffnet VIS.

Die VIS-Adresse steht **nicht** in der App. Nach der ersten Verbindung kannst du Startseite und Screensaver später in ioBroker ändern, ohne das Tablet erneut einzurichten.

## Was du brauchst

- ioBroker mit Node.js 22 oder neuer
- Adapter `web`
- Adapter `vis-2` oder `vis`
- Adapter `simple-api`
- Ein Android-Tablet mit Android 8 oder neuer

Tablet und ioBroker müssen im selben lokalen Netz sein.

VIS und simple-api müssen derzeit **ohne Login** und **ohne HTTPS** erreichbar sein. Wenn Anmeldung oder HTTPS aktiv ist, kann die App die Einstellungen nicht lesen.

## Empfohlene Reihenfolge

Installiere zuerst den **Adapter**, danach die **App**.

1. Prüfen, dass `web`, `vis-2` oder `vis` und `simple-api` installiert und gestartet sind.
2. Adapter `simple-kiosk` installieren und starten.
3. Host und Port aus dem Adapter ablesen.
4. App Simple Kiosk auf dem Tablet installieren und diese beiden Werte eintragen.

Du kannst die App auch zuerst installieren. Das Tablet kann VIS aber erst laden, wenn der Adapter läuft. Der Adapter legt Host und Port an, die du in der App einträgst.

## 1. ioBroker vorbereiten

1. ioBroker Admin öffnen.
2. Prüfen, dass diese Adapter installiert und gestartet sind:
   - `web`
   - `vis-2` oder `vis`
   - `simple-api`
3. Die Einstellungen von `web` und `simple-api` öffnen.
4. Die **Anmeldung ausschalten**.
5. **HTTP** verwenden, nicht HTTPS.

Wenn `simple-api` an eine `web`-Instanz gebunden ist, nutzt das Tablet später den Port dieser web-Instanz. Sonst ist der Standardport von simple-api `8087`.

## 2. Adapter installieren

1. In ioBroker Admin **Adapter** öffnen.
2. Nach `simple-kiosk` suchen.
3. Adapter installieren und eine Instanz anlegen.
4. Neue Instanzen sind **ausgeschaltet**. `simple-kiosk.0` starten.

Der Adapter macht dann Folgendes:

- Er erkennt die LAN-Adresse von ioBroker
- Er erkennt den simple-api-Port
- Er baut eine VIS-Adresse
- Er legt die Datenpunkte unter `simple-kiosk.0.*` an

Warte, bis `simple-kiosk.0.info.connection` auf `true` steht. Öffne danach die Objekte von `simple-kiosk.0` und notiere:

- `simple-kiosk.0.host` — die ioBroker-Adresse, zum Beispiel `192.168.1.10`
- `simple-kiosk.0.apiPort` — der Port, zum Beispiel `8087` oder `8082`

Diese beiden Werte trägst du später auf dem Tablet ein.

Wenn kein Host gefunden wird, öffne die Instanzeinstellungen und trage die ioBroker-IP bei **Host überschreiben** ein.

## 3. Android-App installieren

Die App-Datei ist [`apk/Simple-Kiosk.apk`](../../apk/Simple-Kiosk.apk). Nach der Adapter-Installation liegt dieselbe Datei auch im Adapterordner.

1. `Simple-Kiosk.apk` auf das Tablet kopieren.
2. Die Datei auf dem Tablet öffnen.
3. Installation aus unbekannten Quellen erlauben, falls Android danach fragt.
4. **Simple Kiosk** vom Startbildschirm starten.
5. Beim ersten Start eintragen:
   - **ioBroker-IP oder Hostname**: den Wert aus `simple-kiosk.0.host`
   - **Simple-API Port**: den Wert aus `simple-kiosk.0.apiPort`
6. **Speichern** tippen.

Das Tablet lädt danach VIS. Tablet und ioBroker müssen im selben Netz bleiben.

Um die Verbindung später zu ändern, tippe **siebenmal** in die obere linke Ecke des Bildschirms.

## 4. Grundlegende Adapter-Einstellungen

Öffne **Instanzen** und dann die Einstellungen von `simple-kiosk.0`.

| Einstellung | Bedeutung |
| --- | --- |
| VIS-URL | Leer lassen, um vis-2 oder vis automatisch zu öffnen. Eine vollständige Adresse eintragen, wenn das Tablet eine bestimmte VIS-Ansicht öffnen soll. |
| Host überschreiben | Leer lassen, um die erkannte LAN-Adresse zu verwenden. Eine IP eintragen, wenn die automatische Adresse falsch ist. |
| Screensaver-Timeout (Sekunden) | Sekunden ohne Berührung, bis die Uhr erscheint. Standard: 120. Erlaubt: 10 bis 3600. |
| Zoom | Skaliert die VIS-Seite. Standard: 100. Erlaubt: 50 bis 200. Einen kleineren Wert nehmen, wenn Teile der Seite abgeschnitten sind. Einen größeren Wert nehmen, wenn alles zu klein wirkt. |
| Hinweis im Screensaver | Optionaler Text unter Uhrzeit und Datum. |
| Farbe des Hinweises | Farbe dieses Textes, zum Beispiel `#FFFFFF`. |

Einstellungen speichern. Das Tablet liest sie etwa alle 5 Sekunden.

Um ein bestimmtes VIS-Projekt zu öffnen, diese Ansicht im Browser öffnen, die vollständige Adresse kopieren und bei **VIS-URL** einfügen.

## 5. Ein oder mehrere Tablets verwenden

Jedes Tablet mit der Simple-Kiosk-App meldet sich beim Adapter an.

1. App auf dem Tablet starten und einige Sekunden warten.
2. Instanzeinstellungen von `simple-kiosk.0` öffnen.
3. **Tabletliste aktualisieren** anklicken.
4. Das Tablet erscheint in der Tabelle mit seiner **Tablet-ID**.

### Alle Tablets nutzen dieselben Einstellungen

Das Feld **Name** leer lassen. Das Tablet verwendet dann die Standardwerte oben auf der Seite.

Das reicht, wenn alle Tablets dieselbe VIS-Seite und denselben Screensaver zeigen sollen.

### Jedes Tablet bekommt eigene Einstellungen

1. Einen Namen wie `Haus` oder `Garten` eintragen.
2. VIS-URL, Timeout, Zoom, Hinweis und Hinweisfarbe für diese Zeile setzen.
3. Instanzeinstellungen speichern.

Der Adapter legt dann einen eigenen Kanal an, zum Beispiel:

- `simple-kiosk.0.tablets.<tablet-id>.url`
- `simple-kiosk.0.tablets.<tablet-id>.screensaverTimeout`
- `simple-kiosk.0.tablets.<tablet-id>.zoom`
- `simple-kiosk.0.tablets.<tablet-id>.hint`
- `simple-kiosk.0.tablets.<tablet-id>.hintColor`

Das benannte Tablet liest diese Werte. Andere Tablets ohne Namen verwenden weiter die Standardeinstellungen.

Beispiel:

- Tablet im Flur: Name `Haus`, VIS-URL der Erdgeschoss-Ansicht
- Tablet im Garten: Name `Garten`, VIS-URL der Garten-Ansicht

Die Tablet-ID nicht selbst eintippen. Die ID kommt von der App. Wenn ein Tablet fehlt, App starten, einige Sekunden warten und die Liste aktualisieren.

Wenn du den Namen löschst und erneut speicherst, verwendet das Tablet wieder die Standardeinstellungen. Hat dieser Tablet-Kanal Verlauf oder andere individuelle Einstellungen, behält der Adapter den Kanal und löscht ihn nicht.

## Bedienung im Alltag

- Der Bildschirm bleibt an, solange die App geöffnet ist.
- Nach der eingestellten Ruhezeit erscheint ein schwarzer Screensaver mit Uhr.
- Die Uhr wandert langsam, damit das Display geschont wird.
- Ein Tippen beendet den Screensaver.
- Home-Taste und andere Apps bleiben nutzbar.
- Änderungen in ioBroker übernimmt das Tablet nach wenigen Sekunden.

## Datenpunkte

| Datenpunkt | Bedeutung |
| --- | --- |
| `simple-kiosk.0.url` | VIS-Adresse für Tablets ohne eigenen Namen |
| `simple-kiosk.0.screensaverTimeout` | Standard-Wartezeit des Screensavers in Sekunden |
| `simple-kiosk.0.zoom` | Standard-Zoom der VIS-Seite in Prozent |
| `simple-kiosk.0.hint` | Standard-Hinweis im Screensaver |
| `simple-kiosk.0.hintColor` | Standardfarbe des Hinweises |
| `simple-kiosk.0.host` | Adresse, die auf dem Tablet eingetragen wird |
| `simple-kiosk.0.apiPort` | Port, der auf dem Tablet eingetragen wird |
| `simple-kiosk.0.info.connection` | `true`, wenn web, simple-api und ein LAN-Host gefunden wurden |
| `simple-kiosk.0.info.discovered` | Liste der Tablets, die sich beim Adapter gemeldet haben |
| `simple-kiosk.0.register` | Letzte Anmeldenachricht eines Tablets |
| `simple-kiosk.0.assignments` | Welche Tablet-ID welchen Namen hat |

Standard-URL, Timeout, Zoom, Hinweis und Hinweisfarbe kannst du auch in der Objektansicht ändern. Für den Einstieg sind die Instanzeinstellungen einfacher.

Der Zoom wirkt nur mit der aktuellen Simple-Kiosk-App. Nach einem Adapter-Update die neue APK auf dem Tablet installieren.

## Wenn etwas nicht klappt

**Die Tabletliste bleibt leer**

- Die Adapter-Instanz muss gestartet sein.
- Die App muss geöffnet und mit dem richtigen Host und Port verbunden sein.
- `simple-api` muss laufen und vom Tablet erreichbar sein.
- **Tabletliste aktualisieren** anklicken, nachdem die App einige Sekunden geöffnet war.

**Das Tablet meldet, dass VIS nicht erreichbar ist**

- Prüfen, ob das Tablet im selben Netz wie ioBroker ist.
- `simple-kiosk.0.url` prüfen.
- Prüfen, ob `web` und `vis-2` oder `vis` laufen.
- Anmeldung und HTTPS bei `web` und `simple-api` ausschalten.

**Das Tablet meldet, dass noch keine VIS-Adresse vorhanden ist**

- Adapter `simple-kiosk` starten.
- `simple-kiosk.0.info.connection` prüfen.
- Im Adapter-Log nachsehen, ob `web` oder `simple-api` fehlt.

**Es wird die falsche Adresse verwendet**

- Die richtige IP bei **Host überschreiben** eintragen.
- Oder eine vollständige VIS-Adresse bei **VIS-URL** eintragen.

**Ein benanntes Tablet zeigt weiter die Standardseite**

- Nach dem Eintragen des Namens die Instanzeinstellungen speichern.
- Etwa 5 Sekunden warten.
- Prüfen, ob der Kanal `simple-kiosk.0.tablets.<tablet-id>` existiert.

**Die Verbindungsdaten auf dem Tablet sind falsch**

Siebenmal in die obere linke Ecke tippen und Host sowie Port neu eintragen.

**Die VIS-Seite ist zu groß oder zu klein**

- Instanzeinstellungen öffnen und **Zoom** ändern.
- Bei einem benannten Tablet den Zoom in dieser Tablet-Zeile ändern.
- Etwa 5 Sekunden warten.
- Wenn sich nichts ändert, die aktuelle `Simple-Kiosk.apk` auf dem Tablet installieren.
