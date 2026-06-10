# Project Ashlar - 

A modern full-stack web application featuring:
- **Frontend**: React with TypeScript and Vite
- **Backend**: Node.js Express server with TypeScript
- **Database**: MySQL for product persistence
- **Development**: Hot reload and concurrent app startup

## Project Structure

```
├── client/              # React frontend
│   ├── public/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   ├── index.css
│   │   └── components/
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── server/              # Node.js Express backend
│   ├── src/
│   │   ├── server.ts
│   │   ├── db.ts
│   │   └── init-db.ts
│   ├── package.json
│   └── tsconfig.json
└── package.json         # Root monorepo config
```

## Prerequisites

- Node.js 18.x or higher
- npm 9.x or higher
- MySQL 8.0 or higher

## Installation

1. Install root dependencies:
```bash
npm install
```

2. Install workspace dependencies:
```bash
npm run install:all
```

## Configuration

### Database Setup

Create a MySQL database:
```sql
CREATE DATABASE ashlar_db;
```

### Environment Variables

Create or update `server/.env` with your database connection settings:
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=ashlar_db
DB_PORT=3306
PORT=3000
```

> The frontend currently uses the API base URL `http://localhost:3000/api` in `client/src/App.tsx`.

## Development

Run both frontend and backend together:
```bash
npm run dev
```

Or run them separately:
```bash
npm run client      # React dev server on http://localhost:5173
npm run server      # Express backend on http://localhost:3000
```

## Backend Tasks

- `npm run server` - Start the Express backend with `tsx watch src/server.ts`
- `npm run build` - Compile the frontend and backend
- `npm run install:all` - Install dependencies for root, client, and server

## Database Initialization

Initialize the database and ensure the `products` table exists:
```bash
npm --prefix server run init-db
```

## Available API Endpoints

- `GET /api/health` - Server health status
- `GET /api/data` - Example endpoint returning connection status
- `GET /api/products` - Fetch all products from MySQL
- `POST /api/products` - Create a new product record

## Frontend Features

- Home page with hero and feature sections
- Planning page with product creation modal
- Product list page showing products stored in MySQL
- Client-side form validation for product creation

## Technologies

- **Frontend**: React 18, TypeScript, Vite
- **Backend**: Express, TypeScript, Node.js
- **Database**: MySQL 8.0
- **Tools**: npm workspaces, Concurrently, tsx

## License

MIT
