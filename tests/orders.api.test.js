const request = require('supertest');
const h = require('./helpers');
const app = require('../src/app');
const { sequelize, Order, OrderItem, Product } = h;

beforeAll(() => sequelize.sync({ force: true }));
beforeEach(() => h.clearDb());
afterAll(() => sequelize.close());

describe('API: заказы', () => {
  test('POST /api/orders создаёт заказ, уменьшает stock и считает totalAmount', async () => {
    const user = await h.createUser();
    const product = await h.createProduct({ price: 100, stock: 10 });

    const res = await request(app)
      .post('/api/orders')
      .send({ userId: user.id, items: [{ productId: product.id, quantity: 3 }] });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('pending');
    expect(Number(res.body.data.totalAmount)).toBe(300);
    expect(res.body.data.items).toHaveLength(1);

    await product.reload();
    expect(product.stock).toBe(7);
  });

  test('POST /api/orders с несуществующим userId возвращает 400 и не создаёт заказ', async () => {
    const product = await h.createProduct();

    const res = await request(app)
      .post('/api/orders')
      .send({ userId: 99999, items: [{ productId: product.id, quantity: 1 }] });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(await Order.count()).toBe(0);
    expect(await OrderItem.count()).toBe(0);
  });

  test('POST /api/orders с несуществующим productId возвращает 400 и откатывает транзакцию', async () => {
    const user = await h.createUser();
    const valid = await h.createProduct({ stock: 10 });

    const res = await request(app)
      .post('/api/orders')
      .send({
        userId: user.id,
        items: [
          { productId: valid.id, quantity: 2 },
          { productId: 99999, quantity: 1 },
        ],
      });

    expect(res.status).toBe(400);
    expect(await Order.count()).toBe(0);
    expect(await OrderItem.count()).toBe(0);
    await valid.reload();
    expect(valid.stock).toBe(10);
  });

  test('GET /api/orders/:id возвращает заказ с пользователем, позициями и товарами', async () => {
    const user = await h.createUser({ email: 'customer@example.com' });
    const product = await h.createProduct({ sku: 'SKU-X', name: 'Gadget' });
    const order = await h.createOrder(user.id);
    await h.createOrderItem(order.id, product.id);

    const res = await request(app).get(`/api/orders/${order.id}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('customer@example.com');
    expect(res.body.data.items[0].product.sku).toBe('SKU-X');
    expect(res.body.data.items[0].product.name).toBe('Gadget');
  });

  test('DELETE /api/orders/:id возвращает 204 и каскадно удаляет позиции', async () => {
    const user = await h.createUser();
    const product = await h.createProduct();
    const order = await h.createOrder(user.id);
    await h.createOrderItem(order.id, product.id);

    const res = await request(app).delete(`/api/orders/${order.id}`);

    expect(res.status).toBe(204);
    expect(await Order.count()).toBe(0);
    expect(await OrderItem.count()).toBe(0);
    expect(await Product.count()).toBe(1);
  });

  test('POST /api/orders без userId возвращает 400', async () => {
    const product = await h.createProduct();

    const res = await request(app)
      .post('/api/orders')
      .send({ items: [{ productId: product.id, quantity: 1 }] });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(await Order.count()).toBe(0);
  });

  test('POST /api/orders не изменяет stock, если заказ не создан из-за ошибки', async () => {
    const user = await h.createUser();
    const product = await h.createProduct({ stock: 5 });

    const res = await request(app)
      .post('/api/orders')
      .send({ userId: user.id, items: [{ productId: product.id, quantity: 10 }] });

    expect(res.status).toBe(400);
    await product.reload();
    expect(product.stock).toBe(5);
    expect(await Order.count()).toBe(0);
  });
});