# Band Chord

A browser based shared chord board for rehearsals. A musical director connects a MIDI keyboard; the rest of the room sees the detected chords and recent progression live.

## Run locally on Windows

1. Install Node.js 22 or newer.
2. Double-click `run.bat`. It installs the dependency if needed, starts the server, and opens the app in your browser.
3. Use [http://localhost:3000](http://localhost:3000). Web MIDI requires a supported browser and a secure context; `localhost` is supported.

You can also run `npm install` and then `npm start` from this folder.

## Public hosting from GitHub

GitHub Pages serves static files and cannot run this app's Node/WebSocket backend. The included `render.yaml` describes one full-stack Render Web Service. Connect the GitHub repository to Render as a Blueprint; Render builds `npm ci`, runs `npm start`, checks `/healthz`, and provides an HTTPS `onrender.com` URL. GitHub remains the code repository and each push can deploy automatically.

The Blueprint uses Render's free plan. Free services can sleep when idle and their local filesystem is ephemeral, so a restart or deploy can reset saved room credentials. For uninterrupted sessions and durable rooms, use an always-on service and persistent storage. No public site is live until this project is pushed to a GitHub repository and that repo is connected to Render.

## Android install

The site includes an Android installable web-app manifest, app icons, and an offline cached shell. To install it, serve the site from an HTTPS address, open that address in a compatible Android browser, and choose **Install app** or **Add to Home screen**. Browsers only allow service workers and Web MIDI on secure origins (HTTPS, with localhost as a development exception). A plain `http://<computer-lan-ip>:3000` address can still open the site on a phone, but cannot be installed as a PWA. Room activity still requires the backend to be online.

This workspace does not contain the Android SDK, so it does not currently include a compiled APK. The Android deliverable here is the installable PWA.

The server listens on port 3000 by default. Set the `PORT` environment variable to use another port.

## How to use it

- Create a room with a name, your name, and a password. The creator is the first musical director (MD).
- The creator sees the room name and password in the session and can copy either value. The password is shown only in that creator's active browser session; it is not recoverable after reload or reconnect because the server stores only a password hash.
- Share the room name and password with the band. Each person joins with a unique name.
- The MD selects a MIDI input. Play chord tones together; the app groups held/recent notes, estimates a chord, and publishes the result to the room.
- Other members can request MD. The current MD accepts a request to hand over control.
- Only the MD can publish MIDI chord results or change the chord accuracy setting.
- The current MD can terminate the room for everyone; the app asks for confirmation first.
- Chord detection accuracy sets both the MIDI note grouping window and how strong a note match must be: Low is 20 ms with the most permissive match, Medium is 30 ms, and High is 40 ms with the strictest match. A chord is broadcast immediately after its capture window closes; there is no extra display throttle. The 20–40 ms is local detection time, while each remote member also has normal network and server latency.

## Data and limits

Room names and salted, scrypt-hashed passwords persist in `data/rooms.json`. Live membership and chord history are in memory and reset when the server restarts. Use a password of at least four characters. Chord recognition is a best-effort pitch-class estimate; inversions and complex voicings can be ambiguous.
