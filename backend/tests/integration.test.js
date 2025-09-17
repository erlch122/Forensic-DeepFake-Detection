const request = require('supertest');
const path = require('path');
const fs = require('fs');
const app = require('../index');
const { User, Case, Upload, sequelize } = require('../models');

describe('Full Integration Flow', () => {
  let userToken;
  let userId;
  let caseId;
  let uploadId;
  let reportId;

  beforeAll(async () => {
    await sequelize.sync({ force: true });

    // Create test user
    const user = await User.create({
      username: 'integrationtest',
      email: 'integration@test.com',
      password: 'TestPass123!'
    });
    userId = user.id;

    // Login to get token
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        identifier: 'integrationtest',
        password: 'TestPass123!'
      });

    userToken = loginRes.body.accessToken;
  });

  it('should complete full workflow: case → upload → analyze → report', async () => {
    // 1. Create case
    const caseRes = await request(app)
      .post('/api/cases')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Integration Test Case',
        description: 'Testing full workflow',
        priority: 'high'
      });

    expect(caseRes.statusCode).toBe(201);
    caseId = caseRes.body.case.id;

    // 2. List cases
    const listCasesRes = await request(app)
      .get('/api/cases')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listCasesRes.statusCode).toBe(200);
    expect(Array.isArray(listCasesRes.body.cases)).toBe(true);

    // 3. Get case details
    const caseDetailRes = await request(app)
      .get(`/api/cases/${caseId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(caseDetailRes.statusCode).toBe(200);
    expect(caseDetailRes.body.case.id).toBe(caseId);

    // 4. Create mock image file for testing
    const testImagePath = path.join(__dirname, 'test-image.jpg');
    const mockImageBuffer = Buffer.from('mock-image-data');
    fs.writeFileSync(testImagePath, mockImageBuffer);

    // 5. Upload file
    const uploadRes = await request(app)
      .post('/api/upload')
      .set('Authorization', `Bearer ${userToken}`)
      .field('caseId', caseId)
      .field('description', 'Test image')
      .attach('image', testImagePath);

    expect(uploadRes.statusCode).toBe(201);
    uploadId = uploadRes.body.upload.id;

    // 6. Get upload details
    const uploadDetailRes = await request(app)
      .get(`/api/upload/${uploadId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(uploadDetailRes.statusCode).toBe(200);
    expect(uploadDetailRes.body.upload.id).toBe(uploadId);

    // 7. Trigger analysis
    const analyzeRes = await request(app)
      .post(`/api/analyze/${uploadId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(analyzeRes.statusCode).toBe(200);

    // 8. Wait for analysis to complete (mock takes ~2 seconds)
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 9. Check analysis status
    const statusRes = await request(app)
      .get(`/api/analyze/${uploadId}/status`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(statusRes.statusCode).toBe(200);
    expect(statusRes.body.status).toBe('completed');

    // 10. Get analysis result
    const resultRes = await request(app)
      .get(`/api/analyze/${uploadId}/result`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(resultRes.statusCode).toBe(200);
    expect(resultRes.body.analysis).toBeDefined();

    // 11. Generate report
    const reportRes = await request(app)
      .post(`/api/reports/generate/${uploadId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Test Report',
        comments: 'This is a test report',
        includeMetadata: true
      });
    expect(reportRes.statusCode).toBe(200);
    reportId = reportRes.body.report.id;

    // 12. Download report
    const downloadRes = await request(app)
      .get(`/api/reports/${reportId}/download`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(downloadRes.statusCode).toBe(200);
    expect(downloadRes.headers['content-type']).toBe('application/pdf');

    // 13. Get all reports for a case
    const reportsForCaseRes = await request(app)
      .get(`/api/reports/case/${caseId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(reportsForCaseRes.statusCode).toBe(200);
    expect(Array.isArray(reportsForCaseRes.body.reports)).toBe(true);

    // 14. Get upload history
    const historyRes = await request(app)
      .get('/api/history')
      .set('Authorization', `Bearer ${userToken}`);
    expect(historyRes.statusCode).toBe(200);
    expect(Array.isArray(historyRes.body.uploads)).toBe(true);

    // 15. Get dashboard stats
    const statsRes = await request(app)
      .get('/api/history/stats')
      .set('Authorization', `Bearer ${userToken}`);
    expect(statsRes.statusCode).toBe(200);
    expect(statsRes.body.total).toBeDefined();

    // 16. Negative test: unauthorized access
    const unauthorizedRes = await request(app)
      .get('/api/cases');
    expect(unauthorizedRes.statusCode).toBe(401);

    // Cleanup
    fs.unlinkSync(testImagePath);
  });

  afterAll(async () => {
    await sequelize.close();
  });
});