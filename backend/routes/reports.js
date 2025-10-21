const express = require('express');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');
const { Report, Upload, Case, User } = require('../models');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

/* ------------------------------ Utilities ------------------------------ */

function pct(v) {
  if (v == null) return 0;
  const n = typeof v === 'number' ? v : parseFloat(v);
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(100, n <= 1 ? Math.round(n * 100) : Math.round(n)));
}
function prettyBytes(n) {
  const b = Number(n || 0);
  if (!b) return '0 B';
  const u = ['B','KB','MB','GB','TB'];
  const i = Math.floor(Math.log(b)/Math.log(1024));
  return `${(b/Math.pow(1024,i)).toFixed(2)} ${u[i]}`;
}
function safeText(s) {
  return (s == null || s === '') ? '—' : String(s);
}
function fileExists(p) {
  try { fs.accessSync(p, fs.constants.R_OK); return true; } catch { return false; }
}
function toAbsFromProject(relOrAbs) {
  if (!relOrAbs) return null;
  const norm = String(relOrAbs).replace(/\\/g, '/');
  return path.isAbsolute(norm) ? norm : path.resolve(path.join(__dirname, '..'), norm);
}

/* ------- pagination helpers ------ */

function pageBottom(doc) {
  return doc.page.height - doc.page.margins.bottom;
}
function ensureSpace(doc, needPx) {
  if (doc.y + needPx > pageBottom(doc)) doc.addPage();
}
function spacer(doc, px) {
  // modest spacing so we don’t create accidental blanks
  doc.moveDown(Math.max(0.1, px / 14));
}

/* ------------------------ drawing primitives --------------------- */

const FONT   = 'Helvetica';
const FONT_B = 'Helvetica-Bold';
const H1     = 14;  // title
const H2     = 11;  // section
const BASE   = 9;   // body
const SMALL  = 8;   // captions

function drawSectionHeader(doc, text, colW) {
  ensureSpace(doc, 26);
  const y = doc.y;
  doc.font(FONT_B).fontSize(H2).fillColor('#111318')
     .text(text, doc.page.margins.left, y, { width: colW, lineBreak: false });
  doc.moveTo(doc.page.margins.left, y + 14)
     .lineTo(doc.page.margins.left + colW, y + 14)
     .strokeColor('#e5e7eb')
     .lineWidth(1)
     .stroke();
  doc.y = y + 20;
  doc.font(FONT).fontSize(BASE).fillColor('#111318');
}

function drawBar(doc, x, w, h, valuePct, label, showValue = true) {
  const labelH = 14;
  ensureSpace(doc, labelH + h + 8);
  const startY = doc.y;

  doc.font(FONT_B).fontSize(SMALL).fillColor('#374151')
     .text(label, x, startY, { lineBreak: false });
  const barY = startY + 10;

  doc.save();
  doc.roundedRect(x, barY, w, h, h/2).fillColor('#f3f4f6').fill();
  const fillW = Math.max(0, Math.min(w, Math.round((valuePct/100) * w)));
  const color = valuePct >= 70 ? '#dc2626' : valuePct >= 40 ? '#f97316' : '#64748b';
  doc.roundedRect(x, barY, fillW, h, h/2).fillColor(color).fill();
  doc.restore();

  if (showValue) {
    doc.font(FONT).fontSize(SMALL).fillColor('#111318')
       .text(`${valuePct}%`, x + w + 8, barY - 2, { lineBreak: false });
  }
  doc.y = barY + h + 6;
}

function drawInfoBox(doc, items, colW) {
  // Two-column measured layout (no 'continued' to avoid overlap)
  const pad = 10;
  const labelW = 100;
  const valueW = colW - (pad * 2) - labelW - 8;

  const rowHeights = items.map(([label, value]) => {
    const v = safeText(value);
    const h = Math.max(14, doc.heightOfString(v, { width: valueW }));
    return h + 6;
  });
  const totalH = rowHeights.reduce((a, b) => a + b, 0) + pad * 2;

  ensureSpace(doc, totalH);
  const x = doc.page.margins.left;
  const y = doc.y;

  doc.save();
  doc.roundedRect(x, y, colW, totalH, 4).fillColor('#f9fafb').fill()
     .strokeColor('#e5e7eb').stroke();
  doc.restore();

  let cy = y + pad;
  items.forEach(([label, value], i) => {
    const rowH = rowHeights[i];
    doc.font(FONT).fontSize(SMALL).fillColor('#6b7280')
       .text(safeText(label), x + pad, cy + 1, { width: labelW, lineBreak: false });
    doc.font(FONT).fontSize(SMALL).fillColor('#111318')
       .text(safeText(value), x + pad + labelW + 8, cy, { width: valueW });
    cy += rowH;
  });

  doc.y = y + totalH + 2;
}

function drawKVTable(doc, rows, colW) {
  const labelW = 120;
  const valueW = colW - labelW - 24;
  const cellPadding = 8;

  rows.forEach(([k, v], idx) => {
    const kText = safeText(k);
    const vText = safeText(v);

    const vHeight = doc.heightOfString(vText, { width: valueW });
    const rowH = Math.max(22, vHeight + cellPadding * 2);

    ensureSpace(doc, rowH);
    const y0 = doc.y;
    const x = doc.page.margins.left;

    if (idx % 2 === 0) {
      doc.save();
      doc.rect(x, y0, colW, rowH).fillColor('#f9fafb').fill();
      doc.restore();
    }

    doc.font(FONT).fontSize(SMALL).fillColor('#6b7280')
       .text(kText, x + cellPadding, y0 + cellPadding, { width: labelW - cellPadding, lineBreak: false });
    doc.font(FONT).fontSize(SMALL).fillColor('#111318')
       .text(vText, x + labelW + cellPadding, y0 + cellPadding, { width: valueW - cellPadding });

    doc.y = y0 + rowH;
  });
}

function drawTwoImages(doc, leftImg, rightImg, colW, boxH, gutter = 16) {
  const boxW = (colW - gutter) / 2;
  ensureSpace(doc, boxH + 28);
  const x1 = doc.page.margins.left;
  const x2 = x1 + boxW + gutter;
  const y = doc.y;

  doc.font(FONT).fontSize(SMALL).fillColor('#6b7280')
     .text('Manipulation Heatmap', x1, y, { width: boxW, lineBreak: false });
  doc.font(FONT).fontSize(SMALL).fillColor('#6b7280')
     .text('Confidence Map', x2, y, { width: boxW, lineBreak: false });

  const imgY = y + 10;

  const drawOne = (img, x) => {
    if (img && fileExists(img)) {
      doc.save();
      doc.roundedRect(x, imgY, boxW, boxH, 4).clip();
      doc.image(img, x, imgY, { fit: [boxW, boxH], align: 'center', valign: 'center' });
      doc.restore();
    } else {
      doc.roundedRect(x, imgY, boxW, boxH, 4).strokeColor('#d1d5db').stroke();
      doc.font(FONT).fontSize(SMALL).fillColor('#9ca3af').text('Not available', x + 8, imgY + 8, { lineBreak: false });
    }
  };

  drawOne(leftImg, x1);
  drawOne(rightImg, x2);

  doc.y = imgY + boxH + 6;
}

function drawBullets(doc, items, colW) {
  items.forEach((line) => {
    const txt = safeText(line);
    const textW = colW - 14;
    const h = Math.max(14, doc.heightOfString(txt, { width: textW }));

    ensureSpace(doc, h + 6);
    const y = doc.y;
    const x = doc.page.margins.left;

    doc.save();
    doc.circle(x + 3, y + 5, 2).fillColor('#111318').fill();
    doc.restore();

    doc.font(FONT).fontSize(SMALL).fillColor('#374151')
       .text(txt, x + 10, y, { width: textW });

    doc.y = y + h + 2;
  });
}

/* --------------------------- PDF generation --------------------------- */

async function generatePDFReport(upload, { title, comments, generatedBy, caseRecord }) {
  const meta = upload.metadataAnalysis || {};
  const tru  = upload.truforAnalysis || {};
  const non  = upload.nonescapeAnalysis || {};

  const previewAbs = toAbsFromProject(upload.filePath);
  const heatmapAbs = toAbsFromProject(tru.heatmap_path);
  const confmapAbs = toAbsFromProject(tru.confidence_path);

  const caseFolder = String(upload.caseId || caseRecord?.id || 'uncased');
  const reportsDir = path.resolve(path.join(__dirname, '..', 'reports', caseFolder));
  await fsp.mkdir(reportsDir, { recursive: true });

  const filename = `upload-${upload.id}-report.pdf`;
  const filePath = path.join(reportsDir, filename);

  // Buffering is fine even without footers; it won’t add pages by itself.
  const doc = new PDFDocument({
    size: 'A4',
    margin: 40,
    bufferPages: true
  });

  const out = fs.createWriteStream(filePath);
  doc.pipe(out);

  // Base typography (elegant + smaller, consistent)
  doc.font(FONT).fontSize(BASE).fillColor('#111318');

  const colW = doc.page.width - (doc.page.margins.left + doc.page.margins.right);

  /* ------------------------------- Header ------------------------------- */
  doc.font(FONT_B).fontSize(H1).text('Deepfake Analysis Report', { lineBreak: false });
  spacer(doc, 16);

  drawInfoBox(doc, [
    ['Generated', new Date().toLocaleString()],
    ['Analyst',  safeText(generatedBy?.username)],
    ['Case ID',  safeText(caseRecord?.caseId || caseRecord?.id)]
  ], colW);
  spacer(doc, 8);

  /* ------------------------------- Summary ------------------------------ */
  drawSectionHeader(doc, 'Analysis Summary', colW);
  spacer(doc, 2);

  doc.font(FONT).fontSize(BASE).fillColor('#374151')
     .text(`Upload ID: ${upload.id}`, { width: colW })
     .text(`File: ${safeText(upload.originalName || upload.filename)}`, { width: colW })
     .text(`Type: ${safeText(upload.mimeType)}  •  Size: ${prettyBytes(upload.fileSize)}`, { width: colW });
  spacer(doc, 8);

  const tfPct = pct(tru.score ?? tru.confidence);
  const nePct = pct(non.confidence);
  const risk  = Math.round(((meta.risk_score || 0) * 100));
  const barW = Math.min(320, colW - 60);

  drawBar(doc, doc.page.margins.left, barW, 9, tfPct, 'TruFor Detection Score');
  drawBar(doc, doc.page.margins.left, barW, 9, nePct, 'Nonescape Confidence');
  drawBar(doc, doc.page.margins.left, barW, 9, risk,  'Metadata Risk Level');
  spacer(doc, 6);

  /* ----------------------------- Media preview -------------------------- */
  drawSectionHeader(doc, 'Media Preview', colW);
  spacer(doc, 2);

  const previewH = 190;
  ensureSpace(doc, previewH + 8);
  if (previewAbs && fileExists(previewAbs)) {
    doc.save();
    doc.roundedRect(doc.page.margins.left, doc.y, colW, previewH, 4).clip();
    doc.image(previewAbs, doc.page.margins.left, doc.y, { fit: [colW, previewH], align: 'center', valign: 'center' });
    doc.restore();
    doc.y += previewH;
  } else {
    doc.roundedRect(doc.page.margins.left, doc.y, colW, 130, 4).strokeColor('#d1d5db').stroke();
    doc.font(FONT).fontSize(SMALL).fillColor('#9ca3af').text('Preview not available', doc.page.margins.left + 8, doc.y + 8, { lineBreak: false });
    doc.y += 130;
  }
  spacer(doc, 8);

  /* -------------------------------- Metadata ---------------------------- */
  drawSectionHeader(doc, 'Metadata Analysis', colW);
  spacer(doc, 2);

  const ex = meta.exif_data || {};
  const fileInfo = meta.file_info || {};
  const rows = [
    ['Device',      [ex.Make, ex.Model].filter(Boolean).join(' ') || '—'],
    ['Created',     ex.DateTimeOriginal || ex.CreateDate || '—'],
    ['Modified',    ex.ModifyDate || '—'],
    ['Resolution',  (ex.ImageWidth && ex.ImageHeight) ? `${ex.ImageWidth} × ${ex.ImageHeight}` : '—'],
    ['GPS Location',(ex.GPSLatitude != null && ex.GPSLongitude != null) ? `${ex.GPSLatitude}, ${ex.GPSLongitude}` : '—'],
    ['File Type',   `${safeText(fileInfo.actual_type)}${fileInfo.extension ? ' (' + fileInfo.extension + ')' : ''}`],
    ['SHA-256',     fileInfo.sha256 ? `${fileInfo.sha256.substring(0, 32)}…` : '—'],
    ['File Size',   prettyBytes(fileInfo.size_bytes || upload.fileSize)]
  ];
  drawKVTable(doc, rows, colW);
  spacer(doc, 6);

  if (Array.isArray(meta.issues) && meta.issues.length) {
    doc.font(FONT_B).fontSize(BASE).fillColor('#8b0000')
       .text('Metadata Issues Detected', { lineBreak: false });
    spacer(doc, 4);
    const bullets = meta.issues.map(it => `${it.type}${it.detail ? ': ' + it.detail : ''}`);
    drawBullets(doc, bullets, colW);
    spacer(doc, 6);
  }

  /* -------------------------- TruFor Analysis --------------------------- */
  if ((heatmapAbs && fileExists(heatmapAbs)) || (confmapAbs && fileExists(confmapAbs))) {
    doc.addPage();
    drawSectionHeader(doc, 'TruFor Forensic Analysis', colW);
    spacer(doc, 3);

    doc.font(FONT).fontSize(BASE).fillColor('#374151')
       .text(`Detection Score: ${tfPct}% • This analysis identifies potential manipulation regions in the media.`, { width: colW });
    spacer(doc, 6);

    drawTwoImages(doc, heatmapAbs, confmapAbs, colW, 160, 16);
    spacer(doc, 6);
  }

  /* ------------------------------- Nonescape ---------------------------- */
  drawSectionHeader(doc, 'Nonescape AI Detection', colW);
  spacer(doc, 3);

  drawInfoBox(doc, [
    ['Confidence Level', `${pct(non.confidence)}%`],
    ['Synthetic Media',  non.is_synthetic ? 'Yes' : 'No'],
    ['Model Type',       safeText(non.model_type || 'Unknown')]
  ], colW);
  spacer(doc, 6);

  /* ------------------------------- Comments ---------------------------- */
  if (comments && comments.trim()) {
    drawSectionHeader(doc, 'Analyst Comments', colW);
    spacer(doc, 2);
    const h = doc.heightOfString(comments, { width: colW });
    ensureSpace(doc, h + 8);
    doc.font(FONT).fontSize(BASE).fillColor('#374151')
       .text(comments, { width: colW, align: 'justify' });
  }

  // Finalize
  doc.end();
  await new Promise((resolve, reject) => {
    out.on('finish', resolve);
    out.on('error', reject);
  });
  const stats = await fsp.stat(filePath);

  return { title, filePath, fileSize: stats.size };
}

/* -------------------------------- Routes -------------------------------- */

// POST /api/reports/generate/:uploadId
router.post('/generate/:uploadId', authenticateToken, async (req, res) => {
  try {
    const { uploadId } = req.params;

    const upload = await Upload.findByPk(uploadId);
    if (!upload) return res.status(404).json({ error: 'Upload not found' });

    const caseRecord = upload.caseId ? await Case.findByPk(upload.caseId) : null;

    const isOwner   = upload.userId && req.user?.id === upload.userId;
    const isCaseOwn = caseRecord?.createdBy && req.user?.id === caseRecord.createdBy;
    const isAdmin   = req.user?.role === 'admin';
    if (!(isOwner || isCaseOwn || isAdmin)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const title = req.body?.title || `Analysis Report — Upload ${upload.id}`;
    const reportData = await generatePDFReport(upload, {
      title,
      comments: req.body?.comments || '',
      generatedBy: req.user,
      caseRecord
    });

    const rep = await Report.create({
      uploadId: upload.id,
      caseId: upload.caseId || null,
      userId: req.user.id,
      title: reportData.title,
      filePath: reportData.filePath,
      fileSize: reportData.fileSize,
      metadata: { generatedAt: new Date().toISOString() }
    });

    res.json({ report: { id: rep.id, title: rep.title, filePath: rep.filePath, fileSize: rep.fileSize, createdAt: rep.createdAt } });
  } catch (err) {
    console.error('Report generation error:', err);
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

// GET /api/reports/:reportId/download
router.get('/:reportId/download', authenticateToken, async (req, res) => {
  try {
    const { reportId } = req.params;
    const rep = await Report.findByPk(reportId);
    if (!rep) return res.status(404).json({ error: 'Report not found' });

    const upload = rep.uploadId ? await Upload.findByPk(rep.uploadId) : null;
    const caseRecord = rep.caseId ? await Case.findByPk(rep.caseId) : null;
    const isOwner   = upload?.userId && req.user?.id === upload.userId;
    const isCaseOwn = caseRecord?.createdBy && req.user?.id === caseRecord.createdBy;
    const isAdmin   = req.user?.role === 'admin';
    if (!(isOwner || isCaseOwn || isAdmin)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const abs = path.resolve(String(rep.filePath));
    if (!fileExists(abs)) return res.status(404).json({ error: 'Report file not found' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${String(rep.title || 'report').replace(/[^a-zA-Z0-9._-]/g,'_')}.pdf"`);
    fs.createReadStream(abs).pipe(res);
  } catch (err) {
    console.error('Report download error:', err);
    res.status(500).json({ error: 'Failed to download report' });
  }
});

// GET /api/reports/case/:caseId
router.get('/case/:caseId', authenticateToken, async (req, res) => {
  try {
    const { caseId } = req.params;
    const caseRecord = await Case.findOne({ where: { id: caseId } });
    if (!caseRecord) return res.status(404).json({ error: 'Case not found' });

    if (!(req.user.role === 'admin' || caseRecord.createdBy === req.user.id)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const reports = await Report.findAll({
      where: { caseId: caseRecord.id },
      order: [['createdAt', 'DESC']]
    });
    res.json({ reports });
  } catch (err) {
    console.error('Case reports error:', err);
    res.status(500).json({ error: 'Failed to fetch case reports' });
  }
});

module.exports = router;
