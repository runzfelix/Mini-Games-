# Neon Arena

Fullscreen 1v1-Arcade mit Twitch-Lobby, persistenten Spielerprofilen und Admin-Konsole.

## Lokal

Node.js **22.13 bis 24.x** verwenden. Render wird in der Anleitung auf Node 24 festgelegt.

```sh
npm install
cp .env.example .env
npm start
```

In `.env` mindestens ein starkes `ADMIN_TOKEN` und ein zufälliges `SETTINGS_ENCRYPTION_KEY` setzen. Das Twitch-Konto und die Musikliste können anschließend in der Admin-Konsole eingetragen werden. Die App ist unter `http://localhost:3000` erreichbar.

Spielerprofile werden ohne Passwort als lokale Arena-Identität angelegt. Ein zufälliges, gehasht gespeichertes Sitzungstoken bindet das Profil an den Browser; Name, Elo, Siege, Punkte und Spielstatistiken bleiben in der konfigurierten LibSQL-Datenbank erhalten. Für dauerhafte Cloud-Speicherung `TURSO_DATABASE_URL` und `TURSO_AUTH_TOKEN` in `.env` eintragen. Ohne `TURSO_DATABASE_URL` nutzt der Server lokal `./data/arena.db`. Das Sitzungstoken nicht aus dem Browser-Speicher löschen, wenn das Profil weiterverwendet werden soll.

## Render

Für eine vollständige, für Anfänger geeignete Render-Anleitung siehe
[RENDER-ANLEITUNG.txt](./RENDER-ANLEITUNG.txt).

Die Kurzfassung der exakten technischen Einstellungen:

- **Runtime:** Node `24.22.1`
- **Root Directory:** leer
- **Build Command:** `npm ci`
- **Start Command:** `npm start`
- **Health Check:** `/healthz`
- **Datenbankvariablen:** `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` (Turso-Datenbank)
- **Pflicht-Umgebungsvariablen:** `ADMIN_TOKEN`, `SETTINGS_ENCRYPTION_KEY`
- **Nach dem ersten Deploy:** `PUBLIC_URL=https://DEINE-RENDER-URL`
- **Nicht setzen:** `PORT` (Render setzt den Port automatisch)

Die Turso-Datenbank enthält Profile und Spielstatistiken. Twitch-OAuth wird AES-256-GCM-verschlüsselt gespeichert; dafür muss `SETTINGS_ENCRYPTION_KEY` stabil und geheim bleiben. Für dauerhafte Cloud-Speicherung müssen `TURSO_DATABASE_URL` und `TURSO_AUTH_TOKEN` als Render-Umgebungsvariablen gesetzt sein. Ohne Datenbank-URL verwendet der Server die lokale Datei `./data/arena.db`, die auf Render nicht dauerhaft ist. Twitch-Variablen (`TWITCH_CHANNEL` und `TWITCH_OAUTH`) sind optional, wenn die Daten stattdessen im verschlüsselten Admin-Menü eingetragen werden.

Im Admin-Menü einen Twitch-Kanal und ein OAuth-Token im Format `oauth:…` eintragen. Das Token wird dem Browser nach dem Speichern nicht zurückgegeben. Mit **LIVE STARTEN** wird der Link zur aktuellen Lobby im Chat gepostet; am Matchende rotiert die Lobby. `!bot` oder **BOT HINZUFÜGEN** setzt einen Bot als Gegner in die wartende Lobby. Der Lobby-Ersteller wählt FIRST TO 1–20 und startet anschließend das Match.

YouTube-Video- und Playlist-Links können im Admin-Menü als Musikrotation gespeichert werden. Zuschauer können im Twitch-Chat mit `!sr <YouTube-Video-Link>` einen einzelnen Titel anfragen. Gültige Titel werden direkt zur Playlist hinzugefügt; doppelte Titel werden nicht erneut eingetragen, pro Nutzer gilt ein Cooldown von 10 Sekunden. Ist der Player im Stream-Browser bereits geöffnet, wechselt er zum angefragten Titel. Zum Start muss der Player einmal geöffnet werden, da Browser Audio-Autoplay ohne Nutzerinteraktion blockieren. Auf dem iPad bei Bedarf im YouTube-Player auf ▶ tippen. Nur Inhalte mit passenden Streaming-Rechten verwenden.

## Neon Studio

Das browserbasierte Studio ist unter `/studio.html` verfügbar. Es bietet Pausen- und Bildschirm-Szenen, Bildschirmfreigabe, Mikrofon-/Bildschirmton-Mix, lokale Musikdateien, YouTube-Video-/Playlist-Player, lokale WebM-Aufnahmen und direkte Twitch-Ausgabe mit 720p/30-FPS-Encoding. Für YouTube-Ton im Twitch-Stream den Studio-Tab teilen und Tab-Audio aktivieren; auf dem iPad funktioniert das nur, wenn iPadOS den Ton im Freigabedialog anbietet. Das Studio unterstützt für Live-Streams WebM und MP4 (Safari/iPad). Der Browser sendet den Szenenmix an den App-Server; FFmpeg codiert ihn für Twitch um. Der Server benötigt FFmpeg (`FFMPEG_PATH`, falls nicht unter `ffmpeg` auf PATH).

Zum Livegehen im Studio das `ADMIN_TOKEN` und den Twitch-Stream-Key eingeben. Der Stream-Key wird mit `SETTINGS_ENCRYPTION_KEY` verschlüsselt in der Datenbank gespeichert, nie an den Browser zurückgegeben und kann auch serverseitig über `TWITCH_STREAM_KEY` gesetzt werden. Der Twitch-OAuth-Token für Chat ist davon getrennt. Bildschirm- und Mikrofonzugriff brauchen HTTPS (oder `localhost`) und die jeweilige Browserfreigabe. Bildschirmton hängt davon ab, ob der Browser ihn im Freigabedialog anbietet und du ihn auswählst.

Render Native Runtime enthält FFmpeg. In einem Codespace kann es mit `sudo apt-get update && sudo apt-get install -y ffmpeg` installiert werden; bei anderen Hosts muss FFmpeg ebenfalls separat verfügbar sein. Die erreichbare Qualität hängt zusätzlich von Browser, Netzwerk und verfügbarer Server-CPU ab.

## Entwicklung / Tests

```sh
npm test
```

`public/games/game01.js` bis `game50.js` enthalten jeweils eigene Zustände, Schrittregeln und Bot-Entscheidungen. Die gemeinsame `engine.js` stellt nur sichere Eingabe-/Physik-Helfer bereit; die Module implementieren unter anderem Puck- und Ballphysik, Projektiltreffer, Timingfenster, Ausweich- und Balanceaufgaben, Sequenz-/Gedächtnisregeln sowie eigenständige Brett- und Kampfregeln. Der Canvas zeichnet die jeweiligen Spielobjekte aus dem übertragenen Zustand; Match-Lobby und Rundenauswertung verwenden weiterhin `createState(round)`, `step(state, inputs, dt)` und `progress`.
