"""Create a portable Excel workbook from the simulated purchase orders."""
import csv
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from xml.sax.saxutils import escape

root = Path(__file__).parent
base = 'http://schemas.openxmlformats.org/'
ns = base + 'spreadsheetml/2006/main'
rel = base + 'officeDocument/2006/relationships'
types = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'

def relationship(target, kind):
    return f'<Relationships xmlns="{base}package/2006/relationships"><Relationship Id="r1" Type="{rel}/{kind}" Target="{target}"/></Relationships>'

def build():
    with ZipFile(root / 'site/orders.xlsx', 'w', ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', f'<Types xmlns="{base}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="{types}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="{types}worksheet+xml"/></Types>')
        z.writestr('_rels/.rels', relationship('xl/workbook.xml','officeDocument'))
        z.writestr('xl/workbook.xml', f'<workbook xmlns="{ns}" xmlns:r="{rel}"><sheets><sheet name="Synthetic orders" sheetId="1" r:id="r1"/></sheets></workbook>')
        z.writestr('xl/_rels/workbook.xml.rels', relationship('worksheets/sheet1.xml','worksheet'))
        with z.open('xl/worksheets/sheet1.xml','w') as out, (root/'exports/orders.csv').open(encoding='utf-8-sig') as f:
            out.write(f'<worksheet xmlns="{ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="12" width="23" customWidth="1"/></cols><sheetData>'.encode())
            for n,row in enumerate(csv.reader(f),1):
                cells = ''.join(f'<c t="inlineStr"><is><t>{escape(v)}</t></is></c>' if n == 1 or 1 <= i <= 5 else f'<c><v>{int(v)}</v></c>' for i,v in enumerate(row))
                out.write(f'<row r="{n}">{cells}</row>'.encode())
            out.write(f'</sheetData><autoFilter ref="A1:L{n}"/></worksheet>'.encode())

if __name__ == '__main__':
    build()
