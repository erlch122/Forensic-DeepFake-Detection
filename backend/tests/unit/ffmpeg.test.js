const FFmpegProcessor = require('../../utils/ffmpeg');
const { spawn } = require('child_process');
const fs = require('fs').promises;

// Mock child_process and fs
jest.mock('child_process');
jest.mock('fs', () => ({
  promises: {
    stat: jest.fn(),
    mkdir: jest.fn()
  }
}));

describe('FFmpeg Processor', () => {
  let mockProcess;

  beforeEach(() => {
    jest.clearAllMocks();
    mockProcess = {
      on: jest.fn(),
      stderr: { on: jest.fn() },
      stdout: { on: jest.fn() }
    };
    spawn.mockReturnValue(mockProcess);
  });

  describe('checkFFmpeg', () => {
    it('should return true when FFmpeg is available', async () => {
      // Simulate successful FFmpeg check
      mockProcess.on.mockImplementation((event, callback) => {
        if (event === 'close') callback(0); // Exit code 0 = success
      });

      const result = await FFmpegProcessor.checkFFmpeg();
      
      expect(spawn).toHaveBeenCalledWith('ffmpeg', ['-version']);
      expect(result).toBe(true);
    });

    it('should return false when FFmpeg is not available', async () => {
      // Simulate FFmpeg not found
      mockProcess.on.mockImplementation((event, callback) => {
        if (event === 'error') callback(new Error('Command not found'));
      });

      const result = await FFmpegProcessor.checkFFmpeg();
      expect(result).toBe(false);
    });

    it('should return false when FFmpeg exits with error code', async () => {
      mockProcess.on.mockImplementation((event, callback) => {
        if (event === 'close') callback(1); // Exit code 1 = error
      });

      const result = await FFmpegProcessor.checkFFmpeg();
      expect(result).toBe(false);
    });
  });

  describe('generateThumbnail', () => {
    it('should generate thumbnail with correct FFmpeg arguments', async () => {
      fs.stat.mockResolvedValue({ size: 1024 });
      
      mockProcess.on.mockImplementation((event, callback) => {
        if (event === 'close') callback(0);
      });
      mockProcess.stderr.on.mockImplementation(() => {});

      const result = await FFmpegProcessor.generateThumbnail(
        '/input/image.jpg',
        '/output/thumb.jpg',
        '150x150'
      );

      expect(spawn).toHaveBeenCalledWith('ffmpeg', [
        '-i', '/input/image.jpg',
        '-vf', 'scale=150x150',
        '-q:v', '2',
        '-y',
        '/output/thumb.jpg'
      ]);
      expect(result.success).toBe(true);
      expect(result.path).toBe('/output/thumb.jpg');
      expect(result.size).toBe(1024);
    });

    it('should use default size when not specified', async () => {
      fs.stat.mockResolvedValue({ size: 2048 });
      mockProcess.on.mockImplementation((event, callback) => {
        if (event === 'close') callback(0);
      });
      mockProcess.stderr.on.mockImplementation(() => {});

      await FFmpegProcessor.generateThumbnail('/input.jpg', '/output.jpg');

      expect(spawn).toHaveBeenCalledWith('ffmpeg', expect.arrayContaining([
        '-vf', 'scale=200x200'
      ]));
    });

    it('should reject when FFmpeg fails', async () => {
      mockProcess.on.mockImplementation((event, callback) => {
        if (event === 'close') callback(1);
      });
      mockProcess.stderr.on.mockImplementation((event, callback) => {
        if (event === 'data') callback(Buffer.from('FFmpeg error'));
      });

      await expect(FFmpegProcessor.generateThumbnail('/input.jpg', '/output.jpg'))
        .rejects.toThrow('FFmpeg failed with code 1: FFmpeg error');
    });

    it('should reject when output file is not accessible', async () => {
      fs.stat.mockRejectedValue(new Error('File not found'));
      mockProcess.on.mockImplementation((event, callback) => {
        if (event === 'close') callback(0);
      });
      mockProcess.stderr.on.mockImplementation(() => {});

      await expect(FFmpegProcessor.generateThumbnail('/input.jpg', '/output.jpg'))
        .rejects.toThrow('Thumbnail generated but file not accessible');
    });
  });

  describe('convertImage', () => {
    it('should convert image with specified format', async () => {
      fs.stat.mockResolvedValue({ size: 3072 });
      mockProcess.on.mockImplementation((event, callback) => {
        if (event === 'close') callback(0);
      });
      mockProcess.stderr.on.mockImplementation(() => {});

      const result = await FFmpegProcessor.convertImage(
        '/input.jpg',
        '/output.png',
        'png'
      );

      expect(spawn).toHaveBeenCalledWith('ffmpeg', [
        '-i', '/input.jpg',
        '-f', 'png',
        '-y',
        '/output.png'
      ]);
      expect(result.format).toBe('png');
      expect(result.size).toBe(3072);
    });

    it('should use default PNG format', async () => {
      fs.stat.mockResolvedValue({ size: 2048 });
      mockProcess.on.mockImplementation((event, callback) => {
        if (event === 'close') callback(0);
      });
      mockProcess.stderr.on.mockImplementation(() => {});

      await FFmpegProcessor.convertImage('/input.jpg', '/output.png');

      expect(spawn).toHaveBeenCalledWith('ffmpeg', expect.arrayContaining([
        '-f', 'png'
      ]));
    });
  });

  describe('getImageInfo', () => {
    it('should parse image dimensions from FFmpeg output', async () => {
      const mockOutput = `
Input #0, image2, from 'test.jpg':
  Duration: N/A, bitrate: N/A
    Stream #0:0: Video: mjpeg (Baseline), yuvj420p(pc, bt470bg/unknown/unknown), 1920x1080, 25 tbr, 25 tbn, 25 tbc
      `;

      mockProcess.on.mockImplementation((event, callback) => {
        if (event === 'close') callback(0);
      });
      mockProcess.stderr.on.mockImplementation((event, callback) => {
        if (event === 'data') callback(Buffer.from(mockOutput));
      });

      const result = await FFmpegProcessor.getImageInfo('/test.jpg');

      expect(result.width).toBe(1920);
      expect(result.height).toBe(1080);
    });

    it('should handle FFmpeg output without dimensions', async () => {
      const mockOutput = `Input #0, image2, from 'test.jpg':`;

      mockProcess.on.mockImplementation((event, callback) => {
        if (event === 'close') callback(0);
      });
      mockProcess.stderr.on.mockImplementation((event, callback) => {
        if (event === 'data') callback(Buffer.from(mockOutput));
      });

      const result = await FFmpegProcessor.getImageInfo('/test.jpg');

      expect(result.width).toBeNull();
      expect(result.height).toBeNull();
    });
  });
});