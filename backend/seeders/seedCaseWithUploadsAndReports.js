#!/usr/bin/env node
/**
 * backend/scripts/seedCaseWithUploadsAndReports.js
 *
 * Usage:
 *   node scripts/seedCaseWithUploadsAndReports.js \
 *     --caseCode=CASE-2025-0001 \
 *     --title="Demo Case" \
 *     --uploads=3 \
 *     --reports=2 \
 *     --userId=91b5d2eb-e3cc-4a67-8236-34bc9e5bfe53 \
 *     --basePath=uploads
 *
 * Notes:
 * - If --userId is omitted, the script uses the first user it finds in DB.
 * - All DB writes are performed in a single transaction.
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const path = require('path');

// Adjust this import if your models index is elsewhere:
const { sequelize, Case, Upload, Report, User } = require('../models');

// --- minimal flag parser (no dependencies) ---
function parseArgs() {
  const out = {};
  for (const raw of process.argv.slice(2)) {
    if (!raw.startsWith('--')) continue;
    const eq = raw.indexOf('=');
    if (eq === -1) {
      out[raw.slice(2)] = true;
    } else {
      const k = raw.slice(2, eq);
      const v = raw.slice(eq + 1);
      out[k] = v;
    }
  }
  return out;
}

async function resolveUserId(passedUserId, tx) {
  if (passedUserId) return passedUserId;
  const anyUser = await User.findOne({ attributes: ['id'], transaction: tx });
  if (!anyUser) {
    throw new Error('No users found. Create a user first or provide --userId=<uuid>.');
  }
  return anyUser.id;
}

function buildUploadPayload({ userId, caseId, humanCaseId, index, basePath }) {
  const ext = index % 2 === 0 ? 'jpg' : 'mp4';
  const mime = ext === 'jpg' ? 'image/jpeg' : 'video/mp4';
  const originalName = `evidence_${index + 1}.${ext}`;
  const filename = `${humanCaseId}_upload_${index + 1}.${ext}`;
  const filePath = path.posix.join(basePath, humanCaseId, filename);

  return {
    userId,
    caseId,
    humanCaseId,
    filename,
    originalName,
    filePath,
    fileSize: 1024 * (index + 1),
    mimeType: mime,
    uploadOrder: index + 1,
    status: 'completed',
    analysisResult: { notes: 'Seeded upload', index },
    confidenceScore: 0.85,
    isDeepfake: false,
    processingTime: 250 + index * 10
  };
}

function buildReportPayloads({ userId, upload, perUpload, basePath }) {
  const items = [];
  for (let i = 0; i < perUpload; i++) {
    const type = i % 3 === 0 ? 'full' : i % 3 === 1 ? 'summary' : 'technical';
    const title = `Report #${i + 1} for ${upload.originalName} (${type})`;
    const filename = `${path.parse(upload.filename).name}_report_${i + 1}.pdf`;
    const filePath = path.posix.join(basePath, upload.humanCaseId, 'reports', filename);

    items.push({
      uploadId: upload.id,
      caseId: upload.caseId,
      userId,
      title,
      filePath,
      fileSize: 2048 * (i + 1),
      reportType: type,
      metadata: { generatedBy: 'seed-script', forUpload: upload.id },
      isShared: false
    });
  }
  return items;
}

async function main() {
  const args = parseArgs();

  const caseCode = args.caseCode || args.case || `CASE-${Date.now()}`;
  const caseTitle = args.title || 'Sample Case';
  const caseDescription = args.description || 'Seeded case for manual testing.';
  const uploadsCount = Number(args.uploads || 3);
  const reportsPerUpload = Number(args.reports || 2);
  const userIdArg = args.userId || null;
  const basePath = args.basePath || 'uploads';

  if (!Number.isFinite(uploadsCount) || uploadsCount <= 0) {
    throw new Error('--uploads must be a positive integer');
  }
  if (!Number.isFinite(reportsPerUpload) || reportsPerUpload <= 0) {
    throw new Error('--reports must be a positive integer');
  }

  const tx = await sequelize.transaction();

  try {
    const userId = await resolveUserId(userIdArg, tx);

    // 1) Create Case (UUID PK, human-readable caseId field)
    const theCase = await Case.create({
      caseId: caseCode,
      title: caseTitle,
      description: caseDescription,
      createdBy: userId,
      status: 'active',
      priority: 'medium',
      metadata: { seeded: true }
    }, { transaction: tx });

    // 2) Create Uploads
    const uploads = [];
    for (let i = 0; i < uploadsCount; i++) {
      const upload = await Upload.create(
        buildUploadPayload({
          userId,
          caseId: theCase.id,          // FK to Cases.id (UUID)
          humanCaseId: theCase.caseId, // denormalized human-readable ID
          index: i,
          basePath
        }),
        { transaction: tx }
      );
      uploads.push(upload);
    }

    // 3) Create Reports for each Upload
    let totalReports = 0;
    for (const upload of uploads) {
      const reportsPayload = buildReportPayloads({
        userId,
        upload,
        perUpload: reportsPerUpload,
        basePath
      });
      await Report.bulkCreate(reportsPayload, {
        transaction: tx,
        validate: true
      });
      totalReports += reportsPayload.length;
    }

    await tx.commit();

    // Output summary
    console.log('✅ Seed complete.');
    console.log('Case:', { id: theCase.id, caseId: theCase.caseId, title: theCase.title });
    console.log(`Uploads created: ${uploads.length}`);
    console.log(
      uploads.map(u => ({
        id: u.id,
        originalName: u.originalName,
        filePath: u.filePath,
        uploadOrder: u.uploadOrder
      }))
    );
    console.log(`Reports created: ${totalReports}`);
    process.exit(0);
  } catch (err) {
    await tx.rollback();
    console.error('❌ Seed failed. Transaction rolled back.');
    console.error(err?.message || err);
    process.exit(1);
  }
}

main();
