# The coin cabinet

An interactive album of a coin collection: plain HTML, CSS and JavaScript, no build step.

- `coins.js` is the catalogue, one record per coin. The comment at the top explains the fields.
- `prices.js` holds each coin's condition and its market price by condition, with sources and the date they were checked. Its top comment explains how to refresh it.
- `coins/<id>-obv.webp` and `coins/<id>-rev.webp` are the front and back, 640 × 640 with a transparent background.
- `app.js` draws the tray, the 3D coin, the timeline, the quiz and the add-a-coin form.

To view it locally, run `python3 -m http.server` in this folder and open http://localhost:8000.

Notes, confirmed dates and coins added from the page are saved only when it runs as a claude.ai artifact. Opened anywhere else, the cabinet is read-only.
