"""JSON API for the Vue front end (mounted at /_api).

Every endpoint reuses the helpers and safety checks of app.py (path
resolution, name validation, trash/retention tables, share digests, edit
locking and backups). Authentication is the same admin session cookie as the
server-rendered pages; state-changing requests must send the session CSRF
token in the ``X-CSRF-Token`` header.
"""
import os, re, json, time, hmac, shutil, fcntl, hashlib, secrets, tempfile, stat, mimetypes
from datetime import datetime
from pathlib import Path

from flask import Blueprint, request, jsonify, abort, session, url_for, g
from werkzeug.security import check_password_hash

import app as core

bp = Blueprint('api', __name__, url_prefix='/_api')


def body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def rel(p):
    return '' if p == core.ROOT else p.relative_to(core.ROOT).as_posix()


def open_dir_fd(p):
    """Open directory p below ROOT without following symlinks in any component."""
    fd = os.open(core.ROOT, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        for part in p.relative_to(core.ROOT).parts:
            nxt = os.open(part, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=fd)
            os.close(fd); fd = nxt
    except OSError:
        os.close(fd); raise
    return fd


def writable_dir(path):
    p = core.resolve(path)
    if not p.is_dir() or not os.access(p, os.W_OK | os.X_OK):
        abort(403, '目录没有写入权限')
    return p


def item_info(child):
    st = child.stat(); is_dir = child.is_dir(); ext = child.suffix.lower().lstrip('.')
    mime = mimetypes.guess_type(child.name)[0] or ''
    info = {
        'name': child.name, 'path': rel(child), 'directory': is_dir, 'ext': ext,
        'size': None if is_dir else st.st_size, 'mtime': int(st.st_mtime),
        'previewable': not is_dir and (ext in core.SETTINGS['extensions'] or ext in {'html', 'htm'}
                                       or mime == 'application/pdf' or mime.startswith(('image/', 'video/', 'audio/'))),
        'textual': not is_dir and (ext in core.SETTINGS['extensions'] or ext in {'html', 'htm'}),
        'editable': bool(not is_dir and core.editable(child)),
    }
    if is_dir:
        try:
            info['count'] = sum(1 for c in child.iterdir() if not c.name.startswith('.') and not c.is_symlink())
        except OSError:
            info['count'] = None
    return info


def storage():
    disk = shutil.disk_usage(core.ROOT)
    return {'used': disk.used, 'total': disk.total}


# ---------------------------------------------------------------- session
@bp.get('/session')
def get_session():
    if not session.get('csrf'):
        session['csrf'] = secrets.token_urlsafe(32)
    authed = session.get('auth') == hashlib.sha256(core.ADMIN_HASH.encode()).hexdigest()
    return jsonify(authenticated=authed, user=core.ADMIN_USER if authed else None, csrf=session['csrf'],
                   edit_enabled=core.EDIT_ENABLED)


@bp.post('/login')
def login():
    if request.headers.get('Sec-Fetch-Site') in ('cross-site', 'same-site'): abort(403)
    if not core.csrf() or not hmac.compare_digest(request.headers.get('X-CSRF-Token', ''), core.csrf()): abort(403)
    data = body()
    with (core.STATE_DIR / 'login.lock').open('a+') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        lock.seek(0); vals = json.loads(lock.read() or '[]'); vals = [v for v in vals if v > time.time() - 300]
        if len(vals) >= 10: abort(429, '尝试过多，请五分钟后重试')
        ok = check_password_hash(core.ADMIN_HASH, str(data.get('password', ''))[:1024]) and data.get('username') == core.ADMIN_USER
        lock.seek(0); lock.truncate(); json.dump([] if ok else vals + [time.time()], lock); lock.flush()
    if not ok: abort(401, '用户名或密码错误')
    session.clear(); session.permanent = True
    session['auth'] = hashlib.sha256(core.ADMIN_HASH.encode()).hexdigest(); session['csrf'] = secrets.token_urlsafe(32)
    return jsonify(authenticated=True, user=core.ADMIN_USER, csrf=session['csrf'], edit_enabled=core.EDIT_ENABLED)


@bp.post('/logout')
def logout():
    session.clear()
    return jsonify(ok=True)


# ---------------------------------------------------------------- files
@bp.get('/files')
def list_files():
    path = request.args.get('path', '')
    p = core.resolve(path)
    if not p.is_dir(): abort(404)
    items = []
    try:
        for child in p.iterdir():
            if child.name.startswith('.') or child.is_symlink(): continue
            try:
                if child.is_dir() or child.is_file(): items.append(item_info(child))
            except OSError: continue
    except PermissionError: abort(403)
    items.sort(key=lambda f: (not f['directory'], f['name'].casefold()))
    parts = p.relative_to(core.ROOT).parts
    crumbs = [{'name': n, 'path': '/'.join(parts[:i + 1])} for i, n in enumerate(parts)]
    return jsonify(path=rel(p), crumbs=crumbs, items=items, storage=storage(),
                   writable=os.access(p, os.W_OK | os.X_OK))


def create(op):
    data = body(); p = writable_dir(str(data.get('directory', '')))
    name = core.valid_name(str(data.get('name', '')))
    fd = open_dir_fd(p)
    try:
        if op == 'mkdir': os.mkdir(name, 0o750, dir_fd=fd)
        else: os.close(os.open(name, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o640, dir_fd=fd))
    except FileExistsError: abort(409, '该名称已存在，请使用其他名称')
    except PermissionError: abort(403, '目录没有写入权限')
    except OSError: abort(400, '无法写入，请检查磁盘空间和目录权限')
    finally: os.close(fd)
    return jsonify(item_info(p / name))


@bp.post('/files/mkdir')
def mkdir(): return create('mkdir')


@bp.post('/files/touch')
def touch(): return create('touch')


@bp.post('/files/upload')
def upload():
    if not core.csrf() or not hmac.compare_digest(request.headers.get('X-CSRF-Token', ''), core.csrf()): abort(403)
    p = writable_dir(request.form.get('directory', ''))
    files = request.files.getlist('files')
    if not files or len(files) > 50: abort(400, '请选择 1–50 个文件')
    names = [core.valid_name(f.filename) for f in files]
    if len(set(names)) != len(names): abort(409, '上传文件名称重复')
    fd = open_dir_fd(p)
    try:
        for name in names:
            try: os.stat(name, dir_fd=fd, follow_symlinks=False)
            except FileNotFoundError: continue
            abort(409, f'同名文件已存在：{name}')
        for name, f in zip(names, files):
            tmp = '.pfb-upload-' + secrets.token_hex(16)
            out = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o640, dir_fd=fd)
            try:
                with os.fdopen(out, 'wb') as dest:
                    size = 0
                    while True:
                        chunk = f.stream.read(1024 * 1024)
                        if not chunk: break
                        size += len(chunk)
                        if size > core.UPLOAD_LIMIT: abort(413, '单个文件不能超过 512 MiB')
                        dest.write(chunk)
                    dest.flush(); os.fsync(dest.fileno())
                os.link(tmp, name, src_dir_fd=fd, dst_dir_fd=fd, follow_symlinks=False)
            finally: os.unlink(tmp, dir_fd=fd)
    except FileExistsError: abort(409, '同名文件或目录已存在；不会覆盖')
    except PermissionError: abort(403, '目录没有写入权限')
    except OSError: abort(400, '无法写入，请检查磁盘空间和目录权限')
    finally: os.close(fd)
    return jsonify(items=[item_info(p / n) for n in names])


def drop_shares(c, path):
    c.execute('DELETE FROM shares WHERE path=? OR substr(path,1,?)=?', (path, len(path) + 1, path + '/'))


@bp.post('/files/<op>')
def manage(op):
    if op not in ('rename', 'move', 'copy', 'trash'): abort(404)
    data = body(); path = str(data.get('path', ''))
    p = core.resolve(path)
    if p == core.ROOT: abort(400)
    with (core.STATE_DIR / 'edit.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        p = core.resolve(path)
        try:
            if op == 'trash':
                trash = core.ROOT / '.pfb-trash'; trash.mkdir(mode=0o700, exist_ok=True)
                if trash.is_symlink() or trash.stat().st_uid != os.getuid(): abort(403)
                ident = secrets.token_hex(20); os.rename(p, trash / ident)
                try:
                    with core.db() as c:
                        c.execute('INSERT INTO trash VALUES (?,?,?)', (ident, path, int(time.time())))
                        c.execute('INSERT INTO retention VALUES (?,?)', (ident, int(time.time()) + 30 * 86400))
                        drop_shares(c, path)
                except Exception:
                    os.rename(trash / ident, p); raise
                return jsonify(ok=True)
            dest = p.parent if op == 'rename' else core.resolve(str(data.get('directory', '')))
            if not dest.is_dir(): abort(400, '目标目录无效')
            name = core.valid_name(str(data.get('name', '')) or p.name); target = dest / name
            if op == 'rename' and target == p: return jsonify(item_info(p))
            if target.exists() or target.is_symlink(): abort(409, '该名称已存在，请使用其他名称')
            if target.is_relative_to(p): abort(400, '不能移动到自身子目录')
            if op == 'copy':
                if not p.is_file(): abort(400, '复制暂支持单文件')
                with p.open('rb') as src, target.open('xb') as out: shutil.copyfileobj(src, out)
            else:
                os.rename(p, target)
                with core.db() as c: drop_shares(c, path)
            return jsonify(item_info(target))
        except OSError: abort(403, '操作失败，请检查权限、磁盘或文件系统')


def read_text(p, limit):
    with p.open('rb') as f: raw = f.read(limit + 1)
    if len(raw) > limit: abort(413, '文件超过在线预览大小限制')
    if b'\x00' in raw: abort(415, '文件不是有效的 UTF-8 文本')
    try: return raw, raw.decode('utf-8-sig')
    except UnicodeDecodeError: abort(415, '文件不是有效的 UTF-8 文本')


@bp.get('/files/content')
def get_content():
    path = request.args.get('path', ''); p = core.resolve(path)
    if not p.is_file(): abort(404)
    ext = p.suffix.lower().lstrip('.')
    if ext not in core.SETTINGS['extensions'] and ext not in {'html', 'htm'}: abort(415, '该类型不支持在线预览')
    raw, content = read_text(p, core.SETTINGS['max_mb'] * 1024 * 1024)
    return jsonify(path=path, name=p.name, ext=ext, size=len(raw), content=content,
                   version=hashlib.sha256(raw).hexdigest(), editable=bool(core.editable(p)))


@bp.put('/files/content')
def save_content():
    data = body(); path = str(data.get('path', ''))
    p = core.resolve(path)
    if not core.editable(p): abort(403, '文件未授权编辑或超过 1 MB（需设置 EDIT_ENABLED=true）')
    with (core.STATE_DIR / 'edit.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        p = core.resolve(path)
        if not core.editable(p): abort(403)
        old, _ = read_text(p, core.EDIT_LIMIT)
        if data.get('version') != hashlib.sha256(old).hexdigest(): abort(409, '文件已经被修改，请重新打开编辑器')
        if not isinstance(data.get('content'), str): abort(400)
        new = data['content'].replace('\r\n', '\n').replace('\r', '\n')
        if b'\r\n' in old: new = new.replace('\n', '\r\n')
        out = (b'\xef\xbb\xbf' if old.startswith(b'\xef\xbb\xbf') else b'') + new.encode('utf-8')
        if len(out) > core.EDIT_LIMIT or b'\x00' in out: abort(413)
        if out != old:
            backup = core.STATE_DIR / 'edit-backups' / hashlib.sha256(path.encode()).hexdigest()
            backup.mkdir(parents=True, exist_ok=True, mode=0o700)
            ident = datetime.now().strftime('%Y%m%d-%H%M%S') + '-' + secrets.token_hex(6)
            with (backup / (ident + '.bak')).open('xb') as f: f.write(old)
            with (backup / (ident + '.path')).open('x', encoding='utf-8') as f: f.write(path)
            fd, tmp = tempfile.mkstemp(prefix='.pfb-edit-', dir=p.parent)
            try:
                with os.fdopen(fd, 'wb') as f:
                    f.write(out); f.flush(); os.fsync(f.fileno())
                st = p.stat()
                os.chmod(tmp, stat.S_IMODE(st.st_mode) & 0o777)
                if st.st_uid != os.getuid() or st.st_gid != os.stat(tmp).st_gid:
                    abort(403, '原子保存要求文件归服务账号所有')
                for attr in os.listxattr(p):
                    if attr.startswith('system.posix_acl_') or attr.startswith('user.'):
                        os.setxattr(tmp, attr, os.getxattr(p, attr))
                if core.resolve(path).read_bytes() != old: abort(409)
                os.replace(tmp, p)
            finally:
                if os.path.exists(tmp): os.unlink(tmp)
    return jsonify(version=hashlib.sha256(out).hexdigest(), size=len(out))


# ---------------------------------------------------------------- shares
def public(path, **kw):
    return os.environ.get('PFB_PUBLIC_URL', '').rstrip('/') + url_for('browse', path=path, **kw)


@bp.get('/shares')
def list_shares():
    with core.db() as c:
        rows = c.execute('SELECT digest,path,expires,created FROM shares LEFT JOIN share_dates USING(digest) ORDER BY created DESC').fetchall()
    out = []
    for digest, path, expires, created in rows:
        key = 's.' + core.share_signer.dumps(digest)
        try: directory = core.resolve(path).is_dir()
        except Exception: directory = False
        out.append({'id': digest, 'path': path, 'name': Path(path).name, 'directory': directory,
                    'expires': expires, 'created': created, 'url': public(path, key=key),
                    'download_url': None if directory else public(path, key=key, download=1)})
    return jsonify(items=out, now=int(time.time()))


@bp.post('/shares')
def create_share():
    data = body(); path = str(data.get('path', ''))
    p = core.resolve(path)
    if p == core.ROOT or not (p.is_file() or p.is_dir()): abort(400)
    duration = str(data.get('duration', '24'))
    if duration == 'permanent': expires = -1
    elif duration == 'custom':
        try: expires = int(datetime.fromisoformat(str(data.get('until', '')) + 'T23:59:59').timestamp())
        except (ValueError, OverflowError, OSError): abort(400, '请选择有效日期')
        if expires <= time.time(): abort(400, '日期已过期')
    else:
        try: hours = int(duration)
        except ValueError: abort(400)
        if not 1 <= hours <= 720: abort(400)
        expires = int(time.time() + hours * 3600)
    token = secrets.token_urlsafe(32); digest = hashlib.sha256(token.encode()).hexdigest()
    with core.db() as c:
        c.execute('INSERT INTO shares VALUES (?,?,?,?)', (digest, path, expires, f'{p.stat().st_dev}:{p.stat().st_ino}'))
        c.execute('INSERT INTO share_dates VALUES (?,?)', (digest, int(time.time())))
    return jsonify(id=digest, path=path, expires=expires, url=public(path, key=token),
                   download_url=public(path, key=token, download=1) if p.is_file() else None)


@bp.delete('/shares/<digest>')
def revoke_share(digest):
    with core.db() as c: c.execute('DELETE FROM shares WHERE digest=?', (digest,))
    return jsonify(ok=True)


# ---------------------------------------------------------------- trash
@bp.get('/trash')
def list_trash():
    with core.db() as c:
        rows = c.execute('SELECT t.id,t.path,t.created,r.expires FROM trash t LEFT JOIN retention r USING(id) ORDER BY t.created DESC').fetchall()
    out = []
    for ident, path, created, expires in rows:
        item = core.ROOT / '.pfb-trash' / ident
        try:
            directory = item.is_dir()
            size = None if directory else item.stat().st_size
        except OSError:
            directory, size = False, None
        out.append({'id': ident, 'path': path, 'name': Path(path).name, 'directory': directory,
                    'size': size, 'deleted': created, 'expires': expires})
    return jsonify(items=out)


@bp.post('/trash/<op>')
def trash_op(op):
    if op not in ('restore', 'purge'): abort(404)
    ids = body().get('ids')
    if not isinstance(ids, list) or not ids: abort(400)
    done, errors = [], []
    with (core.STATE_DIR / 'edit.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        with core.db() as c:
            for ident in ids:
                ident = str(ident)
                row = c.execute('SELECT path FROM trash WHERE id=?', (ident,)).fetchone()
                if not row or not re.fullmatch('[0-9a-f]{40}', ident): errors.append({'id': ident, 'error': '项目不存在'}); continue
                src = core.ROOT / '.pfb-trash' / ident
                if src.parent.is_symlink() or src.is_symlink(): abort(403)
                try:
                    if op == 'restore':
                        r = Path(row[0]); dest = core.resolve('' if str(r.parent) == '.' else str(r.parent)) / r.name
                        if dest.exists() or dest.is_symlink(): errors.append({'id': ident, 'error': '原位置已有同名文件'}); continue
                        os.rename(src, dest)
                    elif src.is_dir(): shutil.rmtree(src)
                    else: src.unlink(missing_ok=True)
                except OSError: errors.append({'id': ident, 'error': '恢复或删除失败'}); continue
                c.execute('DELETE FROM trash WHERE id=?', (ident,))
                c.execute('DELETE FROM retention WHERE id=?', (ident,))
                done.append(ident)
    return jsonify(done=done, errors=errors)


# ---------------------------------------------------------------- settings
@bp.get('/settings')
def get_settings():
    return jsonify(settings=core.SETTINGS, supported=sorted(set(core.SUPPORTED_EXTENSIONS) | set(core.SETTINGS['extensions'])))


@bp.put('/settings')
def put_settings():
    data = body()
    exts = data.get('extensions', core.SETTINGS['extensions'])
    if not isinstance(exts, list): abort(400)
    exts = sorted({str(x).lower().lstrip('.') for x in exts if re.fullmatch(r'[a-zA-Z0-9_+-]{1,32}', str(x).lstrip('.'))})
    try: max_mb = max(1, min(50, int(data.get('max_mb', 5))))
    except (TypeError, ValueError): max_mb = 5
    try: font = int(data.get('font_size', 14))
    except (TypeError, ValueError): font = 14
    new = {'extensions': exts, 'max_mb': max_mb,
           'theme': 'light' if data.get('theme') == 'light' else 'dark',
           'mode': 'download' if data.get('mode') == 'download' else 'auto',
           'font_size': max(12, min(22, font)),
           'highlight': bool(data.get('highlight', True)), 'line_numbers': bool(data.get('line_numbers', True))}
    tmp = core.SETTINGS_FILE.with_suffix('.tmp')
    tmp.write_text(json.dumps(new, ensure_ascii=False, indent=2), encoding='utf-8')
    os.chmod(tmp, 0o600); tmp.replace(core.SETTINGS_FILE)
    core.SETTINGS = new
    return jsonify(settings=new)
