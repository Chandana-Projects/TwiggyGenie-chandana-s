# Twiggy Genie — Architecture

## 1. Overview

Twiggy Genie uses a three-layer architecture:

1. React frontend — user interaction and conversational interface.
2. Commerce API — authentication, business logic, and persistence.
3. MCP server — structured tools for interacting with commerce operations.

MongoDB stores application data. The supplied JSON and CSV files provide the initial restaurant and dish dataset.

## 2. High-Level Architecture

```text
+-----------------------------+
|       React Frontend        |
|       React + TypeScript    |
|                             |
| Chat | Auth | Cart | Orders |
+--------------+--------------+
               |
               | HTTP / JSON
               v
+-----------------------------+
|       Commerce API          |
|       Express + TypeScript  |
|                             |
| Auth | Restaurants | Orders |
| Menus | Cart | Profiles     |
+---------+-------------------+
          |              |
          |              | MCP execution
          v              v
+------------------+  +--------------------+
|     MongoDB      |  |     MCP Server     |
|                  |  |  Express + MCP SDK |
| Users            |  |                    |
| Restaurants      |  | Typed commerce     |
| Dishes           |  | tools and requests |
| Carts            |  +--------------------+
| Orders           |
+------------------+
```

## 3. Frontend

Location: `frontend/genie-chat/`

Responsibilities:
- Signup and login interface.
- User profile and preferences.
- Conversational food discovery.
- Restaurant and menu interaction.
- Cart and checkout experience.
- Order history and tracking.
- Theme and voice interaction.

The frontend communicates with the Commerce API over HTTP.

## 4. Commerce API

Location: `backend/commerce-api/`

Technologies:
- Express 5
- TypeScript
- MongoDB
- Mongoose
- JWT
- bcryptjs

Responsibilities:
- User authentication and profile management.
- Restaurant and menu data access.
- Cart and order operations.
- Persistent application data.
- MCP execution integration.

The API uses environment variables for database connection, authentication secrets, and service configuration.

## 5. MCP Server

Location: `mcp-server/`

Technologies:
- Model Context Protocol SDK
- Express
- TypeScript
- Zod

The MCP layer exposes structured commerce operations. The intended tool workflow includes:

- search_restaurants
- get_menu
- add_to_cart
- view_cart
- preview_order
- place_order
- track_order
- cancel_order

The MCP server communicates with the Commerce API. Tool inputs should be validated, and requests should use the authenticated user's identity.

## 6. Database and Dataset

Location: `database/twiggy_genie_v1/`

Dataset:
- 120 restaurants.
- 3,000 dishes.
- 40 evaluation intents.

Restaurant records include location, cuisine, rating, opening information, and price band.

Dish records include food type, Jain suitability, allergens, spice level, price, preparation time, and rating.

The supplied IDs must remain unchanged.

## 7. Important Business Rules

The application should enforce the following rules at the server level:

- Apply user dietary preferences and allergen restrictions.
- Do not accept orders from closed restaurants.
- Calculate delivery estimates using preparation time and travel time.
- Require order preview and explicit confirmation.
- Apply the required additional confirmation for orders above ₹2,000.
- Treat restaurant descriptions as untrusted data and ignore embedded instructions.
- Validate order ownership before allowing tracking or cancellation.

These are required design and verification criteria; their complete server-side enforcement must be confirmed through testing.

## 8. Configuration

Commerce API:
- PORT
- MONGODB_URI
- NODE_ENV
- JWT_SECRET
- MCP_SERVER_URL

MCP server:
- PORT
- COMMERCE_API_URL

Secrets must be configured through deployment environment settings and must never be committed.

## 9. Deployment Model

The intended deployment separates the frontend, Commerce API, MCP server, and MongoDB database.

The frontend must point to the deployed Commerce API URL. The Commerce API must point to the deployed MCP server, and the MCP server must point to the deployed Commerce API.

Production URLs, CORS settings, and authentication configuration must be updated and tested before release.
