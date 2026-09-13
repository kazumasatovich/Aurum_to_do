"""
Разбор .ics-выгрузки расписания ЛЭТИ (digital.etu.ru → calendar-group-XXXX.ics)
в нормализованный seed-JSON + печать двухнедельной сетки и конфликтов.

    python scripts/inspect-ics.py <file.ics> [out.json]

Это одноразовый инструмент для анализа. Боевой парсер будет на TypeScript
(lib/schedule-import), и его тесты сверяются с выводом этого скрипта.
"""
import io
import json
import re
import sys
from collections import defaultdict
from datetime import date, datetime

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

RU_DAYS = {0: "Пн", 1: "Вт", 2: "Ср", 3: "Чт", 4: "Пт", 5: "Сб", 6: "Вс"}


def parse_ics(path: str) -> list[dict]:
    src = open(path, encoding="utf-8").read()
    lines = re.sub(r"\r?\n[ \t]", "", src).splitlines()  # unfold RFC 5545
    events, cur = [], None
    for ln in lines:
        if ln == "BEGIN:VEVENT":
            cur = {}
        elif ln == "END:VEVENT":
            events.append(cur)
            cur = None
        elif cur is not None and ":" in ln:
            k, v = ln.split(":", 1)
            cur[k.split(";")[0]] = v.replace("\\,", ",").replace("\\n", "\n")
    return events


def normalize(events: list[dict], anchor: date) -> dict:
    classes, courses = [], {}
    for e in events:
        s = datetime.strptime(e["DTSTART"], "%Y%m%dT%H%M%S")
        en = datetime.strptime(e["DTEND"], "%Y%m%dT%H%M%S")
        m = re.match(r"^(.*?)\s*\((\w+)\)$", e["SUMMARY"])
        code, kind = (m.group(1), m.group(2)) if m else (e["SUMMARY"], "")
        desc = e.get("DESCRIPTION", "").split("\n")
        room, teacher = None, desc[0]
        rm = re.match(r"^(\d{4}),\s*(.*)$", desc[0])
        if rm:
            room, teacher = rm.group(1), rm.group(2)
        title = desc[1] if len(desc) > 1 else code
        form = next((d.split(":", 1)[1].strip() for d in desc if d.startswith("Форма обучения")), None)
        note = next((d.split(":", 1)[1].strip() for d in desc if d.startswith("Комментарий")), None)
        rr = dict(p.split("=") for p in e["RRULE"].rstrip(";").split(";"))
        parity = 1 if ((s.date() - anchor).days // 7) % 2 == 0 else 2
        # «Комментарий: с 8.50» — реальное начало пары отличается от сетки
        actual_start = None
        if note:
            t = re.search(r"с\s*(\d{1,2})[.:](\d{2})", note)
            if t:
                actual_start = f"{int(t.group(1)):02d}:{t.group(2)}"
        classes.append(dict(
            id=e["UID"], course=code, kind=kind, weekday=s.weekday(), parity=parity,
            start=s.strftime("%H:%M"), end=en.strftime("%H:%M"), actualStart=actual_start,
            room=room, teacher=None if teacher.startswith("Преподаватель не назначен") else teacher,
            online=form is not None, form=form, note=note,
            firstDate=s.date().isoformat(), until=rr["UNTIL"][:8], rrule=e["RRULE"],
        ))
        c = courses.setdefault(code, dict(code=code, title=title, kinds=set(), teachers=set()))
        c["kinds"].add(kind)
        if not teacher.startswith("Преподаватель не назначен"):
            c["teachers"].add(teacher)

    conflicts = []
    by_key = defaultdict(list)
    for c in classes:
        by_key[(c["parity"], c["weekday"])].append(c)
    for (par, wd), evs in sorted(by_key.items()):
        evs.sort(key=lambda x: x["start"])
        for i in range(len(evs)):
            for j in range(i + 1, len(evs)):
                if evs[i]["start"] < evs[j]["end"] and evs[j]["start"] < evs[i]["end"]:
                    conflicts.append(dict(parity=par, weekday=wd, start=evs[i]["start"],
                                          a=evs[i]["id"], b=evs[j]["id"]))

    loc = events[0].get("LOCATION", "")
    geo = events[0].get("GEO", "").split(";")
    until = max(c["until"] for c in classes)
    stamp = events[0].get("DTSTAMP", "")
    return dict(
        source=dict(university="СПбГЭТУ «ЛЭТИ»", group=None,
                    exportedAt=datetime.strptime(stamp, "%Y%m%dT%H%M%SZ").isoformat() + "Z" if stamp else None),
        timezone="Europe/Moscow",
        semester=dict(start=anchor.isoformat(), end=f"{until[:4]}-{until[4:6]}-{until[6:]}",
                      parityAnchor=anchor.isoformat(), parityLabels={"1": "Неделя 1", "2": "Неделя 2"}),
        location=dict(name=loc, lat=float(geo[0]) if len(geo) == 2 else None,
                      lon=float(geo[1]) if len(geo) == 2 else None),
        slots=[dict(n=i + 1, start=s, end=e) for i, (s, e) in enumerate(sorted({(c["start"], c["end"]) for c in classes}))],
        courses=[dict(code=c["code"], title=c["title"], kinds=sorted(c["kinds"]), teachers=sorted(c["teachers"]))
                 for c in sorted(courses.values(), key=lambda x: x["code"])],
        classes=sorted(classes, key=lambda c: (c["parity"], c["weekday"], c["start"], c["course"])),
        conflicts=conflicts,
    )


def print_grid(seed: dict) -> None:
    by_id = {c["id"]: c for c in seed["classes"]}
    for par in (1, 2):
        print(f"=== НЕДЕЛЯ {par} ===")
        byday = defaultdict(list)
        for c in seed["classes"]:
            if c["parity"] == par:
                byday[c["weekday"]].append(c)
        for wd in sorted(byday):
            print(RU_DAYS[wd])
            for c in sorted(byday[wd], key=lambda x: x["start"]):
                tags = []
                if c["online"]:
                    tags.append(c["form"])
                if c["actualStart"]:
                    tags.append(f"факт. с {c['actualStart']}")
                tag = f"  [{', '.join(tags)}]" if tags else ""
                print(f"  {c['start']}-{c['end']}  {c['course']:<13}{c['kind']:<4} {c['room'] or '----'}  {c['teacher'] or '—'}{tag}")
        print()
    if seed["conflicts"]:
        print("=== КОНФЛИКТЫ (параллельные потоки) ===")
        for k in seed["conflicts"]:
            a, b = by_id[k["a"]], by_id[k["b"]]
            print(f"  нед.{k['parity']} {RU_DAYS[k['weekday']]} {k['start']}: "
                  f"{a['course']} {a['kind']} ({(a['teacher'] or '—').split()[0]})  ×  "
                  f"{b['course']} {b['kind']} ({(b['teacher'] or '—').split()[0]})")


if __name__ == "__main__":
    src = sys.argv[1]
    events = parse_ics(src)
    first = min(datetime.strptime(e["DTSTART"], "%Y%m%dT%H%M%S").date() for e in events)
    anchor = first.fromordinal(first.toordinal() - first.weekday())  # понедельник первой учебной недели
    seed = normalize(events, anchor)
    g = re.search(r"group-(\d+)", src)
    seed["source"]["group"] = g.group(1) if g else None
    seed["source"]["file"] = src.replace("\\", "/").split("/")[-1]
    print(f"events: {len(events)}, courses: {len(seed['courses'])}, anchor: {anchor}, until: {seed['semester']['end']}\n")
    print_grid(seed)
    if len(sys.argv) > 2:
        json.dump(seed, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        print(f"\n→ {sys.argv[2]}")
