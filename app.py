from pathlib import Path
from datetime import datetime, timezone
from contextlib import closing
from hashlib import sha256
from io import BytesIO
import os
import sqlite3
from flask import send_file

from flask import Flask, request

app = Flask(__name__, static_folder='public', static_url_path='')


@app.before_request
def local_only():
    if request.host != '127.0.0.1:4319' or request.headers.get('Sec-Fetch-Site') == 'cross-site' and request.path.startswith('/api'):
        return {'error': 'Local requests only'}, 403


@app.after_request
def headers(response):
    response.headers['Cache-Control'] = 'no-store'
    response.headers['Referrer-Policy'] = 'no-referrer'
    response.headers['Content-Security-Policy'] = "default-src 'self'; frame-ancestors 'none'; base-uri 'none'"
    return response


@app.get('/')
def index():
    return app.send_static_file('index.html')


root = Path(os.environ.get("ARCHIVE_HOME", "."))
folder = root / "Tracked"
folder.mkdir(parents=True, exist_ok=True)
database = root / "versions.sqlite"
limit = 5 * 1024 * 1024
with closing(sqlite3.connect(database)) as db:
    db.executescript("""
        CREATE TABLE IF NOT EXISTS blobs(digest TEXT PRIMARY KEY, body BLOB);
        CREATE TABLE IF NOT EXISTS versions(
            id INTEGER PRIMARY KEY, name TEXT, digest TEXT REFERENCES blobs, created TEXT);
        CREATE INDEX IF NOT EXISTS history ON versions(name, id);
    """)


@app.post('/api/scan')
def scan():
    if not request.is_json or folder.is_symlink() or folder.is_junction():
        return {'error': 'Check the Tracked directory.'}, 400
    current = {}
    skipped = 0
    with closing(sqlite3.connect(database, timeout=15)) as db, db:
        db.execute('BEGIN IMMEDIATE')
        for path in folder.iterdir():
            try:
                if path.is_symlink() or not path.is_file() or path.stat().st_nlink != 1:
                    skipped += 1
                    continue
                with path.open('rb') as source:
                    before = os.fstat(source.fileno())
                    body = source.read(limit + 1)
                    after = os.fstat(source.fileno())
                if len(body) > limit or before.st_mtime_ns != after.st_mtime_ns or len(body) != after.st_size:
                    skipped += 1
                    continue
            except OSError:
                skipped += 1
                continue
            digest = sha256(body).hexdigest()
            current[path.name] = digest
            last = db.execute('SELECT digest FROM versions WHERE name=? ORDER BY id DESC LIMIT 1', (path.name,)).fetchone()
            if last and last[0] == digest:
                continue
            db.execute('INSERT OR IGNORE INTO blobs VALUES(?,?)', (digest, body))
            db.execute('INSERT INTO versions(name,digest,created) VALUES(?,?,?)',
                       (path.name, digest, datetime.now(timezone.utc).isoformat()))
        files = {}
        for num, name, digest, date, size in db.execute("""
                SELECT id,name,digest,created,length(body) FROM versions
                JOIN blobs USING(digest) ORDER BY id DESC"""):
            item = files.setdefault(name, dict(name=name, state='Tracked' if name in current else 'Absent or skipped', versions=[]))
            item['versions'].append(dict(id=num, digest=digest, date=date, size=size))
    return dict(files=list(files.values()), skipped=skipped)


@app.get('/api/version/<int:num>')
def restore(num):
    with closing(sqlite3.connect(database)) as db:
        row = db.execute('SELECT name,body,digest FROM versions JOIN blobs USING(digest) WHERE id=?', (num,)).fetchone()
    if not row:
        return {'error': 'Unknown version'}, 404
    if sha256(row[1]).hexdigest() != row[2]:
        return {'error': 'Archive integrity check failed'}, 409
    return send_file(BytesIO(row[1]), mimetype='application/octet-stream', as_attachment=True, download_name=row[0])


@app.get('/api/diff/<int:num>')
def compare_versions(num):
    from difflib import unified_diff
    with closing(sqlite3.connect(database)) as db:
        versions = db.execute("""
            SELECT id, length(body), substr(body,1,32768)
            FROM versions JOIN blobs USING(digest)
            WHERE name=(SELECT name FROM versions WHERE id=?) AND id<=?
            ORDER BY id DESC LIMIT 2""", (num, num)).fetchall()
    if len(versions) != 2:
        return {'error': 'No previous version.'}, 404
    try:
        lines = []
        for _, size, body in reversed(versions):
            if size > 32768 or b'\0' in body:
                raise ValueError
            text = body.decode('utf-8').splitlines()
            if len(text) > 500:
                raise ValueError
            lines.append(text)
    except ValueError:
        return {'error': 'Compare supports UTF-8 text up to 32 KiB and 500 lines.'}, 422
    diff = unified_diff(*lines, fromfile='Previous', tofile='Selected', lineterm='')
    return {'diff': '\n'.join(diff) or 'No line changes. Line endings are ignored.'}


if __name__ == "__main__":
    app.run(port=4319)
