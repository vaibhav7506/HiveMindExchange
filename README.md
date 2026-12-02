# HiveMind Exchange - Prediction Market Platform

A cutting-edge prediction market platform built with 2026 industry standards, featuring real-time trading, automated market making, and modern web architecture.

## 🚀 2026 Tech Stack

### Backend
- **Framework**: ElysiaJS - High-performance web framework built for Bun
- **Runtime**: Bun - Ultra-fast JavaScript runtime
- **Database ORM**: Drizzle ORM - Type-safe SQL toolkit with excellent performance
- **Database**: PostgreSQL
- **Authentication**: Privy - Embedded wallets with Google sign-in (2026 standard)

### Frontend
- **Framework**: React 19 with Vite
- **State Management**: TanStack Query (React Query) - Powerful data fetching and caching
- **API Client**: Custom typed API client (Eden Treaty-ready)
- **Styling**: CSS with modern design patterns
- **Build Tool**: Vite

### Infrastructure
- **Monorepo**: Turborepo
- **Package Manager**: Bun
- **Language**: TypeScript

## 📋 Features

- **Real-time Trading**: Orderbook-based trading with instant matching
- **Position Management**: Track Yes/No positions across markets
- **Balance Management**: Onramp/offramp USD functionality
- **Order History**: Complete trade history tracking
- **Split/Merge**: Convert between positions and USD
- **Auto-refresh**: TanStack Query keeps data up-to-date automatically

## 🛠️ Setup & Installation

### Prerequisites
- Bun runtime (v1.3.11 or later)
- PostgreSQL database
- Privy account (for embedded wallet authentication)

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd prediction-market
```

2. Install dependencies:
```bash
bun install
```

3. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

Required environment variables:
- `DATABASE_URL` - PostgreSQL connection string
- `PRIVY_APP_ID` - Privy application ID (from Privy dashboard)
- `PRIVY_APP_SECRET` - Privy application secret (from Privy dashboard)

Frontend environment variables (in `apps/frontend/.env`):
- `VITE_PRIVY_APP_ID` - Privy application ID

4. Set up the database:
```bash
cd packages/db
bun prisma generate
bun drizzle-kit push
```

5. Seed the database (optional):
```bash
cd apps/backend
bun run seed.ts
```

## 🎯 Running the Application

### Development Mode

Start both backend and frontend:
```bash
bun run dev
```

Or start individually:
```bash
# Backend (port 3000)
cd apps/backend
bun run index-elysia.ts

# Frontend (port 3001)
cd apps/frontend
bun run dev
```

### Production Build

```bash
bun run build
```

### Running Specific Services

```bash
# Backend only
turbo dev --filter=backend

# Frontend only
turbo dev --filter=frontend
```

## 📁 Project Structure

```
prediction-market/
├── apps/
│   ├── backend/          # ElysiaJS backend API
│   │   ├── index-elysia.ts  # Main server file
│   │   ├── auth.ts          # Authentication utilities
│   │   ├── middleware.ts    # Express middleware (legacy)
│   │   └── types.ts         # TypeScript types
│   └── frontend/         # React frontend
│       ├── src/
│       │   ├── components/  # React components
│       │   ├── hooks/       # Custom React hooks (TanStack Query)
│       │   ├── eden.ts      # API client
│       │   └── App.tsx      # Main app component
│       └── index.html
├── packages/
│   ├── db/              # Database package (Drizzle ORM)
│   │   ├── schema.ts       # Database schema
│   │   ├── index.ts        # Database client
│   │   └── drizzle.config.ts
│   ├── eslint-config/   # ESLint configurations
│   ├── typescript-config/ # TypeScript configurations
│   └── ui/              # Shared UI components
└── turbo.json           # Turborepo configuration
```

## 🔧 API Endpoints

### Public Endpoints
- `GET /markets` - Get all markets
- `GET /market?marketId={id}` - Get specific market

### Protected Endpoints (require auth token)
- `POST /order` - Place a trade order
- `GET /balance` - Get user balance
- `GET /positions` - Get user positions
- `POST /history` - Get order history
- `POST /split` - Split USD into Yes/No positions
- `POST /merge` - Merge Yes/No positions into USD
- `POST /onramp` - Add USD to balance
- `POST /offramp` - Withdraw USD from balance

## 🔄 Migration Status

The platform has been upgraded from legacy tech to 2026 standards:

### ✅ Completed
- ✅ Migrated from Express to ElysiaJS
- ✅ Migrated from Prisma to Drizzle ORM
- ✅ Implemented TanStack Query for data fetching
- ✅ Created typed API client structure
- ✅ Set up Bun runtime
- ✅ Migrated to Privy embedded wallets with Google sign-in

### 🚧 In Progress
- 🔄 Full Eden Treaty type-safe integration
- 🔄 Component migration to new API client

### 📋 Planned
- ⏳ WebSocket support for real-time updates
- ⏳ Automated Market Maker (AMM) with LMSR
- ⏳ Advanced security features (rate limiting, input sanitization)
- ⏳ Decentralized oracle integration (Chainlink/Pyth)

## 🧪 Testing

```bash
# Run tests
bun run test

# Run tests for specific package
turbo test --filter=backend
```

## 📝 Development Workflow

1. **Backend Development**:
   - Edit files in `apps/backend/`
   - Backend auto-reloads with Bun
   - API changes update types automatically

2. **Frontend Development**:
   - Edit files in `apps/frontend/src/`
   - Vite provides hot module replacement
   - TanStack Query handles data caching

3. **Database Changes**:
   - Edit schema in `packages/db/schema.ts`
   - Run `bun drizzle-kit push` to apply changes
   - Regenerate types if needed

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🙏 Acknowledgments

- Built with modern 2026 web standards
- Inspired by leading prediction market platforms
- Powered by Bun, ElysiaJS, and Drizzle ORM
