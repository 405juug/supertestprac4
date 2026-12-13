process.env.NODE_ENV = 'test'

const models = require('../src/models')

const { User, Category, Product, Order, OrderItem } = models

let seq = 0
const next = () => ++seq;

const createUser = (overrides = {}) => 
    User.create({ name: 'Test User', email: `user${next()}@example.com`, ...overrides });

const createCategory = (overrides = {}) => {
    const n = next();
    return Category.create({ name: `Category ${n}`, slug: `category-${n}`, ...overrides});
}

const createProduct = async (overrides = {}) => {
    const categoryId = overrides.categoryId !== undefined ? overrides.categoryId : (await createCategory()).id
    const n = next();
    return Product.create({
        name: `Product ${n}`,
        sku: `SKU-${n}`,
        price: 100,
        stock: 10,
        ...overrides,
        categoryId,
    })
}

const createOrder = (userId, overrides = {}) => Order.create({ userId, ...overrides })

const createOrderItem = (orderId, productId, overrides = {}) => 
    OrderItem.create({ orderId, productId, quantity: 1, unitPrice: 100, ...overrides })

const clearDb = async () => {
    await OrderItem.destroy({ where: {} });
    await Order.destroy({ where: {} });
    await Product.destroy({ where: {} });
    await Category.destroy({ where: {} });
    await User.destroy({ where: {} });
}

module.exports = {
    ...models,
    createUser, createCategory, createProduct, createOrder, createOrderItem, clearDb
}