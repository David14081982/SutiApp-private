"""Read-only comparison of original and downloaded XLSX. Usage: script before.xlsx after.xlsx."""
import json
import pathlib
import sys
import openpyxl

a = openpyxl.load_workbook(sys.argv[1], data_only=False)
b = openpyxl.load_workbook(sys.argv[2], data_only=False)
diffs = []
checks = 0
for name in a.sheetnames:
    x, y = a[name], b[name]
    assert (x.max_row, x.max_column) == (y.max_row, y.max_column), (name, "dimensions")
    assert x.auto_filter.ref == y.auto_filter.ref, (name, "filter")
    assert x.freeze_panes == y.freeze_panes, (name, "freeze")
    for row in x:
        for c in row:
            d = y[c.coordinate]
            checks += 1
            if name == "Notas" and c.coordinate == "A2":
                continue
            if c.value != d.value:
                diffs.append([name, c.coordinate, "value"])
            if c._style != d._style:
                diffs.append([name, c.coordinate, "style"])
assert not diffs, diffs[:20]
s = b["Monto a Ahorrar"]
unknown = sum(s.cell(r, 1).value == "Sin folio" for r in range(2, s.max_row + 1))
assert unknown == 4, ("missing folio", unknown)
assert [s.cell(1, c).value for c in range(1, 6)] == ["Folio", "Fecha del cambio", "Monto Actual", "Nuevo Monto", "¿Cambio realizado?"], "headers"
for f in ["0002", "0003", "0004", "0005"]:
    assert any(s.cell(r, 1).value == f for r in range(2, s.max_row + 1)), ("exact folio", f)
errors = [[ws.title, c.coordinate] for ws in b for row in ws for c in row if c.data_type == "e"]
assert not errors, errors
proof = {"status": "PASS", "previousCellsCompared": checks, "previousValuesFormulasStylesUnchanged": True,
         "onlyExcludedCell": "Notas!A2 (generation timestamp)", "newRows": s.max_row - 1, "withoutFolio": unknown, "excelErrors": 0}
out = pathlib.Path(__file__).resolve().parent.parent / "docs/qa/evidence/savings-jc-amount-history/workbook-comparison.json"
out.write_text(json.dumps(proof, indent=2) + "\n", encoding="utf8")
print(json.dumps(proof))
