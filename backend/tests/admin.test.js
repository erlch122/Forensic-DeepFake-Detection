const request = require('supertest');
const app = require('../index');
const { User, sequelize } = require('../models');

describe('Admin Powers', () => {
  let adminToken, managerToken, userId;

  beforeAll(async () => {
    await sequelize.sync({ force: true });

    // Create admin
    await User.create({
      username: 'adminuser',
      email: 'admin@test.com',
      password: 'AdminPass123!',
      role: 'admin'
    });

    // Create manager
    await User.create({
      username: 'manageruser',
      email: 'manager@test.com',
      password: 'ManagerPass123!',
      role: 'manager'
    });

    // Login as admin
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'adminuser', password: 'AdminPass123!' });
    adminToken = adminLogin.body.accessToken;

    // Login as manager
    const managerLogin = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'manageruser', password: 'ManagerPass123!' });
    managerToken = managerLogin.body.accessToken;
  });

  it('admin can list all users', async () => {
    const res = await request(app)
      .get('/api/auth/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.users)).toBe(true);
  });

  it('admin can create a new user', async () => {
    const res = await request(app)
      .post('/api/auth/admin/create-user')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'newuser',
        email: 'newuser@test.com',
        password: 'UserPass123!',
        role: 'analyst'
      });
    expect(res.statusCode).toBe(201);
    expect(res.body.user.username).toBe('newuser');
    userId = res.body.user.id;
  });

  it('admin can deactivate a user', async () => {
    const res = await request(app)
      .delete(`/api/auth/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/deactivated/i);
  });

  it('admin can list all managers', async () => {
    const res = await request(app)
      .get('/api/auth/managers')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.managers)).toBe(true);
  });

  it('admin can get system stats', async () => {
    const res = await request(app)
        .get('/api/auth/admin/stats')
        .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.users.total).toBeDefined(); 
  });

  it('manager cannot access admin endpoints', async () => {
    const res = await request(app)
      .get('/api/auth/users')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(res.statusCode).toBe(403);
  });

  describe('Manager Powers', () => {
    let analystToken, managerCaseId, analystCaseId, analystId;

    beforeAll(async () => {
        // Create analyst assigned to manager
        const manager = await User.findOne({ where: { username: 'manageruser' } });
        const analyst = await User.create({
        username: 'analystuser',
        email: 'analyst@test.com',
        password: 'AnalystPass123!',
        role: 'analyst',
        managerId: manager.id
        });
        analystId = analyst.id;

        // Login as analyst
        const analystLogin = await request(app)
        .post('/api/auth/login')
        .send({ identifier: 'analystuser', password: 'AnalystPass123!' });
        analystToken = analystLogin.body.accessToken;
    });

    it('manager can create a case', async () => {
        const res = await request(app)
        .post('/api/cases')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ title: 'Manager Case', description: 'Case by manager' });
        expect(res.statusCode).toBe(201);
        managerCaseId = res.body.case.id;
    });

    it('analyst can create a case assigned to manager', async () => {
        const res = await request(app)
        .post('/api/cases')
        .set('Authorization', `Bearer ${analystToken}`)
        .send({ title: 'Analyst Case', description: 'Case by analyst' });
        expect(res.statusCode).toBe(201);
        analystCaseId = res.body.case.id;
    });

    it('manager can see their own and their analysts\' cases', async () => {
        const res = await request(app)
        .get('/api/cases')
        .set('Authorization', `Bearer ${managerToken}`);
        expect(res.statusCode).toBe(200);
        const caseIds = res.body.cases.map(c => c.id);
        expect(caseIds).toContain(managerCaseId);
        expect(caseIds).toContain(analystCaseId);
    });

    it('manager can view upload history', async () => {
        const res = await request(app)
        .get('/api/history')
        .set('Authorization', `Bearer ${managerToken}`);
        expect(res.statusCode).toBe(200);
        expect(Array.isArray(res.body.uploads)).toBe(true);
    });

    it('manager can view dashboard stats', async () => {
        const res = await request(app)
        .get('/api/history/stats')
        .set('Authorization', `Bearer ${managerToken}`);
        expect(res.statusCode).toBe(200);
        expect(res.body.total).toBeDefined();
    });

    it('manager cannot access admin endpoints', async () => {
        const res = await request(app)
        .get('/api/auth/users')
        .set('Authorization', `Bearer ${managerToken}`);
        expect(res.statusCode).toBe(403);
    });
    });



    afterAll(async () => {
        await sequelize.close();
    });
});



