# Solana DEX Routing Engine

A robust backend system for a Solana DEX routing and order execution engine. This system handles market orders, streams real-time status updates via WebSocket, and simulates routing across multiple DEXes (Raydium, Meteora) with a persistent queue system.

## 🚀 Features

- **Market Order Execution**: HTTP endpoint to submit orders.
- **Real-time Updates**: WebSocket streaming for live order status (`pending` -> `routing` -> `building` -> `submitted` -> `confirmed`).
- **Reliable Queuing**: Uses BullMQ + Redis for order processing, concurrency management, and retries.
- **Mock DEX Router**: Simulates realistic routing delays and price comparisons.
- **Persistent Storage**: PostgreSQL database to store order history and execution logs.
- **Robust Error Handling**: Comprehensive logging and error management.

## 🛠️ Tech Stack

- **Runtime**: Node.js (v18+)
- **Language**: TypeScript
- **Framework**: Fastify (High-performance web framework)
- **Database**: PostgreSQL (with Prisma ORM)
- **Queue**: BullMQ (Redis-based)
- **Testing**: Jest

## 📂 Project Structure

```
src/
├── api/
│   ├── routes/         # API route definitions
│   └── server.ts       # Fastify server entry point
├── db/                 # Prisma client initialization
├── queue/              # BullMQ worker and queue setup
├── router/             # Mock DEX routing logic
├── services/           # Business logic (OrderService)
├── tests/              # Jest test suites
└── ws/                 # WebSocket connection manager
```

## ⚙️ Setup & Installation

### 1. Prerequisites
Ensure you have the following installed:
- **Node.js** (v18 or higher)
- **Docker Desktop** (for Redis and PostgreSQL)
- **Git**

### 2. Clone & Install
```bash
# Clone the repository (if applicable)
git clone <repo-url>
cd Order-engine

# Install dependencies
npm install
```

### 3. Environment Configuration
The project uses a `.env` file for configuration. One has been created for you, but ensure it contains:
```env
PORT=3000
DATABASE_URL="postgresql://postgres:Wifipass@5419@localhost:5432/order_engine?schema=public"
REDIS_HOST="localhost"
REDIS_PORT="6379"
```

### 4. Start Infrastructure
Start the required database and cache services using Docker:
```bash
docker-compose up -d
```
*Verify they are running with `docker ps`.*

### 5. Initialize Database
Run the Prisma migrations to create the database schema:
```bash
npx prisma migrate dev --name init
```

### 6. Run the Application
Start the development server:
```bash
npm run dev
```
You should see:
```
Server listening on port 3000
Worker is ready and connected to Redis.
```

## 📡 API Usage

### 1. Execute an Order (HTTP)
Submit a new market order.

- **Endpoint**: `POST http://localhost:3000/api/orders/execute`
- **Body**:
  ```json
  {
    "amount": 100
  }
  ```
- **Response**:
  ```json
  {
    "orderId": "5cdf7eb0-6ad3-4a86-ac86-eb8bbcdd689b",
    "message": "Order created. Connect to WebSocket for updates."
  }
  ```

### 2. Stream Updates (WebSocket)
Connect to the WebSocket to receive real-time updates for your order.

- **URL**: `ws://localhost:3000/api/orders/ws/:orderId`
- **Example**: `ws://localhost:3000/api/orders/ws/5cdf7eb0-6ad3-4a86-ac86-eb8bbcdd689b`

**Expected Stream of Messages:**
1. **On Connect**: Receives current status immediately (e.g., `pending`).
2. **Routing**: `{"status": "routing"}` (Simulates finding best price)
3. **Building**: `{"status": "building", "details": {"quote": {...}}}`
4. **Submitted**: `{"status": "submitted"}`
5. **Confirmed**: `{"status": "confirmed", "details": {"txHash": "..."}}`

## 🧪 Testing

### Run Automated Tests
Execute the full test suite (Unit + Integration):
```bash
npm test
```

### Manual Testing with Postman
1. Import the provided `postman_collection.json`.
2. Run the **POST Execute Order** request.
3. Copy the `orderId` from the response.
4. Paste the `orderId` into the **WebSocket Request** URL.
5. Click **Connect** and watch the messages flow!

## 🔧 Troubleshooting

- **Redis Connection Error**: Ensure Docker is running and the Redis container is up (`docker ps`). Check `REDIS_HOST` and `REDIS_PORT` in `.env`.
- **Database Error**: Ensure the Postgres container is running. Try running `npx prisma migrate reset` if the schema is out of sync.
- **WebSocket Disconnects**: We implemented a heartbeat. If it still disconnects immediately, check if your client supports the WebSocket protocol version (RFC 6455).
- **No Updates**: Check the terminal logs. If you don't see "Worker processing job...", the queue might be stalled. Restart the server.

