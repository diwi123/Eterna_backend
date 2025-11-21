import fastify from 'fastify';
import websocket from '@fastify/websocket';
import { orderRoutes } from './routes/orders';

const server = fastify({ logger: false });

server.register(websocket);
server.register(orderRoutes, { prefix: '/api/orders' });

const start = async () => {
    try {
        const port = parseInt(process.env.PORT || '3000');
        await server.listen({ port, host: '0.0.0.0' });
        console.log(`Server listening on port ${port}`);
    } catch (err) {
        server.log.error(err);
        process.exit(1);
    }
};

if (require.main === module) {
    start();
}

export default server;
