# Plan. Explore. Learn.
## A New Operating System for Software Quality

Software quality still runs on a model that fragments insight and slows delivery. Critical signals stay scattered across teams, tools, and conversations while deterministic testing forces testers to wait for clear expected behaviors before they can confidently move.

We’re building a different approach.

**Project Ashlar** is a modern web platform connecting test strategy, exploratory execution, and intelligent analysis in one system helping leadership teams focus investment on the highest-risk areas, improve decision quality, and build a clearer view of product state over time.


## Project Structure

```
├── client/              # React + Tailwind frontend (Vite)
    ├── src/
        ├── components/
            ├── Footer.tsx
            ├── Nav.tsx
│   │   ├── App.tsx
    ├── App.css
│   │   ├── main.tsx
│   │   └── index.css
│   ├── public/
│   ├── vite.config.ts
│   └── package.json
├── server/              # Node.js Express backend
│   ├── src/
        ├── init-db.ts
│   │   ├── server.ts
│   │   └── db.ts
│   ├── tsconfig.json
│   └── package.json
└── package.json         # Root monorepo config
```

## Prerequisites

- Node.js 18.x or higher
- npm 9.x or higher
- PostgreSQL 12 or higher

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

### Environment Variables

Update `.env` files in both `client/` and `server/` directories:

**server/.env**:
```
DB_HOST=localhost
DB_USER=postgres
DB_PASSWORD=your_password
DB_NAME=ashlar_db
DB_PORT=5432
PORT=3000
SESSION_SECRET=replace_with_a_long_random_secret
```

**client/.env**:
```
REACT_APP_API_URL=http://localhost:3000/api
```

Initialize an empty PostgreSQL database and tables:
```bash
npm --prefix server run init-db
```

Initialization creates the Plan and Explore schema and configures UTC; it does not insert sample data. The [seed.sql](./server/sql/seed.sql) script is an optional development fixture with fictional sample products, Plan relationships and ACC placements, a Stockroom risk, and Explore releases, missions, sessions, observations, debriefs, and feedback. Run it only through `npm run seed`, which requires explicit database confirmation and tears down/rebuilds the application schema first. Deploy targets never apply fictional sample data. The fixture uses stable UUIDv4 IDs and a generated migration-session UUID for audit columns, and deliberately fails on duplicate rows rather than silently skipping them. The configured PostgreSQL user must have permission to create databases and tables. Normal API audit actor UUIDs are anonymous, signed session-cookie identifiers rather than user records.

The schema includes Plan entities (`Product`, `Attribute`, `Component`, `Capability`, and `Risk`), their relationships and ACC placements, and Explore entities (`Release`, `Mission`, `MissionCapability`, `Session`, `Observation`, and `Feedback`), including capability and observation links. `ChangeSource` accepts the union of the categories named by the two model documents (`anonymous`, `client`, `system`, and `migration`).

Initialization does not automatically migrate rows from the previous lowercase `products` table. Back up or explicitly migrate existing product data before switching an existing database to the new API/schema.

To remove the model schema and its data, set `CONFIRM_DB_TEARDOWN` to the exact configured database name and run `npm --prefix server run teardown-db`. For example, in PowerShell:
```powershell
$env:CONFIRM_DB_TEARDOWN = 'ashlar_db'
npm --prefix server run teardown-db
```
Teardown removes the application tables, views, indexes, and functions but leaves the PostgreSQL database itself in place. It is destructive and intended only for development/test databases.

## Development

Run both frontend and backend simultaneously:
```bash
npm run dev
```

Or run them separately:
```bash
npm run client      # React dev server on http://localhost:5173
npm run server      # Express server on http://localhost:3000
```

## Product workspace

The React workspace uses Tailwind CSS and connects to the Express API through Vite's `/api` proxy. Products, Product Map data, Risk Assessments, Missions, Releases, exploration sessions, observations, debriefs, and feedback are loaded from and saved to PostgreSQL through the Express API. Updates use version checks to prevent overwriting concurrent changes; mission scope changes are reviewed before a new exploration, and session charter snapshots preserve the original scope. Learn is informational content, not business data. `sessionStorage` is used only to remember the selected Product for navigation.

## Building

Build both applications without starting services:
```bash
npm run build
```

## Build and deployment targets

The root build runner provides separate targets for building, preparing the database, and managing the locally launched web services:

| Target | Command | Behavior |
| --- | --- | --- |
| Build | `npm run build` | Builds the client and server. |
| Development fixture | `npm run seed` | Tears down the application schema, creates a fresh schema, and applies fictional sample data. Development only; requires `CONFIRM_DB_TEARDOWN` to exactly match `DB_NAME`. |
| Stop | `npm run stop` | Stops only the API and web processes launched by this runner. |
| Remove | `npm run remove` | Stops managed services, tears down the application schema, and removes client/server build output. Requires `CONFIRM_DB_TEARDOWN` to exactly match `DB_NAME`. |
| Full deployment | `npm run deploy:full` | Builds both apps, tears down and recreates an empty schema, then starts the API and production-preview web server. Requires `CONFIRM_DB_TEARDOWN` to exactly match `DB_NAME`. |
| Lite deployment | `npm run deploy:lite` | Builds both apps, tears down and recreates the schema without sample data, then starts the API and production-preview web server. Requires `CONFIRM_DB_TEARDOWN` to exactly match `DB_NAME`. |
| Database only | `npm run deploy:db` | Tears down and recreates the schema without sample data; does not build or start web services. Requires `CONFIRM_DB_TEARDOWN` to exactly match `DB_NAME`. |
| Web only | `npm run deploy:web` | Builds and starts the API and production-preview web server without modifying the database. Requires an already initialized database. |

The web server is Vite's production preview on port 5173, with `/api` proxied to Express on port 3000. The runner stores its PID metadata and logs under `~/.ashlar/runtime/` (on Windows, under the user home directory) so `stop` only targets managed processes. A process is stopped only if its saved PID still has the expected command line. The runner does not stop PostgreSQL itself or remove the database.

For `seed`, `remove`, and any deployment target that rebuilds the database, use the configured database name as the explicit confirmation. In PowerShell:
```powershell
$env:CONFIRM_DB_TEARDOWN = 'ashlar_db'
npm run deploy:full
Remove-Item Env:CONFIRM_DB_TEARDOWN
```

The `seed` and database deployment targets stop services managed by the build runner, then recreate the application schema before seeding or initializing it; they do not stop PostgreSQL or drop the PostgreSQL database itself. Direct `npm --prefix server run init-db` initializes the schema without seed data.

## API Endpoints

- `GET /api/health` - Health check with a UTC timestamp.
- `GET /api/products` - Lists active products and their active attributes, components, and capabilities. Includes each product's `rowVersion`.
- `POST /api/products` - Creates a product from `name`, `description`, and `teamName`.
- `POST /api/products/:productId/changes` - Creates a new product version from the supplied editable fields and required `rowVersion`. A stale version returns HTTP 409; a missing or invalid version returns HTTP 400.

Product SQL is isolated in `ProductDao`. Product changes and the corresponding versioned relationship rows are applied in one transaction; the prior rows remain in history as inactive. The API assigns each visitor an eight-hour, SameSite=Lax signed session cookie (Secure in production) and validates the session UUID submitted with mutations against that signed cookie before writing audit fields. Mutation bodies cannot set `CreatedBy` or `LastEditedBy`.

## Technologies

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS
- **Backend**: Express, TypeScript, Node.js
- **Database**: PostgreSQL
- **Tools**: npm workspaces, Concurrently

## License

MIT
