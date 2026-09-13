"""
Выгрузка «Финансовый планер.xlsx» → data/finance/planner-import.json (seed для разработки).
Боевой импортёр живёт в приложении (lib/finance/import-xlsx.ts); этот скрипт — эталон,
с которым сверяются его тесты.

    python scripts/export-finance-xlsx.py "<путь к xlsx>" data/finance/planner-import.json
"""
import io
import json
import sys
from datetime import date, datetime

from openpyxl import load_workbook

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

GROUP_ROWS = {"income": (13, 17), "needs": (21, 30), "wants": (34, 43), "savings": (47, 51)}
TYPE_MAP = {"Доход": "income", "Расход": "expense", "Сбережение": "saving"}
METHOD_MAP = {"Наличные": "cash", "Карта": "card", "Банковский счёт": "account", "Перевод": "transfer",
              "Онлайн-кошелёк": "wallet", "Кредитная карта": "credit_card"}
STATUS_MAP = {"Готово": "done", "В работе": "doing", "Не начато": "todo", "Отложено": "deferred"}
PRIORITY_MAP = {"A · Срочно и важно": "A", "B · Важно, не срочно": "B", "C · Срочно, не важно": "C", "D · Не срочно, не важно": "D"}


def iso(v):
    if isinstance(v, (datetime, date)):
        return v.date().isoformat() if isinstance(v, datetime) else v.isoformat()
    return None


def main(src, dst):
    wb = load_workbook(src, data_only=True)
    b, t, p, s = wb["Бюджет"], wb["Транзакции"], wb["Планер дел"], wb["Настройки"]

    month = b["C5"].value
    month_key = month.strftime("%Y-%m")
    categories, plans = [], []
    for group, (r1, r2) in GROUP_ROWS.items():
        for r in range(r1, r2 + 1):
            name = b.cell(r, 2).value
            if not name:
                continue
            cid = f"cat-{len(categories) + 1:02d}"
            categories.append(dict(id=cid, name=name, group=group, order=len(categories)))
            planned = b.cell(r, 3).value or 0
            comment = b.cell(r, 8).value
            plans.append(dict(month=month_key, categoryId=cid, planned=float(planned), comment=comment))
    by_name = {c["name"]: c["id"] for c in categories}

    funds = []
    for r in range(65, 72):
        if b.cell(r, 2).value:
            funds.append(dict(name=b.cell(r, 2).value, target=float(b.cell(r, 3).value or 0), due=iso(b.cell(r, 4).value),
                              saved=float(b.cell(r, 5).value or 0)))

    rule = dict(needs=float(b["C59"].value), wants=float(b["C60"].value), savings=float(b["C61"].value))

    transactions, unknown = [], set()
    for row in t.iter_rows(min_row=3, max_row=502, values_only=True):
        d, typ, cat, amount, method, note = row[:6]
        if d is None:
            continue
        if cat not in by_name:
            unknown.add(cat)
        transactions.append(dict(date=iso(d), type=TYPE_MAP.get(typ, typ), categoryId=by_name.get(cat), categoryName=cat,
                                 amount=float(amount or 0), method=METHOD_MAP.get(method, method), note=note or None,
                                 tags=["рассрочка"] if note and "рассрочк" in note.lower() else []))

    methods = [dict(id=METHOD_MAP.get(s.cell(r, 8).value, s.cell(r, 8).value), name=s.cell(r, 8).value)
               for r in range(4, 10) if s.cell(r, 8).value]
    spheres = [s.cell(r, 7).value for r in range(4, 13) if s.cell(r, 7).value]

    def read_tasks(r1, r2, kind):
        out = []
        for r in range(r1, r2 + 1):
            name = p.cell(r, 2).value
            if not name:
                continue
            out.append(dict(title=name, kind=kind, sphere=p.cell(r, 3).value, priority=PRIORITY_MAP.get(p.cell(r, 4).value),
                            start=iso(p.cell(r, 5).value), due=iso(p.cell(r, 6).value),
                            status=STATUS_MAP.get(p.cell(r, 7).value, "todo"), notes=p.cell(r, 12).value))
        return out

    goals, tasks = read_tasks(11, 20, "goal"), read_tasks(24, 39, "task")
    subtasks = []
    for r in range(43, 93):
        parent = p.cell(r, 2).value
        if not parent:
            continue
        subtasks.append(dict(parent=parent, title=p.cell(r, 3).value, status=STATUS_MAP.get(p.cell(r, 5).value, "todo"),
                             due=iso(p.cell(r, 6).value), notes=p.cell(r, 7).value))

    habits = []
    for r in range(103, 111):
        name = p.cell(r, 2).value
        if not name:
            continue
        checks = [p.cell(r, c).value == "✓" for c in range(5, 12)]
        habits.append(dict(name=name, checksThisWeek=checks))

    seed = dict(
        source=dict(file=src.replace("\\", "/").split("/")[-1], reportMonth=month_key, currency="RUB"),
        settings=dict(rule=rule, savingsGoal=0.2, monthStartDay=1),
        categories=categories, budgetPlans=plans, funds=funds, paymentMethods=methods,
        transactions=transactions, spheres=spheres, goals=goals, tasks=tasks, subtasks=subtasks, habits=habits,
    )
    json.dump(seed, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=2)

    # контрольные суммы для тестов импортёра
    def fact(group):
        ids = {c["id"] for c in categories if c["group"] == group}
        return sum(x["amount"] for x in transactions if x["categoryId"] in ids and x["date"].startswith(month_key))
    print(f"month {month_key}: income={fact('income'):.2f} needs={fact('needs'):.2f} wants={fact('wants'):.2f} savings={fact('savings'):.2f}")
    print(f"categories={len(categories)} plans={len(plans)} funds={len(funds)} transactions={len(transactions)} "
          f"goals={len(goals)} tasks={len(tasks)} subtasks={len(subtasks)} habits={len(habits)} unknown_categories={sorted(unknown)}")
    print("Excel says: income", b["D18"].value, "needs", b["D31"].value, "wants", b["D44"].value, "savings", b["D52"].value)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
