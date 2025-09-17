const request = require('supertest');
const app = require('../index');
const { User, Case, Upload, Report, sequelize } = require('../models');
const path = require('path');
const fs = require('fs');

describe('Report Access Control', () => {
  let adminToken, managerToken, analyst1Token, analyst2Token, otherManagerToken;
  let managerId, analyst1Id, analyst2Id, otherManagerId;
  let case1Id, case2Id, case3Id; // case1 by analyst1, case2 by analyst2, case3 by manager
  let upload1Id, upload2Id, upload3Id;
  let report1Id, report2Id, report3Id;

  beforeAll(async () => {
    await sequelize.sync({ force: true });

    // Create admin
    const admin = await User.create({
      username: 'adminuser',
      email: 'admin@test.com',
      password: 'AdminPass123!',
      role: 'admin'
    });

    // Create manager
    const manager = await User.create({
      username: 'manageruser',
      email: 'manager@test.com',
      password: 'ManagerPass123!',
      role: 'manager'
    });
    managerId = manager.id;

    // Create another manager (to test cross-team isolation)
    const otherManager = await User.create({
      username: 'othermanager',
      email: 'othermanager@test.com',
      password: 'OtherManager123!',
      role: 'manager'
    });
    otherManagerId = otherManager.id;

    // Create analyst1 assigned to manager
    const analyst1 = await User.create({
      username: 'analyst1',
      email: 'analyst1@test.com',
      password: 'Analyst1Pass123!',
      role: 'analyst',
      managerId: managerId
    });
    analyst1Id = analyst1.id;

    // Create analyst2 assigned to different manager
    const analyst2 = await User.create({
      username: 'analyst2',
      email: 'analyst2@test.com',
      password: 'Analyst2Pass123!',
      role: 'analyst',
      managerId: otherManagerId
    });
    analyst2Id = analyst2.id;

    // Login all users
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'adminuser', password: 'AdminPass123!' });
    adminToken = adminLogin.body.accessToken;

    const managerLogin = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'manageruser', password: 'ManagerPass123!' });
    managerToken = managerLogin.body.accessToken;

    const analyst1Login = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'analyst1', password: 'Analyst1Pass123!' });
    analyst1Token = analyst1Login.body.accessToken;

    const analyst2Login = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'analyst2', password: 'Analyst2Pass123!' });
    analyst2Token = analyst2Login.body.accessToken;

    const otherManagerLogin = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'othermanager', password: 'OtherManager123!' });
    otherManagerToken = otherManagerLogin.body.accessToken;

    // Create cases
    const case1 = await Case.create({
      caseId: 'CASE-ANALYST1-001',
      title: 'Case by Analyst 1',
      description: 'Test case',
      createdBy: analyst1Id,
      priority: 'medium'
    });
    case1Id = case1.id;

    const case2 = await Case.create({
      caseId: 'CASE-ANALYST2-001',
      title: 'Case by Analyst 2',
      description: 'Test case',
      createdBy: analyst2Id,
      priority: 'medium'
    });
    case2Id = case2.id;

    const case3 = await Case.create({
      caseId: 'CASE-MANAGER-001',
      title: 'Case by Manager',
      description: 'Test case',
      createdBy: managerId,
      priority: 'medium'
    });
    case3Id = case3.id;

    // Create uploads (simplified - no actual file needed for access tests)
    const upload1 = await Upload.create({
      userId: analyst1Id,
      caseId: case1Id,
      humanCaseId: 'CASE-ANALYST1-001',
      filename: 'test1.jpg',
      originalName: 'test1.jpg',
      filePath: '/fake/path1.jpg',
      fileSize: 1000,
      mimeType: 'image/jpeg',
      uploadOrder: 1,
      status: 'completed',
      isDeepfake: false,
      confidenceScore: 0.85,
      processingTime: 5000,
      analysisResult: { summary: 'Analysis complete' }
    });
    upload1Id = upload1.id;

    const upload2 = await Upload.create({
      userId: analyst2Id,
      caseId: case2Id,
      humanCaseId: 'CASE-ANALYST2-001',
      filename: 'test2.jpg',
      originalName: 'test2.jpg',
      filePath: '/fake/path2.jpg',
      fileSize: 1000,
      mimeType: 'image/jpeg',
      uploadOrder: 1,
      status: 'completed',
      isDeepfake: true,
      confidenceScore: 0.92,
      processingTime: 4500,
      analysisResult: { summary: 'Deepfake detected' }
    });
    upload2Id = upload2.id;

    const upload3 = await Upload.create({
      userId: managerId,
      caseId: case3Id,
      humanCaseId: 'CASE-MANAGER-001',
      filename: 'test3.jpg',
      originalName: 'test3.jpg',
      filePath: '/fake/path3.jpg',
      fileSize: 1000,
      mimeType: 'image/jpeg',
      uploadOrder: 1,
      status: 'completed',
      isDeepfake: false,
      confidenceScore: 0.78,
      processingTime: 6000,
      analysisResult: { summary: 'Analysis complete' }
    });
    upload3Id = upload3.id;

    // Create reports
    const report1 = await Report.create({
      uploadId: upload1Id,
      caseId: case1Id,
      userId: analyst1Id,
      title: 'Report for Analyst1 Case',
      filePath: '/fake/reports/report1.pdf',
      fileSize: 5000,
      metadata: { generatedAt: new Date() }
    });
    report1Id = report1.id;

    const report2 = await Report.create({
      uploadId: upload2Id,
      caseId: case2Id,
      userId: analyst2Id,
      title: 'Report for Analyst2 Case',
      filePath: '/fake/reports/report2.pdf',
      fileSize: 6000,
      metadata: { generatedAt: new Date() }
    });
    report2Id = report2.id;

    const report3 = await Report.create({
      uploadId: upload3Id,
      caseId: case3Id,
      userId: managerId,
      title: 'Report for Manager Case',
      filePath: '/fake/reports/report3.pdf',
      fileSize: 4500,
      metadata: { generatedAt: new Date() }
    });
    report3Id = report3.id;
  });

  describe('GET /api/reports/case/:caseId - Report Access Control', () => {
    
    it('analyst1 can see reports for their own case', async () => {
      const res = await request(app)
        .get(`/api/reports/case/${case1Id}`)
        .set('Authorization', `Bearer ${analyst1Token}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.reports).toHaveLength(1);
      expect(res.body.reports[0].id).toBe(report1Id);
    });

    it('analyst1 cannot see reports for analyst2\'s case (different team)', async () => {
      const res = await request(app)
        .get(`/api/reports/case/${case2Id}`)
        .set('Authorization', `Bearer ${analyst1Token}`);
      expect(res.statusCode).toBe(403);
      expect(res.body.error).toMatch(/access denied/i);
    });

    it('analyst2 can see reports for their own case', async () => {
      const res = await request(app)
        .get(`/api/reports/case/${case2Id}`)
        .set('Authorization', `Bearer ${analyst2Token}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.reports).toHaveLength(1);
      expect(res.body.reports[0].id).toBe(report2Id);
    });

    it('analyst2 cannot see reports for analyst1\'s case (different team)', async () => {
      const res = await request(app)
        .get(`/api/reports/case/${case1Id}`)
        .set('Authorization', `Bearer ${analyst2Token}`);
      expect(res.statusCode).toBe(403);
      expect(res.body.error).toMatch(/access denied/i);
    });

    it('manager can see reports for their own case', async () => {
      const res = await request(app)
        .get(`/api/reports/case/${case3Id}`)
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.reports).toHaveLength(1);
      expect(res.body.reports[0].id).toBe(report3Id);
    });

    it('manager can see reports for their analyst\'s case (analyst1)', async () => {
      const res = await request(app)
        .get(`/api/reports/case/${case1Id}`)
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.reports).toHaveLength(1);
      expect(res.body.reports[0].id).toBe(report1Id);
    });

    it('manager cannot see reports for other team\'s cases (analyst2)', async () => {
      const res = await request(app)
        .get(`/api/reports/case/${case2Id}`)
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.statusCode).toBe(403);
      expect(res.body.error).toMatch(/access denied/i);
    });

    it('other manager can see their analyst\'s case (analyst2) but not analyst1\'s', async () => {
      // Can see analyst2's case (their team member)
      const res1 = await request(app)
        .get(`/api/reports/case/${case2Id}`)
        .set('Authorization', `Bearer ${otherManagerToken}`);
      expect(res1.statusCode).toBe(200);
      expect(res1.body.reports).toHaveLength(1);

      // Cannot see analyst1's case (different team)
      const res2 = await request(app)
        .get(`/api/reports/case/${case1Id}`)
        .set('Authorization', `Bearer ${otherManagerToken}`);
      expect(res2.statusCode).toBe(403);
    });

    it('admin can see reports for any case', async () => {
      // Test all three cases
      const res1 = await request(app)
        .get(`/api/reports/case/${case1Id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res1.statusCode).toBe(200);
      expect(res1.body.reports).toHaveLength(1);

      const res2 = await request(app)
        .get(`/api/reports/case/${case2Id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res2.statusCode).toBe(200);
      expect(res2.body.reports).toHaveLength(1);

      const res3 = await request(app)
        .get(`/api/reports/case/${case3Id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res3.statusCode).toBe(200);
      expect(res3.body.reports).toHaveLength(1);
    });

    it('returns 404 for non-existent case', async () => {
      const res = await request(app)
        .get('/api/reports/case/99999999-1234-5678-9012-123456789012')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(404);
      expect(res.body.error).toMatch(/case not found/i);
    });

    it('returns 401 for missing token', async () => {
      const res = await request(app)
        .get(`/api/reports/case/${case1Id}`);
      expect(res.statusCode).toBe(401);
    });

  });

  describe('Analysis Result Access Control', () => {
    
    it('analyst can see their own analysis status', async () => {
      const res = await request(app)
        .get(`/api/analyze/${upload1Id}/status`)
        .set('Authorization', `Bearer ${analyst1Token}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('completed');
    });

    it('analyst can see their own analysis results', async () => {
      const res = await request(app)
        .get(`/api/analyze/${upload1Id}/result`)
        .set('Authorization', `Bearer ${analyst1Token}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.analysis.isDeepfake).toBe(false);
    });

    it('analyst cannot see other analyst\'s analysis results', async () => {
      const res = await request(app)
        .get(`/api/analyze/${upload2Id}/result`)
        .set('Authorization', `Bearer ${analyst1Token}`);
      expect(res.statusCode).toBe(403);
    });

    it('manager can see their team\'s analysis results', async () => {
      const res = await request(app)
        .get(`/api/analyze/${upload1Id}/result`)
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.analysis.isDeepfake).toBe(false);
    });

  });

  afterAll(async () => {
    await sequelize.close();
  });
});