import { WebSocket } from 'ws';

interface OrderStatus {
    orderId: string;
    status: 'pending' | 'routing' | 'building' | 'submitted' | 'confirmed' | 'failed';
    details?: any;
}

class SocketManager {
    private connections: Map<string, WebSocket> = new Map();

    constructor() {
        // Setup keep-alive interval
        setInterval(() => {
            this.connections.forEach((ws) => {
                if (ws.readyState === WebSocket.OPEN) {
                    ws.ping();
                }
            });
        }, 30000);
    }

    public addConnection(orderId: string, ws: WebSocket) {
        console.log(`Client connected: ${orderId}`);
        this.connections.set(orderId, ws);

        ws.on('close', () => {
            console.log(`Client disconnected: ${orderId}`);
            this.connections.delete(orderId);
        });

        ws.on('pong', () => {
            // Connection is alive
        });
    }

    public sendUpdate(orderId: string, update: OrderStatus) {
        const ws = this.connections.get(orderId);
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(update));
        }
    }
}

export const socketManager = new SocketManager();
