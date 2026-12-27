"""Buduje dokumenty Word w katalogu docs/ z ich źródeł tekstowych.

Uruchomienie: uv run --with python-docx python tools/build_docs.py
"""

import json
import re
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
SPECIFICATION = "Dokument specyfikacji analityczno-technicznej"
BUSINESS_CHANGES = "Dokument Zmian Biznesowych"
BRAND = RGBColor(0xA9, 0x44, 0x2F)
TEXT = RGBColor(0x1D, 0x1D, 0x1F)
FONT = "Calibri"
PAGE_WIDTH_CM = 16.5
# (rozmiar, odstęp przed, odstęp po) dla tytułu i kolejnych poziomów nagłówków
HEADINGS = {"Title": (26, 0, 6), "Heading 1": (17, 20, 6), "Heading 2": (13, 14, 4)}


def new_document(title: str) -> Document:
    """Dokument A4 z jednolitymi stylami: dużo światła, jeden kolor akcentu."""
    doc = Document()
    doc.core_properties.title = title
    doc.core_properties.author = "Wspólnota Szafarzy"
    doc.core_properties.language = "pl-PL"
    # Szablon python-docx nie ma wymaganego przez schemat atrybutu powiększenia.
    doc.settings.element.find(qn("w:zoom")).set(qn("w:percent"), "100")
    section = doc.sections[0]
    section.page_width, section.page_height = Cm(21), Cm(29.7)
    section.left_margin = section.right_margin = Cm(2.25)
    section.top_margin = section.bottom_margin = Cm(2.2)

    normal = doc.styles["Normal"]
    normal.font.size = Pt(11)
    normal.font.color.rgb = TEXT
    normal.paragraph_format.space_after = Pt(6)
    _set_font(normal)
    language = OxmlElement("w:lang")
    language.set(qn("w:val"), "pl-PL")
    normal.element.get_or_add_rPr().append(language)
    for name, (size, before, after) in HEADINGS.items():
        style = doc.styles[name]
        _set_font(style)
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = TEXT if name == "Heading 2" else BRAND
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True
        for border in style.element.findall(".//" + qn("w:pBdr")):
            border.getparent().remove(border)
    _add_page_number(section.footer.paragraphs[0])
    return doc


def _set_font(style) -> None:  # type: ignore[no-untyped-def]
    style.font.name = FONT
    fonts = style.element.get_or_add_rPr().get_or_add_rFonts()
    for attribute in list(fonts.attrib):
        del fonts.attrib[attribute]
    for script in ("ascii", "hAnsi", "cs", "eastAsia"):
        fonts.set(qn(f"w:{script}"), FONT)


def _add_page_number(paragraph) -> None:  # type: ignore[no-untyped-def]
    paragraph.alignment = 1
    field = OxmlElement("w:fldSimple")
    field.set(qn("w:instr"), "PAGE")
    paragraph._p.append(field)


def add_table(doc: Document, rows: list[list[str]]) -> None:
    columns = len(rows[0])
    widths = {2: [0.36, 0.64], 3: [0.26, 0.36, 0.38]}[columns]
    table = doc.add_table(rows=0, cols=columns)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    for column, share in zip(table.columns, widths, strict=True):
        column.width = Cm(PAGE_WIDTH_CM * share)
    for index, values in enumerate(rows):
        row = table.add_row()
        no_split = OxmlElement("w:cantSplit")
        row._tr.get_or_add_trPr().append(no_split)
        if index == 0:
            row._tr.get_or_add_trPr().append(OxmlElement("w:tblHeader"))
        for cell, value, share in zip(row.cells, values, widths, strict=True):
            cell.width = Cm(PAGE_WIDTH_CM * share)
            paragraph = cell.paragraphs[0]
            paragraph.paragraph_format.space_before = paragraph.paragraph_format.space_after = Pt(3)
            run = paragraph.add_run(value)
            run.font.size = Pt(10)
            run.bold = index == 0
            if index == 0:
                shade = OxmlElement("w:shd")
                shade.set(qn("w:val"), "clear")
                shade.set(qn("w:fill"), "F5F5F7")
                cell._tc.get_or_add_tcPr().append(shade)
    borders = table._tbl.tblPr.find(qn("w:tblBorders"))
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        # Schemat Worda wymaga kolejności: obramowanie przed układem tabeli.
        table._tbl.tblPr.find(qn("w:tblLayout")).addprevious(borders)
    for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
        line = OxmlElement(f"w:{side}")
        visible = side in ("top", "bottom", "insideH")
        line.set(qn("w:val"), "single" if visible else "nil")
        if visible:
            line.set(qn("w:sz"), "4")
            line.set(qn("w:color"), "D9D9DE")
        borders.append(line)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def build_specification() -> None:
    """Zamienia Markdown specyfikacji (nagłówki, akapity, listy, tabele) na dokument Word."""
    doc = new_document(SPECIFICATION)
    table: list[list[str]] = []
    lines = (DOCS / f"{SPECIFICATION}.md").read_text(encoding="utf-8").splitlines()
    for line in [*lines, ""]:
        if line.startswith("|"):
            cells = [cell.strip() for cell in line.strip("|").split("|")]
            if not all(re.fullmatch(r"-+", cell) for cell in cells):
                table.append(cells)
            continue
        if table:
            add_table(doc, table)
            table = []
        heading = re.match(r"(#{1,3}) (.+)", line)
        if heading:
            doc.add_paragraph(heading[2], style=["Title", "Heading 1", "Heading 2"][len(heading[1]) - 1])
        elif line.startswith("- "):
            doc.add_paragraph(line[2:], style="List Bullet").paragraph_format.space_after = Pt(3)
        elif line:
            doc.add_paragraph(line)
    doc.save(DOCS / f"{SPECIFICATION}.docx")


def build_business_changes() -> None:
    """Dokument zmian z tego samego źródła co ekran Release Notes w aplikacji."""
    source = ROOT / "frontend" / "src" / "content" / "releaseNotes.json"
    doc = new_document(BUSINESS_CHANGES)
    doc.add_paragraph(BUSINESS_CHANGES, style="Title")
    doc.add_paragraph("Release Notes aplikacji Wspólnoty Szafarzy, od najnowszej wersji.")
    doc.add_paragraph(
        "Wersja 4.0.0 jest przygotowana i czeka na wdrożenie. "
        "Numery 1.1.0 i 3.0.0 nadano wstecznie, żeby uporządkować historię."
    )
    for release in json.loads(source.read_text(encoding="utf-8")):
        day = ".".join(reversed(release["date"].split("-")))
        doc.add_paragraph(f"{day} – wersja {release['version']}", style="Heading 1")
        doc.add_paragraph(release["title"], style="Heading 2")
        for change in release["changes"]:
            doc.add_paragraph(change, style="List Bullet").paragraph_format.space_after = Pt(3)
    doc.save(DOCS / f"{BUSINESS_CHANGES}.docx")


if __name__ == "__main__":
    build_specification()
    build_business_changes()
