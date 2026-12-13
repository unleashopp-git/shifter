import ExcelJS from "exceljs";
import { type NextRequest } from "next/server";
import { getCurrentProfile, isStaff } from "@/lib/auth";
import { weekTable } from "@/lib/scheduling/coverage";
import { weekRange } from "@/lib/scheduling/submission";
import { dayMonth } from "@/lib/scheduling/time";
import { dayIntervals, loadWeek, resolveWeekStart } from "@/lib/scheduling/week";
import { createClient } from "@/lib/supabase/server";
import { he } from "@/messages/he";

/** Weekly numbers table (slots × days) as .xlsx. */
export async function GET(request: NextRequest) {
  const me = await getCurrentProfile();
  if (!isStaff(me)) return new Response("Forbidden", { status: 403 });

  const supabase = await createClient();
  const weekStart = resolveWeekStart(request.nextUrl.searchParams.get("week") ?? undefined);
  const b = await loadWeek(supabase, weekStart);
  const rows = weekTable(dayIntervals(b), b.settings);

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(weekRange(b.dates), { views: [{ rightToLeft: true }] });
  ws.columns = [{ width: 16 }, ...b.dates.map(() => ({ width: 12 }))];
  const title = ws.addRow([he.board.title(weekRange(b.dates))]);
  title.font = { bold: true, size: 14 };
  ws.addRow([]);
  const head = ws.addRow([he.board.hour, ...b.dates.map((d, i) => `${he.daysFull[i]} ${dayMonth(d)}`)]);
  head.font = { bold: true };
  head.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EDFC" } };
    c.alignment = { horizontal: "center" };
  });
  for (const r of rows) {
    const row = ws.addRow([`${r.start}-${r.end}`, ...r.cells.map((c) => (c === null ? null : c.n))]);
    r.cells.forEach((c, i) => {
      const cell = row.getCell(i + 2);
      cell.alignment = { horizontal: "center" };
      if (c === null) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F5F7" } };
      else if (c.short) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFBE9E9" } };
        cell.font = { bold: true, color: { argb: "FF9B2222" } };
      }
    });
  }

  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="numbers-${weekStart}.xlsx"`,
    },
  });
}
