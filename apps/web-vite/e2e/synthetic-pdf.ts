// One embedded Type 3 glyph for 日 makes Japanese rendering independent of installed fonts.
export function syntheticPdf(pageCount: number, streamPadding = 0) {
  const stream = (content: string) => `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  const pages = Array.from({ length: pageCount }, (_, index) => 6 + index * 2);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((page) => `${page} 0 R`).join(" ")}] /Count ${pages.length} >>`,
    "<< /Type /Font /Subtype /Type3 /FontBBox [0 0 500 700] /FontMatrix [0.001 0 0 0.001 0 0] /CharProcs << /day 4 0 R >> /Encoding << /Type /Encoding /Differences [1 /day] >> /FirstChar 1 /LastChar 1 /Widths [550] /Resources << >> /ToUnicode 5 0 R >>",
    stream("550 0 0 0 500 700 d1\n0 0 0 rg\n2 0 48 700 re\n450 0 48 700 re\n0 650 500 50 re\n0 320 500 50 re\n0 0 500 50 re f"),
    stream([
      "/CIDInit /ProcSet findresource begin", "12 dict begin", "begincmap",
      "/CIDSystemInfo << /Registry (Synthetic) /Ordering (Unicode) /Supplement 0 >> def",
      "/CMapName /SyntheticUnicode def", "/CMapType 2 def",
      "1 begincodespacerange", "<01> <01>", "endcodespacerange",
      "1 beginbfchar", "<01> <65E5>", "endbfchar",
      "endcmap", "CMapName currentdict /CMap defineresource pop", "end", "end",
    ].join("\n")),
    ...pages.flatMap((page) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 480 640] /Resources << /Font << /J 3 0 R >> >> /Contents ${page + 1} 0 R >>`,
      stream("BT /J 240 Tf 180 220 Td <01> Tj ET\n" + " ".repeat(streamPadding)),
    ]),
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  return pdf + `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
}
