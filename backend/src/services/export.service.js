/**
 * Export Service
 *
 * Converts ProseMirror/Tiptap JSON content to downloadable formats:
 *   - PDF  via pdfkit
 *   - DOCX via the `docx` npm package
 *
 * Returns a Buffer that the controller streams to the client.
 */

const PDFKit = require("pdfkit");
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  NumberFormat,
  LevelFormat,
} = require("docx");

// ── Helpers ────────────────────────────────────────────────────────────────────

/**
 * Flatten a ProseMirror node tree into an array of simple line descriptors.
 */
function flattenContent(node, acc = []) {
  if (!node) return acc;

  if (node.type === "doc") {
    (node.content || []).forEach((child) => flattenContent(child, acc));
    return acc;
  }

  if (node.type === "heading") {
    const level = node.attrs?.level || 1;
    const text = extractText(node);
    acc.push({ kind: "heading", level, text });
    return acc;
  }

  if (node.type === "paragraph") {
    const runs = buildRuns(node);
    acc.push({ kind: "paragraph", runs });
    return acc;
  }

  if (node.type === "bulletList" || node.type === "orderedList") {
    const ordered = node.type === "orderedList";
    (node.content || []).forEach((item) => {
      const text = extractText(item);
      acc.push({ kind: "listItem", text, ordered });
    });
    return acc;
  }

  if (node.type === "blockquote") {
    const text = extractText(node);
    acc.push({ kind: "blockquote", text });
    return acc;
  }

  if (node.type === "codeBlock") {
    const text = extractText(node);
    acc.push({ kind: "code", text });
    return acc;
  }

  // Fallback
  const text = extractText(node);
  if (text) acc.push({ kind: "paragraph", runs: [{ text, bold: false, italic: false }] });
  return acc;
}

function extractText(node) {
  if (!node) return "";
  if (node.type === "text") return node.text || "";
  return (node.content || []).map(extractText).join("");
}

function buildRuns(node) {
  const runs = [];
  (node.content || []).forEach((child) => {
    if (child.type !== "text") return;
    const marks = child.marks || [];
    runs.push({
      text: child.text || "",
      bold: marks.some((m) => m.type === "bold"),
      italic: marks.some((m) => m.type === "italic"),
      underline: marks.some((m) => m.type === "underline"),
      code: marks.some((m) => m.type === "code"),
    });
  });
  if (runs.length === 0) runs.push({ text: "" });
  return runs;
}

// ── PDF Export ─────────────────────────────────────────────────────────────────

async function exportToPDF(contentJSON, title = "Document") {
  return new Promise((resolve, reject) => {
    const doc = new PDFKit({ margin: 60, size: "A4" });
    const chunks = [];

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const lines = flattenContent(contentJSON);

    // Title
    doc
      .font("Helvetica-Bold")
      .fontSize(22)
      .text(title, { align: "center" })
      .moveDown(1.5);

    for (const line of lines) {
      if (line.kind === "heading") {
        const size = [22, 18, 16, 14, 13, 12][line.level - 1] || 14;
        doc
          .font("Helvetica-Bold")
          .fontSize(size)
          .text(line.text || " ")
          .moveDown(0.4);
        continue;
      }

      if (line.kind === "paragraph") {
        doc.font("Helvetica").fontSize(11);
        const hasContent = line.runs.some((r) => r.text.trim());
        if (!hasContent) {
          doc.moveDown(0.6);
          continue;
        }
        // pdfkit doesn't support mixed inline styles easily; render as single text
        const text = line.runs.map((r) => r.text).join("");
        const isBold = line.runs.some((r) => r.bold);
        const isItalic = line.runs.some((r) => r.italic);
        if (isBold && isItalic) doc.font("Helvetica-BoldOblique");
        else if (isBold) doc.font("Helvetica-Bold");
        else if (isItalic) doc.font("Helvetica-Oblique");
        else doc.font("Helvetica");
        doc.text(text || " ").moveDown(0.2);
        continue;
      }

      if (line.kind === "listItem") {
        const bullet = line.ordered ? "•" : "–";
        doc
          .font("Helvetica")
          .fontSize(11)
          .text(`${bullet}  ${line.text}`, { indent: 20 })
          .moveDown(0.2);
        continue;
      }

      if (line.kind === "blockquote") {
        doc
          .font("Helvetica-Oblique")
          .fontSize(11)
          .fillColor("#555")
          .text(`"${line.text}"`, { indent: 30 })
          .fillColor("#000")
          .moveDown(0.4);
        continue;
      }

      if (line.kind === "code") {
        doc
          .font("Courier")
          .fontSize(10)
          .fillColor("#222")
          .text(line.text, { indent: 20 })
          .font("Helvetica")
          .fillColor("#000")
          .moveDown(0.4);
        continue;
      }
    }

    doc.end();
  });
}

// ── DOCX Export ────────────────────────────────────────────────────────────────

const HEADING_LEVELS = {
  1: HeadingLevel.HEADING_1,
  2: HeadingLevel.HEADING_2,
  3: HeadingLevel.HEADING_3,
  4: HeadingLevel.HEADING_4,
  5: HeadingLevel.HEADING_5,
  6: HeadingLevel.HEADING_6,
};

async function exportToDOCX(contentJSON, title = "Document") {
  const lines = flattenContent(contentJSON);

  const paragraphs = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
    }),
    new Paragraph({ text: "" }),
  ];

  for (const line of lines) {
    if (line.kind === "heading") {
      paragraphs.push(
        new Paragraph({
          text: line.text,
          heading: HEADING_LEVELS[line.level] || HeadingLevel.HEADING_2,
        })
      );
      continue;
    }

    if (line.kind === "paragraph") {
      const runs = line.runs.map(
        (r) =>
          new TextRun({
            text: r.text,
            bold: r.bold,
            italics: r.italic,
            underline: r.underline ? {} : undefined,
          })
      );
      paragraphs.push(new Paragraph({ children: runs }));
      continue;
    }

    if (line.kind === "listItem") {
      paragraphs.push(
        new Paragraph({
          text: line.text,
          bullet: { level: 0 },
        })
      );
      continue;
    }

    if (line.kind === "blockquote") {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: line.text, italics: true, color: "555555" })],
          indent: { left: 720 },
        })
      );
      continue;
    }

    if (line.kind === "code") {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: line.text, font: "Courier New", size: 20 })],
          indent: { left: 720 },
        })
      );
      continue;
    }
  }

  const docxDoc = new Document({
    sections: [{ properties: {}, children: paragraphs }],
  });

  return Packer.toBuffer(docxDoc);
}

module.exports = { exportToPDF, exportToDOCX };
