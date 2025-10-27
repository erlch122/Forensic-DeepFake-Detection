# Metadata Analyzer – Full Real-Fixture Tests

These tests require:
- ExifTool available (`tools/exiftool.exe` or in PATH).
- A clean JPEG at `samples/base.jpg`.

Run all tests:
```bash
pytest -q
```

Run only integration (real-fixture) tests:
```bash
pytest -q -m integration
```
