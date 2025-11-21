import prisma from '../db/client';
import { orderQueue } from '../queue/orderQueue';
import { socketManager } from '../ws/socketManager';

export class OrderService {
    async createOrder(amount: number) {
        // 1. Create order in DB
        const order = await prisma.userOrder.create({
            data: {
                status: 'pending',
            },
        });

        // 2. Add to Queue
        console.log(`Adding order ${order.id} to queue...`);
        await orderQueue.add('execute-order', {
            orderId: order.id,
            amount,
        });
        console.log(`Order ${order.id} added to queue.`);

        // 3. Send initial status
        socketManager.sendUpdate(order.id, {
            orderId: order.id,
            status: 'pending',
        });

        return order;
    }
}

export const orderService = new OrderService();
