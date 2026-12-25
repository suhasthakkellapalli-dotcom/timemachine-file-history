# Learning TimeMachine

## First walkthrough

1. Save a small proposal.txt in Tracked, scan, edit, scan again and restore the first version as a download.
2. Open public/app.js and trace the handler. public/app.js polls while the page is open. app.py compares each file with its latest digest and stores changes in a transaction. The restore endpoint checks the digest and streams the original bytes as an attachment.
3. Follow the data. blobs maps each SHA-256 digest to its bytes. versions stores an integer ID, name, digest reference and UTC timestamp. Identical bytes share storage.
4. Read test.cjs and change a sample input. Predict the result before running it.

## One-minute pitch

I built TimeMachine to help users place files in the Tracked folder beside Run.cmd. While this page is open, it scans every five seconds. Restore downloads a separate copy. Flask handles local requests. Python reads files and computes SHA-256 digests. SQLite stores versions and binary content. public/app.js polls while the page is open. app.py compares each file with its latest digest and stores changes in a transaction. The restore endpoint checks the digest and streams the original bytes as an attachment. Several tabs might scan together. BEGIN IMMEDIATE serializes writers so each scan compares against the last committed version. For a quick demo, here is what I would do. Save a small proposal.txt in Tracked, scan, edit, scan again and restore the first version as a download. I used browser automation to check the main workflow and a narrow screen. Only top-level files up to 5 MiB are captured. Intermediate edits can be missed. Renames create a separate history. Old data is retained locally without encryption or automatic pruning. I would add retention controls and a separate backup destination.

## Interview practice

### 1. What problem does it solve?

Place files in the Tracked folder beside Run.cmd. While this page is open, it scans every five seconds. Restore downloads a separate copy.

### 2. What would you show a first-time user?

Save a small proposal.txt in Tracked, scan, edit, scan again and restore the first version as a download.

### 3. What technologies did you choose?

Flask handles local requests. Python reads files and computes SHA-256 digests. SQLite stores versions and binary content.

### 4. Where do you start reading?

Start with public/index.html and locate the control for the demo. Find its event handler in public/app.js.

### 5. How does data move?

public/app.js polls while the page is open. app.py compares each file with its latest digest and stores changes in a transaction. The restore endpoint checks the digest and streams the original bytes as an attachment.

### 6. What gets stored?

blobs maps each SHA-256 digest to its bytes. versions stores an integer ID, name, digest reference and UTC timestamp. Identical bytes share storage.

### 7. How does the UI communicate?

POST /api/scan with JSON {} captures files and returns grouped versions and a skipped count. GET /api/version/1 downloads a copy by numeric ID. Unknown versions return 404. A digest mismatch returns 409.

### 8. What was a tricky part?

Several tabs might scan together. BEGIN IMMEDIATE serializes writers so each scan compares against the last committed version.

### 9. Why hash contents?

Two saves with identical contents should not create redundant versions.

### 10. Can you restore after deletion?

Yes. The version points at bytes in SQLite, independent of the current file.

### 11. What happens on a partial write?

The scan skips files whose observed size or modification time changes during reading. This cannot guarantee an application-consistent snapshot.

### 12. Why use IDs for downloads?

The endpoint looks up stored data without taking filesystem paths from the browser.

### 13. How would you reproduce the demo?

Save a small proposal.txt in Tracked, scan, edit, scan again and restore the first version as a download.

### 14. How do you test the interface?

Run node test.cjs. Playwright starts the app, drives Edge, checks for uncaught page errors and checks horizontal overflow at 390 pixels.

### 15. What is a limitation?

Only top-level files up to 5 MiB are captured. Intermediate edits can be missed. Renames create a separate history. Old data is retained locally without encryption or automatic pruning.

### 16. What would you build next?

I would add retention controls and a separate backup destination.


## Release walkthrough

Select Compare with previous on a saved version to see a unified diff. GET /api/diff/{id} compares adjacent versions of the same name. The endpoint accepts UTF-8 text up to 32 KiB and 500 lines per version. Binary files remain downloadable.
