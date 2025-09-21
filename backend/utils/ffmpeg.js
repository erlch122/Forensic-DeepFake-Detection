const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs').promises;

class FFmpegProcessor {
  constructor() {
    this.ffmpegPath = process.env.FFMPEG_PATH || 'ffmpeg';
  }

  // Check if FFmpeg is installed
  async checkFFmpeg() {
    return new Promise((resolve) => {
      const ffmpeg = spawn(this.ffmpegPath, ['-version']);
      ffmpeg.on('close', (code) => {
        resolve(code === 0);
      });
      ffmpeg.on('error', () => {
        resolve(false);
      });
    });
  }

  // Generate thumbnail from image
  async generateThumbnail(inputPath, outputPath, size = '200x200') {
    return new Promise((resolve, reject) => {
      const args = [
        '-i', inputPath,
        '-vf', `scale=${size}`,
        '-q:v', '2',
        '-y',
        outputPath
      ];

      const ffmpeg = spawn(this.ffmpegPath, args);
      
      let errorOutput = '';

      ffmpeg.stderr.on('data', (data) => {
        errorOutput += data.toString();
      });

      ffmpeg.on('close', async (code) => {
        if (code === 0) {
          try {
            const stats = await fs.stat(outputPath);
            resolve({
              success: true,
              path: outputPath,
              size: stats.size
            });
          } catch (error) {
            reject(new Error('Thumbnail generated but file not accessible'));
          }
        } else {
          reject(new Error(`FFmpeg failed with code ${code}: ${errorOutput}`));
        }
      });

      ffmpeg.on('error', (error) => {
        reject(new Error(`FFmpeg spawn error: ${error.message}`));
      });
    });
  }

  // Convert image format (if needed)
  async convertImage(inputPath, outputPath, format = 'png') {
    return new Promise((resolve, reject) => {
      const args = [
        '-i', inputPath,
        '-f', format,
        '-y',
        outputPath
      ];

      const ffmpeg = spawn(this.ffmpegPath, args);
      
      let errorOutput = '';

      ffmpeg.stderr.on('data', (data) => {
        errorOutput += data.toString();
      });

      ffmpeg.on('close', async (code) => {
        if (code === 0) {
          try {
            const stats = await fs.stat(outputPath);
            resolve({
              success: true,
              path: outputPath,
              size: stats.size,
              format
            });
          } catch (error) {
            reject(new Error('Conversion completed but file not accessible'));
          }
        } else {
          reject(new Error(`FFmpeg failed with code ${code}: ${errorOutput}`));
        }
      });

      ffmpeg.on('error', (error) => {
        reject(new Error(`FFmpeg spawn error: ${error.message}`));
      });
    });
  }

  // Get image metadata
  async getImageInfo(inputPath) {
    return new Promise((resolve, reject) => {
      const args = [
        '-i', inputPath,
        '-f', 'null',
        '-'
      ];

      const ffmpeg = spawn(this.ffmpegPath, args);
      
      let output = '';

      ffmpeg.stderr.on('data', (data) => {
        output += data.toString();
      });

      ffmpeg.on('close', (code) => {
        try {
          // Parse FFmpeg output for image info
          const lines = output.split('\n');
          const inputLine = lines.find(line => line.includes('Input #0'));
          const streamLine = lines.find(line => line.includes('Stream #0:0'));
          
          let info = {
            format: null,
            width: null,
            height: null,
            size: null
          };

          if (streamLine) {
            const dimensionMatch = streamLine.match(/(\d+)x(\d+)/);
            if (dimensionMatch) {
              info.width = parseInt(dimensionMatch[1]);
              info.height = parseInt(dimensionMatch[2]);
            }
          }

          resolve(info);
        } catch (error) {
          reject(new Error(`Failed to parse image info: ${error.message}`));
        }
      });

      ffmpeg.on('error', (error) => {
        reject(new Error(`FFmpeg spawn error: ${error.message}`));
      });
    });
  }
}

module.exports = new FFmpegProcessor();