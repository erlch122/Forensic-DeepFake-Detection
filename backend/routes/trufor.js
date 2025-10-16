// backend/routes/trufor.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const fsSync = require('fs');
const { spawn } = require('child_process');

const UPLOAD_BASE = path.join(__dirname, '..', 'uploads', 'trufor_analysis');
fsSync.mkdirSync(UPLOAD_BASE, { recursive: true });

// Multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_BASE),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `trufor-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
  fileFilter: (req, file, cb) => {
    // allow any image mimetype
    if (file && file.mimetype && file.mimetype.startsWith('image/')) {
      return cb(null, true);
    }
    cb(new Error('Only image files are allowed'));
  }
});

/**
 * Run the Python CLI that calls analyze_image_forgery and prints JSON.
 * Make sure backend/trufor_cli.py exists (we provided it).
 */
function runTruForAnalysis(imagePath) {
  return new Promise((resolve, reject) => {
    const pythonScript = path.join(__dirname, '..', 'trufor_cli.py');
    const pythonPath = process.env.PYTHON_PATH || 'python';

    const child = spawn(pythonPath, [pythonScript, imagePath], {
      cwd: path.join(__dirname, '..'),
      windowsHide: true
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (d) => (stdout += d.toString()));
    child.stderr.on('data', (d) => (stderr += d.toString()));

    child.on('error', (err) => {
      return reject(new Error(`Failed to start Python: ${err.message}`));
    });

    child.on('close', (code) => {
      // Always try to parse stdout first (CLI prints JSON to stdout on both success and error)
      if (stdout && stdout.trim()) {
        try {
          const parsed = JSON.parse(stdout);
          // If process exited with non-zero, CLI likely printed {"error": "..."}
          if (code !== 0) {
            const errMsg = parsed.error || parsed.message || JSON.stringify(parsed);
            return reject(new Error(`TruFor CLI error: ${errMsg}`));
          }
          // success
          parsed._raw_stdout = stdout;
          parsed._raw_stderr = stderr;
          return resolve(parsed);
        } catch (parseErr) {
          // stdout isn't JSON — fall through to other checks
        }
      }

      // If stdout didn't contain JSON or parsing failed, fallback to stderr and code
      if (code !== 0) {
        const stderrSnippet = stderr ? stderr.trim() : '(no stderr)';
        return reject(new Error(`Python returned code ${code}. Stderr: ${stderrSnippet}. Stdout: ${stdout ? stdout.trim() : '(no stdout)'}`));
      }

      // If we get here code === 0 but stdout wasn't JSON — that's unexpected
      try {
        const parsed = JSON.parse(stdout || '{}');
        parsed._raw_stdout = stdout;
        parsed._raw_stderr = stderr;
        return resolve(parsed);
      } catch (finalErr) {
        return reject(new Error(`TruFor CLI returned non-JSON output. Stdout: ${stdout.trim()}, Stderr: ${stderr.trim()}`));
      }
    });
  });
}


/**
 * POST /api/trufor/analyze
 * Accepts form-data with field "image"
 */
router.post('/analyze', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, error: 'No image uploaded' });

    const savedPath = path.resolve(req.file.path); // absolute path to uploaded file

    // Run TruFor Python CLI
    const result = await runTruForAnalysis(savedPath);
    // result is expected to include: score, imgsize, map_path, conf_path, npz_path

    // Prepare public URLs and copy heatmaps into uploads folder (so frontend can fetch them)
    const publicOriginal = `/uploads/trufor_analysis/${path.basename(savedPath)}`;

    // helper to copy file if exists and return public URL
    async function copyAndExpose(srcAbsolutePath, suffix) {
      if (!srcAbsolutePath) return null;
      try {
        const src = path.resolve(srcAbsolutePath);
        const exists = fsSync.existsSync(src);
        if (!exists) return null;

        const dstName = `${path.basename(savedPath, path.extname(savedPath))}_${suffix}${path.extname(src) || '.png'}`;
        const dst = path.join(UPLOAD_BASE, dstName);
        await fs.copyFile(src, dst);
        return `/uploads/trufor_analysis/${dstName}`;
      } catch (err) {
        console.warn('Could not copy heatmap:', err);
        return null;
      }
    }

    const mapUrl = await copyAndExpose(result.map_path, 'map');
    const confUrl = await copyAndExpose(result.conf_path, 'conf');
    // Optionally copy npz if you want
    const npzUrl = await copyAndExpose(result.npz_path, 'npz');

    const score = typeof result.score === 'number' ? result.score : parseFloat(result.score || 0);

    const response = {
      success: true,
      data: {
        score,
        isForged: score > 0.5,
        originalImage: publicOriginal,
        heatmap: mapUrl,
        confidenceMap: confUrl,
        rawNpz: npzUrl,
        imgsize: result.imgsize || null,
        debug: {
          stdout: result.stdout || result._raw_stdout,
          stderr: result.stderr || result._raw_stderr
        }
      }
    };

    return res.json(response);

  } catch (err) {
    console.error('TruFor analyze error:', err);
    return res.status(500).json({
      success: false,
      error: 'TruFor analysis failed',
      details: err.message
    });
  }
});

/**
 * GET /api/trufor/status
 * Simple python check
 */
router.get('/status', async (req, res) => {
  try {
    const pythonPath = process.env.PYTHON_PATH || 'python';
    const child = spawn(pythonPath, ['--version']);

    let out = '';
    child.stdout.on('data', d => out += d.toString());
    child.stderr.on('data', d => out += d.toString());

    child.on('close', (code) => {
      if (code === 0) {
        res.json({ status: 'available', python: out.trim() });
      } else {
        res.status(503).json({ status: 'unavailable', error: out.trim() });
      }
    });
  } catch (err) {
    res.status(503).json({ status: 'error', error: err.message });
  }
});

module.exports = router;
