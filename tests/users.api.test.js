const request = require('supertest');
const h = require('./helpers');
const app = require('../src/app');
const { sequelize, User } = h;

beforeAll(() => sequelize.sync({ force: true }));
beforeEach(() => h.clearDb());
afterAll(() => sequelize.close());

describe('API: пользователи', () => {
  test('POST /api/users по умолчанию присваивает роль customer', async () => {
    const res = await request(app)
      .post('/api/users')
      .send({ name: 'Ivan', email: 'ivan@example.com' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe('customer');
  });

  test('POST /api/users сохраняет явно заданную роль admin', async () => {
    const res = await request(app)
      .post('/api/users')
      .send({ name: 'Admin', email: 'admin@example.com', role: 'admin' });

    expect(res.status).toBe(201);
    expect(res.body.data.role).toBe('admin');
  });

  test('GET /api/users/:id возвращает пользователя с вложенными заказами и позициями', async () => {
    const user = await h.createUser();
    const product = await h.createProduct();
    const order = await h.createOrder(user.id);
    await h.createOrderItem(order.id, product.id, { quantity: 2 });

    const res = await request(app).get(`/api/users/${user.id}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.orders).toHaveLength(1);
    expect(res.body.data.orders[0].items).toHaveLength(1);
    expect(res.body.data.orders[0].items[0].quantity).toBe(2);
  });

  test('GET /api/users/:id возвращает 404 для несуществующего id', async () => {
    const res = await request(app).get('/api/users/99999');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('DELETE /api/users/:id возвращает 204 и удаляет запись', async () => {
    const user = await h.createUser();

    const res = await request(app).delete(`/api/users/${user.id}`);

    expect(res.status).toBe(204);
    expect(await User.findByPk(user.id)).toBeNull();
  });
});