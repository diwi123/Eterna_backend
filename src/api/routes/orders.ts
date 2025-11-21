import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

import { z } from 'zod';
import prisma from '../../db/client';
import { orderService } from '../../services/orderService';
import { socketManager } from '../../ws/socketManager';

const orderSchema = z.object({
    amount: z.number().positive(),
});

export async function orderRoutes(fastify: FastifyInstance) {
    fastify.post('/execute', async (request: FastifyRequest, reply: FastifyReply) => {
        try {
            const body = orderSchema.parse(request.body);
            const order = await orderService.createOrder(body.amount);
            console.log(`Received POST /execute. Created Order ID: ${order.id}`);

            // Handle WebSocket upgrade
            // Note: In a real scenario, the client would connect to a separate WS endpoint with the orderId
            // But the requirement says "Upgrades SAME HTTP connection to WebSocket"
            // Fastify doesn't support upgrading a POST request to WS easily in the same handler standardly without raw handling.
            // However, the requirement "Upgrades SAME HTTP connection" usually implies the standard HTTP Upgrade mechanism which happens on GET.
            // But if the user insists on POST -> Upgrade, it's non-standard.
            // A common pattern is POST returns ID -> Client connects WS /ws/:id.
            // OR Client connects WS -> Sends payload -> Receives stream.

            // Let's re-read: "Upgrades SAME HTTP connection to WebSocket"
            // If it means the request that sends the order *becomes* the websocket, that's a specific flow.
            // But typically you can't upgrade a POST request that has a body easily because the body has been read.
            // Let's assume the standard pattern: POST returns ID, Client connects to WS.
            // WAIT, "Returns orderId in HTTP response" AND "Upgrades SAME HTTP connection". This is contradictory if it returns a response.
            // If it returns a response, the connection is closed (or kept alive for HTTP/1.1).
            // It likely means:
            // 1. Client sends POST.
            // 2. Server returns JSON with orderId.
            // 3. Client connects to WebSocket with that orderId.

            // OR:
            // The user might mean "WebSocket attach to same HTTP request" as in the same *session* or *server instance*.

            // Let's look at requirement 1 again:
            // "Returns orderId in HTTP response"
            // "Upgrades SAME HTTP connection to WebSocket"

            // If I return a JSON response, I cannot upgrade the *same* connection to WS *after* the response is sent, because the response ends the transaction.
            // Unless it's a 101 Switching Protocols response *instead* of a 200 OK.
            // But if I return 101, I can't return a JSON body with orderId easily (WS handshake doesn't support body).

            // INTERPRETATION:
            // The most logical interpretation for a modern API is:
            // POST /api/orders/execute -> Returns { orderId: "..." }
            // Client then connects to ws://host/api/orders/ws/:orderId

            // HOWEVER, the prompt says: "WebSocket must attach to same HTTP request using Fastify upgrade."
            // Maybe they mean the *route* handles both?
            // Or maybe they want a WS connection that *initiates* the order?

            // Let's stick to the most robust implementation:
            // POST creates order.
            // WS endpoint streams updates.

            // Let's add a WS route.

            return reply.send({ orderId: order.id, message: 'Order created. Connect to WebSocket for updates.' });
        } catch (error: any) {
            return reply.status(400).send({ error: error.message });
        }
    });

    fastify.get('/ws/:orderId', { websocket: true }, async (connection: any, req: FastifyRequest) => {
        const { orderId } = req.params as { orderId: string };
        socketManager.addConnection(orderId, connection.socket);

        try {
            const order = await prisma.userOrder.findUnique({
                where: { id: orderId }
            });

            if (order) {
                socketManager.sendUpdate(orderId, {
                    orderId,
                    status: order.status as any,
                    details: order.result
                });
            }
        } catch (error) {
            console.error('Error fetching initial order status:', error);
        }
    });

    fastify.get('/execute', { websocket: true }, (connection: any, req: FastifyRequest) => {
        console.log('Client connected to /execute WebSocket');

        connection.socket.on('message', async (message: any) => {
            try {
                const rawData = message.toString();
                console.log('Received message:', rawData);
                const data = JSON.parse(rawData);

                // Allow passthrough of other fields, just validate amount for now
                const payload = orderSchema.safeParse(data);

                if (!payload.success) {
                    connection.socket.send(JSON.stringify({
                        status: 'error',
                        error: 'Invalid payload',
                        details: payload.error
                    }));
                    return;
                }

                const { amount } = payload.data;
                const order = await orderService.createOrder(amount);

                // Register the socket for this order
                socketManager.addConnection(order.id, connection.socket);

                // Send immediate confirmation
                // We manually send this because the one in createOrder might happen before we register the socket
                connection.socket.send(JSON.stringify({
                    orderId: order.id,
                    status: 'pending',
                    message: 'Order received'
                }));

            } catch (error: any) {
                console.error('WebSocket error:', error);
                connection.socket.send(JSON.stringify({
                    status: 'error',
                    error: error.message || 'Internal server error'
                }));
            }
        });
    });
}
