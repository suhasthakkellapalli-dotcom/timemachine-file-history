# TimeMachine · File history

Place files in the Tracked folder beside Run.cmd. While this page is open, it scans every five seconds. Restore downloads a separate copy.

## Try this feature

Select Compare with previous on a saved version to see a unified diff. GET /api/diff/{id} compares adjacent versions of the same name. The endpoint accepts UTF-8 text up to 32 KiB and 500 lines per version. Binary files remain downloadable.

## Quick demonstration

Save a small proposal.txt in Tracked, scan, edit, scan again and restore the first version as a download.

![Example session](preview.png)

## Run locally

Open PowerShell in this folder. Use Python 3.13. On an already configured Desktop, double-click Run.cmd. ARCHIVE_HOME optionally changes the parent of Tracked and versions.sqlite. Keep it local. Tests create a temporary directory.

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python app.py
```

Open http://127.0.0.1:4319 and stop the process with Ctrl+C. Keep this learning application local.

## Architecture and features

Flask handles local requests. Python reads files and computes SHA-256 digests. SQLite stores versions and binary content.

public/app.js polls while the page is open. app.py compares each file with its latest digest and stores changes in a transaction. The restore endpoint checks the digest and streams the original bytes as an attachment.

- public/index.html defines controls and labels.
- public/style.css handles responsive cards and narrow screens.
- public/app.js handles user events, results and failures.
- test.cjs drives the browser and regenerates preview.png during the demo.

### Data model

blobs maps each SHA-256 digest to its bytes. versions stores an integer ID, name, digest reference and UTC timestamp. Identical bytes share storage.

### API

POST /api/scan with JSON {} captures files and returns grouped versions and a skipped count. GET /api/version/1 downloads a copy by numeric ID. Unknown versions return 404. A digest mismatch returns 409.

### Engineering decisions

Several tabs might scan together. BEGIN IMMEDIATE serializes writers so each scan compares against the last committed version.

## Tests

Install Node 24 and Microsoft Edge. Stop the app first. Use the same terminal and runtime environment as above.

```powershell
npm install --no-save --package-lock=false playwright-core@1.66.1
node test.cjs
```

## Limitations and next steps

Only top-level files up to 5 MiB are captured. Intermediate edits can be missed. Renames create a separate history. Old data is retained locally without encryption or automatic pruning. I would add retention controls and a separate backup destination.

See [interview guide](INTERVIEW.md).
