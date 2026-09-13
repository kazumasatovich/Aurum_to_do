import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { buildXlsx } from "@/lib/finance/xlsx";

describe("xlsx writer", () => {
  it("собирает валидный OOXML-пакет с листами, числами и строками", async () => {
    const blob = await buildXlsx([
      { name: "Транзакции", rows: [["Дата", "Сумма", "Комментарий"], ["2026-09-01", 1500, "Продукты <и> \"кавычки\""]] },
      { name: "Бюджет 2026-09", rows: [["Категория", "План"], ["Еда", 12000]] },
    ]);
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(Object.keys(files).sort()).toEqual(["[Content_Types].xml", "_rels/.rels", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"]);
    const wb = strFromU8(files["xl/workbook.xml"]);
    expect(wb).toContain('name="Транзакции"');
    expect(wb).toContain('name="Бюджет 2026-09"');
    const s1 = strFromU8(files["xl/worksheets/sheet1.xml"]);
    expect(s1).toContain('<c r="B2"><v>1500</v></c>');
    expect(s1).toContain("Продукты &lt;и&gt; &quot;кавычки&quot;");
    expect(s1).toContain('<c r="A1" s="1" t="inlineStr">'); // жирная шапка
    expect(blob.type).toContain("spreadsheetml");
  });
});
