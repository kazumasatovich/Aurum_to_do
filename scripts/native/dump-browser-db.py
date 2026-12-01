# Достаёт базу Aurum из IndexedDB Chromium-браузера (Chrome/Edge/Yandex) без самого браузера: копирует leveldb-папку origin'а
# и раскладывает записи по таблицам в JSON того же формата, что «Бэкап JSON» в Настройках (его принимает «Восстановить»).
# Использование: python scripts/native/dump-browser-db.py "<путь к http_localhost_3210.indexeddb.leveldb>" <out.json>
import datetime as dt
import json
import os
import shutil
import sys
import tempfile

from ccl_chromium_reader import ccl_chromium_indexeddb as idb

src, out = sys.argv[1], sys.argv[2]
tmp = tempfile.mkdtemp(prefix="aurum-idb-")
dst = os.path.join(tmp, os.path.basename(src))
shutil.copytree(src, dst)  # браузер может держать LOCK — читаем копию
blob_dir = src.replace(".leveldb", ".blob")
if os.path.isdir(blob_dir):
    shutil.copytree(blob_dir, dst.replace(".leveldb", ".blob"))


UNDEF = object()


def plain(v):
    """V8-объекты → JSON: даты в ISO, вложенные структуры рекурсивно, undefined-поля выбрасываем (иначе они стали бы {} и ломали рендер), бинарное — пропускаем."""
    if type(v).__name__ == "_Undefined":
        return UNDEF
    if isinstance(v, dict):
        return {str(k): plain(x) for k, x in v.items() if plain(x) is not UNDEF}
    if isinstance(v, (list, tuple)):
        return [None if (y := plain(x)) is UNDEF else y for x in v]
    if isinstance(v, dt.datetime):
        return v.isoformat()
    if isinstance(v, (bytes, bytearray, memoryview)):
        return None
    if hasattr(v, "__dict__") and not isinstance(v, (str, int, float, bool)):
        return {k: plain(x) for k, x in vars(v).items()}
    return v


wrapper = idb.WrappedIndexDB(dst, dst.replace(".leveldb", ".blob") if os.path.isdir(blob_dir) else None)
ids = [d for d in wrapper.database_ids if d.name == "aurum"]
if not ids:
    print("нет базы aurum в", src); sys.exit(1)
db = wrapper[ids[0].name]
data = {}
skipped = {}
for store in db.object_store_names:
    # LevelDB хранит все версии записи (каждый put — новая запись, delete — «надгробие»): по каждому ключу берём последнюю по seq,
    # и только если она живая. Иначе всплывают старые версии задач и удалённые июльские операции.
    latest = {}
    for rec in db[store].iterate_records(live_only=False, errors_to_stdout=False):
        k = bytes(rec.key.raw_key)
        if k not in latest or rec.ldb_seq_no > latest[k].ldb_seq_no:
            latest[k] = rec
    rows = []
    for rec in latest.values():
        if not rec.is_live:
            skipped[store] = skipped.get(store, 0) + 1
            continue
        val = plain(rec.value)
        if val is UNDEF or val is None or isinstance(val, dict) and not val:
            skipped[store] = skipped.get(store, 0) + 1
            continue
        if store == "settings" and isinstance(val, dict) and val.get("key") == "mentor.apiKey":
            continue
        rows.append(val)
    data[store] = rows
shutil.rmtree(tmp, ignore_errors=True)

summary = {k: len(v) for k, v in data.items()}
backup = {"version": 2, "exportedAt": dt.datetime.now(dt.timezone.utc).isoformat(), "source": os.path.basename(src), "data": data}
with open(out, "w", encoding="utf-8") as f:
    json.dump(backup, f, ensure_ascii=False, indent=1)
print(json.dumps({"tables": summary, "skipped": skipped, "out": out}, ensure_ascii=False))
