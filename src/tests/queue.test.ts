import { orderQueue } from '../queue/orderQueue';

describe('OrderQueue', () => {
    afterAll(async () => {
        await orderQueue.close();
    });

    test('should add job to queue', async () => {
        const job = await orderQueue.add('test-job', { orderId: 'test-123', amount: 100 });
        expect(job.id).toBeDefined();
    });
});
