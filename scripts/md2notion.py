"""
GFM (наши docs/*.md) → Notion-flavored Markdown для MCP create-pages/update-page.

    python scripts/md2notion.py docs/01-architecture.md > out.md

Правила: GFM-таблицы → <table header-row="true">, вложенные списки → табы,
спецсимволы Notion экранируются вне кода, относительные ссылки → текст (путь).
"""
import re
import sys
import io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ESC = "<>{}|^~$"


def esc_text(s: str) -> str:
    """Экранирует спецсимволы Notion в обычном тексте, не трогая inline-код, **bold**, *italic*, ссылки."""
    out, i = [], 0
    parts = re.split(r"(`[^`]*`)", s)
    for part in parts:
        if part.startswith("`") and part.endswith("`") and len(part) >= 2:
            out.append(part)
            continue
        # относительные ссылки [text](path) → text (path); абсолютные http-ссылки оставляем
        def link(m):
            text, url = m.group(1), m.group(2)
            if url.startswith("http"):
                return f"[{text}]({url})"
            return f"{text} ({url})"
        part = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", link, part)
        buf = []
        for ch in part:
            buf.append("\\" + ch if ch in ESC else ch)
        out.append("".join(buf))
    return "".join(out)


def split_row(line: str):
    line = line.strip()
    if line.startswith("|"):
        line = line[1:]
    if line.endswith("|"):
        line = line[:-1]
    cells, cur, i = [], [], 0
    while i < len(line):
        ch = line[i]
        if ch == "\\" and i + 1 < len(line) and line[i + 1] == "|":
            cur.append("|"); i += 2; continue
        if ch == "|":
            cells.append("".join(cur).strip()); cur = []
        else:
            cur.append(ch)
        i += 1
    cells.append("".join(cur).strip())
    return cells


def convert(md: str) -> str:
    lines = md.splitlines()
    out, i, in_code = [], 0, False
    while i < len(lines):
        ln = lines[i]
        if ln.strip().startswith("```"):
            in_code = not in_code
            out.append(ln.strip()); i += 1; continue
        if in_code:
            out.append(ln); i += 1; continue
        # таблица
        if ln.strip().startswith("|") and i + 1 < len(lines) and re.match(r"^\s*\|?\s*:?-{3,}", lines[i + 1]):
            header = split_row(ln)
            rows = []
            i += 2
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(split_row(lines[i])); i += 1
            out.append('<table header-row="true" fit-page-width="true">')
            out.append("\t<tr>" + "".join(f"<td>{esc_text(c)}</td>" for c in header) + "</tr>")
            for r in rows:
                r = (r + [""] * len(header))[: len(header)]
                out.append("\t<tr>" + "".join(f"<td>{esc_text(c)}</td>" for c in r) + "</tr>")
            out.append("</table>")
            continue
        if not ln.strip():
            i += 1; continue
        if ln.strip() == "---":
            out.append("---"); i += 1; continue
        m = re.match(r"^(\s*)([-*]|\d+\.)\s+(.*)$", ln)
        if m:
            indent = len(m.group(1).replace("\t", "    ")) // 2
            marker = "-" if m.group(2) in "-*" else m.group(2)
            text = [m.group(3)]
            i += 1
            # перенесённые строки пункта списка (с отступом, без маркера) склеиваем
            while i < len(lines) and lines[i].strip() and lines[i][:1] in " \t" \
                    and not re.match(r"^\s*([-*]|\d+\.)\s", lines[i]):
                text.append(lines[i].strip()); i += 1
            out.append("\t" * indent + f"{marker} {esc_text(' '.join(text))}"); continue
        m = re.match(r"^(#{1,4})\s+(.*)$", ln)
        if m:
            out.append(f"{m.group(1)} {esc_text(m.group(2))}"); i += 1; continue
        if ln.startswith(">"):
            out.append("> " + esc_text(ln.lstrip("> ").strip())); i += 1; continue
        # абзац: склеиваем перенесённые строки
        para = [ln.strip()]
        i += 1
        while i < len(lines) and lines[i].strip() and not re.match(r"^(\s*([-*]|\d+\.)\s|#{1,4}\s|>|\||```|---)", lines[i]):
            para.append(lines[i].strip()); i += 1
        out.append(esc_text(" ".join(para)))
    return "\n".join(out)


if __name__ == "__main__":
    src = open(sys.argv[1], encoding="utf-8").read()
    print(convert(src))
