# Writes the starter files for the club's website Google Sheets:
#   tools/links-starter.csv  from tools/links_data.py  ("Website: Links")
#   tools/faq-starter.csv    from tools/faq_data.py    ("Website: FAQ")
# The tests use these CSVs to check each page's built-in copy matches what its script draws.
# With a folder argument (and openpyxl installed) it also writes formatted .xlsx files there:
#   python3 tools/make_sheet_starters.py /some/folder
import csv, pathlib, sys
here = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(here))
from links_data import LINKS
from faq_data import FAQ
SHEETS = [("links", "Links", ["Category", "Name", "Link", "Description"], LINKS, (38, 42, 60, 80), (4,)),
          ("faq", "FAQ", ["Group", "Question", "Short answer", "Full answer"], FAQ, (26, 40, 55, 100), (3, 4))]
for key, tab, head, rows, widths, wrap in SHEETS:
    with open(here / f"{key}-starter.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(head); w.writerows(rows)
    if len(sys.argv) > 1:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment
        wb = Workbook(); ws = wb.active; ws.title = tab
        ws.append(head); [ws.append(list(r)) for r in rows]
        for c in ws[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="1F2A4A")
        for col, wdt in zip("ABCD", widths): ws.column_dimensions[col].width = wdt
        for row in ws.iter_rows(min_row=2):
            for c in row: c.alignment = Alignment(vertical="top", wrap_text=(c.column in wrap))
            if key == "links" and not row[2].value:
                for c in row: c.font = Font(italic=True, color="888888")
        ws.freeze_panes = "A2"
        out = pathlib.Path(sys.argv[1]) / f"Website - {tab} (starter).xlsx"
        wb.save(out); print("wrote", out)
print("wrote starter CSVs in", here)
