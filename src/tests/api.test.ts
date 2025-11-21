import fastify from 'fastify';
import { orderRoutes } from '../api/routes/orders';
import { orderService } from '../services/orderService';

// Mock orderService
jest.mock('../services/orderService');

describe('API Routes', () => {
    let server: any;

    beforeEach(() => {
        server = fastify();
        server.register(orderRoutes);
    });

    afterEach(() => {
        server.close();
    });

    test('POST /execute should create order', async () => {
        (orderService.createOrder as jest.Mock).mockResolvedValue({ id: 'test-order-id' });

        const response = await server.inject({
            method: 'POST',
            url: '/execute',
            payload: { amount: 100 },
        });

        expect(response.statusCode).toBe(200);
        expect(JSON.parse(response.payload)).toHaveProperty('orderId', 'test-order-id');
    });

    test('POST /execute should validate input', async () => {
        const response = await server.inject({
            method: 'POST',
            url: '/execute',
            payload: { amount: -100 },
        });

        expect(response.statusCode).toBe(400);
    });
});
