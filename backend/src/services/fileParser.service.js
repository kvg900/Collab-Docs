/**
 * File Parsing Service
 *
 * Converts uploaded PDF / DOCX files into Tiptap-compatible ProseMirror JSON.
 *
 * PDF  → pdf-parse  → plain text → simple paragraph nodes
 * DOCX → mammoth   → HTML       → paragraph / heading / list nodes
 *
 * The resulting JSON can be loaded directly into a Tiptap editor.
 */

const fs = require("fs");
const path = require("path");
const mammoth = require("mammoth");
const pdfParse = require("pdf-parse");
const logger = require("../config/logger");

// ── DOCX ───────────────────────────────────────────────────────────────────────

/**
 * Parse simple mammoth HTML into Tiptap ProseMirror JSON nodes.
 * We handle headings (h1-h6), paragraphs, bold, italic, bullet/ordered lists.
 */
function htmlToTiptapJSON(html) {
  // Very lightweight HTML → Tiptap JSON converter
  // For production consider using a proper parser like node-html-parser
  const nodes = [];
  const lines = html
    .replace(/<br\s*\/?>/gi, "\n")
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    // Headings
    const hMatch = line.match(/^<h([1-6])>(.*?)<\/h[1-6]>$/i);
    if (hMatch) {
      const level = parseInt(hMatch[1], 10);
      const text = stripTags(hMatch[2]);
      if (text) {
        nodes.push({
          type: "heading",
          attrs: { level },
          content: [inlineNode(hMatch[2])],
        });
      }
      continue;
    }

    // List items (ul/ol handled together — simplified)
    const liMatch = line.match(/^<li>(.*?)<\/li>$/i);
    if (liMatch) {
      nodes.push({
        type: "listItem",
        content: [{ type: "paragraph", content: [inlineNode(liMatch[1])] }],
      });
      continue;
    }

    // Plain paragraph
    const pMatch = line.match(/^<p>(.*?)<\/p>$/i);
    const text = pMatch ? pMatch[1] : line;
    const cleaned = stripTags(text);
    if (cleaned) {
      nodes.push({
        type: "paragraph",
        content: [inlineNode(text)],
      });
    }
  }

  if (nodes.length === 0) {
    nodes.push({ type: "paragraph", content: [] });
  }

  return { type: "doc", content: nodes };
}

/** Build a text node with optional bold/italic marks. */
function inlineNode(rawHtml) {
  const marks = [];
  let text = rawHtml;

  if (/<strong>|<b>/i.test(text)) marks.push({ type: "bold" });
  if (/<em>|<i>/i.test(text)) marks.push({ type: "italic" });
  text = stripTags(text);

  const node = { type: "text", text };
  if (marks.length) node.marks = marks;
  return node;
}

function stripTags(html) {
  return html.replace(/<[^>]+>/g, "").trim();
}

async function parseDocx(filePath) {
  const buffer = fs.readFileSync(filePath);
  const { value: html } = await mammoth.convertToHtml({ buffer });
  return htmlToTiptapJSON(html);
}

// ── PDF ────────────────────────────────────────────────────────────────────────

async function parsePdf(filePath) {
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  const lines = data.text.split(/\n/).filter((l) => l.trim().length > 0);

  const content = lines.map((line) => ({
    type: "paragraph",
    content: [{ type: "text", text: line.trim() }],
  }));

  if (content.length === 0) {
    content.push({ type: "paragraph", content: [] });
  }

  return { type: "doc", content };
}

// ── Dispatcher ─────────────────────────────────────────────────────────────────

async function parseFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  try {
    if (ext === ".pdf") return await parsePdf(filePath);
    if (ext === ".docx" || ext === ".doc") return await parseDocx(filePath);
    throw Object.assign(new Error(`Unsupported file type: ${ext}`), { statusCode: 400 });
  } catch (err) {
    logger.error(`parseFile error for ${filePath}: ${err.message}`);
    throw err;
  } finally {
    // Clean up temp file
    try {
      fs.unlinkSync(filePath);
    } catch (_) {}
  }
}

module.exports = { parseFile };
