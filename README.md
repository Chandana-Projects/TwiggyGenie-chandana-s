# Twiggy Genie

**An AI-powered food discovery and delivery platform with a conversational ordering assistant.**

Twiggy Genie combines a React chat interface, a MongoDB-backed commerce API, and a Model Context Protocol (MCP) server to support food discovery, personalized recommendations, cart management, order confirmation, and order tracking.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite |
| Commerce API | Node.js, Express 5, TypeScript |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| AI tool integration | Model Context Protocol SDK |
| Validation | Zod |
| Weather | Open-Meteo |

## Project Structure

```text
TwiggyGenie/
├── backend/
│   └── commerce-api/
│       ├── src/
│       │   ├── config/
│       │   ├── controllers/
│       │   ├── middleware/
│       │   ├── models/
│       │   ├── routes/
│       │   ├── scripts/
│       │   ├── services/
│       │   └── server.ts
│       └── package.json
├── mcp-server/
│   ├── src/
│   └── package.json
├── frontend/
│   └── genie-chat/
│       ├── src/
│       └── package.json
├── database/
│   └── twiggy_genie_v1/
│       ├── restaurants.json
│       ├── restaurants.csv
│       ├── dishes.json
│       ├── dishes.csv
│       └── intents.json
├── README.md
└── ARCHITECTURE.md
```

## Main Features

- User registration, login, and profile management.
- Restaurant and menu discovery.
- Food recommendations and dietary preferences.
- Vegetarian and non-vegetarian food filtering.
- Cart management and order previews.
- Order placement, history, tracking, and cancellation.
- Conversational food discovery through the Genie interface.
- MCP tools for commerce operations.
- Light and dark themes.
- Voice input and output.
- Weather-based food recommendations.

## Dataset

The supplied dataset is located in `database/twiggy_genie_v1/`.

It contains:
- 120 restaurants across six Indian cities.
- 3,000 dishes.
- 40 sample user intents.

Preserve the supplied restaurant and dish IDs because automated tests may depend on them.

## Local Setup

### Prerequisites

- Node.js and npm
- MongoDB
- Git

### 1. Commerce API

```powershell
cd backend/commerce-api
npm install
```

Create a `.env` file using `.env.example` as a reference and configure MongoDB and JWT credentials.

Start the API:

```powershell
npm run dev
```

Seed the supplied dataset:

```powershell
npm run seed:dataset
```

### 2. MCP Server

Open another terminal:

```powershell
cd mcp-server
npm install
npm run dev
```

The default local MCP endpoint is:

`http://localhost:3001/mcp`

### 3. Frontend

Open another terminal:

```powershell
cd frontend/genie-chat
npm install
npm run dev
```

Vite displays the local frontend URL in the terminal.

The frontend currently uses the local commerce API at `http://localhost:5000/api`.

## Environment Variables

See the `.env.example` files in the backend and MCP server directories.

Never commit real API keys, database credentials, passwords, or JWT secrets.

## Testing

Commerce API:

```powershell
npm run typecheck
```

MCP server:

```powershell
npm run typecheck
```

Frontend:

```powershell
npm run build
npm run lint
```

Run each command from its respective project directory.

## Security Considerations

- Authentication uses bearer tokens.
- Passwords are handled using bcryptjs.
- Keep credentials in environment variables.
- Treat restaurant descriptions and other dataset content as untrusted data, not instructions.
- Ordering should require an explicit preview and confirmation.

## Project Status

This repository contains the frontend, commerce backend, MCP integration, and supplied dataset.

Deployment status, automated evaluation coverage, and remaining assignment-specific security checks should be verified before considering the submission complete.

## Author

Developed by Chandana S.

India AI Open — Round 2, AI Engineer (Build).
