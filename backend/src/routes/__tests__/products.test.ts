import express, { NextFunction, Request, Response } from 'express';
import request from 'supertest';

// The real role, approval and ownership checks run; only the token, the
// database rows and the controllers behind them are replaced.
jest.mock('../../middleware/auth', () => ({
  ...jest.requireActual('../../middleware/auth'),
  authenticateJWT: (req: Request, _res: Response, next: NextFunction) => {
    const [role, id] = String(req.headers['x-user']).split(':');
    Object.assign(req, { user: { id: Number(id), role } });
    next();
  },
}));

jest.mock('../../middleware/rateLimiting', () => {
  const pass = (_req: Request, _res: Response, next: NextFunction) => next();
  return { searchRateLimit: pass, generalRateLimit: pass, uploadRateLimit: pass };
});

jest.mock('../../models/User', () => ({
  __esModule: true,
  default: {
    findByPk: jest.fn(async (id: number) => ({ status: id === 3 ? 'pending' : 'approved' })),
  },
}));

jest.mock('../../models/Product', () => ({
  __esModule: true,
  default: { findByPk: jest.fn(async () => ({ supplierId: 2 })) },
}));

jest.mock('../../controllers/productsController', () => {
  const noContent = jest.fn((_req: Request, res: Response) => res.sendStatus(204));
  return new Proxy(
    { __esModule: true },
    { get: (target, key) => Reflect.get(target, key) ?? noContent }
  );
});

import productsRouter from '../products';

describe('product permissions', () => {
  const app = express();
  app.use(express.json());
  app.use('/products', productsRouter);

  const product = { name: 'Bearing', description: 'Steel', price: 150, category: 'components' };
  const send = (method: 'post' | 'put' | 'delete', path: string, user: string) =>
    request(app)[method](path).set('x-user', user).send(product);

  // Product 1 belongs to supplier 2; supplier 3 is still pending.
  it.each([
    ['an administrator', 'admin:1', 204],
    ['its approved supplier', 'supplier:2', 204],
    ['another approved supplier', 'supplier:4', 403],
    ['a pending supplier', 'supplier:3', 403],
    ['a buyer', 'customer:5', 403],
  ])('answers %s editing a product (%s) with %i', async (_who, user, status) => {
    await send('put', '/products/1', user).expect(status);
  });

  it.each([
    ['admin:1', 403],
    ['supplier:2', 204],
    ['supplier:3', 403],
  ])('answers %s creating a product with %i', async (user, status) => {
    await send('post', '/products', user).expect(status);
  });

  it.each([
    ['admin:1', 204],
    ['supplier:2', 403],
  ])('answers %s deleting a product with %i', async (user, status) => {
    await send('delete', '/products/1', user).expect(status);
  });

  it('still validates what an administrator sends', async () => {
    await request(app)
      .put('/products/1')
      .set('x-user', 'admin:1')
      .send({ ...product, price: -1 })
      .expect(400);
  });
});
