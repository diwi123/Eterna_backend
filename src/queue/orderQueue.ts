import { Queue, Worker, Job } from 'bullmq';
import { DexRouter } from '../router/dexRouter';
import prisma from '../db/client';
import { socketManager } from '../ws/socketManager';

const connection = {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
};

export const orderQueue = new Queue('order-execution', {
    connection,
    defaultJobOptions: {
        attempts: 3,
        backoff: {
            type: 'exponential',
            delay: 1000,
        },
        removeOnComplete: true,
        removeOnFail: 1000,
    },
});

const router = new DexRouter();

const worker = new Worker(
    'order-execution',
    async (job: Job) => {
        console.log(`Worker processing job ${job.id} for order ${job.data.orderId}`);
        const { orderId, amount } = job.data;

        try {
            // 1. Routing
            await updateStatus(orderId, 'routing');
            const quote = await router.getBestQuote(amount);
            await logExecution(orderId, 'Routing completed', quote);

            // 2. Building
            await updateStatus(orderId, 'building', { quote });
            // Simulate building tx...
            await new Promise((resolve) => setTimeout(resolve, 2000));

            // 3. Submitted
            await updateStatus(orderId, 'submitted');
            const txHash = await router.executeTransaction(quote);
            await logExecution(orderId, 'Transaction submitted', { txHash });

            // 4. Confirmed
            await updateStatus(orderId, 'confirmed', { txHash });

            // Update DB
            await prisma.userOrder.update({
                where: { id: orderId },
                data: {
                    status: 'confirmed',
                    result: { txHash, quote } as any
                },
            });

            return { txHash, quote };

        } catch (error: any) {
            console.error(`Order ${orderId} failed:`, error);
            if (job.attemptsMade >= job.opts.attempts!) {
                await updateStatus(orderId, 'failed', { error: error.message });
                await prisma.userOrder.update({
                    where: { id: orderId },
                    data: {
                        status: 'failed',
                        result: { error: error.message }
                    },
                });
            }
            throw error; // Triggers retry
        }
    },
    {
        connection,
        concurrency: 10,
        limiter: {
            max: 100,
            duration: 60000, // 1 minute
        },
    }
);

worker.on('failed', async (job: Job | undefined, err: Error) => {
    console.error(`Job ${job?.id} failed:`, err);
});

worker.on('ready', () => {
    console.log('Worker is ready and connected to Redis.');
});

worker.on('error', (err) => {
    console.error('Worker error:', err);
});

async function updateStatus(orderId: string, status: any, details?: any) {
    socketManager.sendUpdate(orderId, { orderId, status, details });
}

async function logExecution(orderId: string, message: string, details?: any) {
    await prisma.executionLog.create({
        data: {
            orderId,
            message,
            details: details || {},
        },
    });
}
