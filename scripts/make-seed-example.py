"""Анонимизированный пример сида финансов: структура и категории настоящие, суммы/комментарии/дела — синтетические.
Запуск: python scripts/make-seed-example.py  → data/finance/planner-import.example.json
Нужен, чтобы клон репозитория и CI собирались без личного planner-import.json (см. scripts/ensure-seed.mjs)."""
import json
import random
from pathlib import Path

root = Path(__file__).resolve().parent.parent
src = root / "data/finance/planner-import.json"
dst = root / "data/finance/planner-import.example.json"
d = json.loads(src.read_text(encoding="utf-8"))
random.seed(42)

NOTES = {"expense": ["Магазин", "Кафе", "Проезд", "Подписка", "Аптека", "Кино", "Книга", "Такси"], "income": ["Стипендия", "Подработка", "Перевод"], "saving": ["В подушку", "На цель"]}
out = {
    "source": {"file": "example.xlsx", "reportMonth": d["source"]["reportMonth"], "currency": "RUB", "note": "синтетические данные для разработки и CI"},
    "settings": d["settings"],
    "categories": d["categories"],
    "budgetPlans": [{**p, "planned": round(p["planned"] / 500) * 500 if p["planned"] else 0, "comment": None} for p in d["budgetPlans"]],
    "funds": [{"name": "Подушка безопасности", "target": 60000, "due": "2027-03-01", "saved": 12000}],
    "paymentMethods": d["paymentMethods"],
    "transactions": [],
    "spheres": d["spheres"],
    "goals": [
        {"title": "Закрыть сессию без хвостов", "kind": "goal", "sphere": "Обучение", "priority": "B", "start": "2026-09-01", "due": "2027-01-31", "status": "doing", "notes": None},
        {"title": "Собрать подушку на 3 месяца", "kind": "goal", "sphere": "Финансы", "priority": "A", "start": "2026-09-01", "due": "2027-06-01", "status": "doing", "notes": None},
    ],
    "tasks": [
        {"title": "Сдать лабораторную по ОП", "kind": "task", "sphere": "Обучение", "priority": "A", "start": "2026-09-10", "due": "2026-09-18", "status": "todo", "notes": None},
        {"title": "Заполнить бюджет месяца", "kind": "task", "sphere": "Финансы", "priority": "B", "start": "2026-09-01", "due": "2026-09-05", "status": "done", "notes": None},
    ],
    "subtasks": [
        {"parent": "Сдать лабораторную по ОП", "title": "Прочитать методичку", "status": "done", "due": None, "notes": None},
        {"parent": "Сдать лабораторную по ОП", "title": "Написать код", "status": "doing", "due": "2026-09-16", "notes": None},
        {"parent": "Сдать лабораторную по ОП", "title": "Оформить отчёт", "status": "todo", "due": "2026-09-18", "notes": None},
        {"parent": "Собрать подушку на 3 месяца", "title": "Открыть накопительный счёт", "status": "done", "due": None, "notes": None},
        {"parent": "Собрать подушку на 3 месяца", "title": "Настроить автоперевод", "status": "todo", "due": "2026-10-01", "notes": None},
    ],
    "habits": d["habits"],
}
assert set(d["subtasks"][0].keys()) == set(out["subtasks"][0].keys()), "формат подзадач разошёлся с исходником"
by_type = {}
for c in d["categories"]:
    by_type.setdefault(c["group"], []).append(c)
type_of = {"income": "income", "needs": "expense", "wants": "expense", "savings": "saving"}
for month in ("2026-07", "2026-08", "2026-09"):
    for _ in range(30):
        group = random.choices(["income", "needs", "wants", "savings"], weights=[2, 4, 5, 1])[0]
        c = random.choice(by_type[group])
        t = type_of[group]
        amount = random.choice([150, 250, 400, 600, 900, 1500]) if t == "expense" else random.choice([3000, 5000, 25000]) if t == "income" else random.choice([1000, 2000])
        out["transactions"].append({"date": f"{month}-{random.randint(1, 28):02d}", "type": t, "categoryId": c["id"], "categoryName": c["name"], "amount": float(amount), "method": random.choice(["card", "account", "cash"]), "note": random.choice(NOTES[t]), "tags": []})
out["transactions"].sort(key=lambda x: x["date"])
dst.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print(dst, len(out["transactions"]), "transactions")
