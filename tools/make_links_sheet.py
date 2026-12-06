# Writes the starter file for the "Website: Links" Google Sheet from tools/links_data.py:
#   tools/links-starter.csv   (also used by tests/links.test.js)
#   and, if openpyxl is installed and a path is given, a formatted .xlsx:  python3 tools/make_links_sheet.py out.xlsx
import csv, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from links_data import LINKS
HEAD = ["Category", "Name", "Link", "Description"]
here = pathlib.Path(__file__).resolve().parent
with open(here / "links-starter.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f); w.writerow(HEAD); w.writerows(LINKS)
if len(sys.argv) > 1:
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment
    wb = Workbook(); ws = wb.active; ws.title = "Links"
    ws.append(HEAD); [ws.append(list(r)) for r in LINKS]
    for c in ws[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="1F2A4A")
    for col, wdt in zip("ABCD", (38, 42, 60, 80)): ws.column_dimensions[col].width = wdt
    for row in ws.iter_rows(min_row=2):
        for c in row: c.alignment = Alignment(vertical="top", wrap_text=(c.column == 4))
        if not row[2].value:
            for c in row: c.font = Font(italic=True, color="888888")
    ws.freeze_panes = "A2"
    wb.save(sys.argv[1])
print("wrote", here / "links-starter.csv", *(sys.argv[1:]))
