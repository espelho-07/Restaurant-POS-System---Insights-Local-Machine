# Project Details & Complete Documentation

Welcome to the complete, beginner-friendly documentation for the **Restaurant POS System + Insights** project. This document explains everything from how the code works to how different users interact with the system. It is written in simple English to help any non-technical person or beginner developer understand the entire architecture.

---

## 1. Project Overview

### What this project is
This project is a **Local-First Restaurant Point of Sale (POS) and Management System**. It is designed to run locally on a restaurant's computer or server without needing constant internet (except for AI features). It handles billing, kitchen management, waiter ordering, and provides advanced AI-driven business insights.

### Main purpose of the project
To provide small-to-medium restaurants with an enterprise-level management tool that acts as their billing system, kitchen display, and virtual manager. 

### Problem it solves
Most POS systems are expensive, cloud-dependent (stop working if the internet drops), or too complex. This project provides a fast, local system that works across the restaurant's local Wi-Fi network, allowing waiters and kitchen staff to use their own phones/tablets to manage orders in real-time.

### Target users
- **Restaurant Owners/Admins:** For tracking sales and AI insights.
- **Waiters:** For punching orders at tables.
- **Kitchen Staff:** For seeing what to cook on a display.
- **Cashiers:** For generating bills and tracking payments.
- **Customers:** For ordering via QR Codes at the table.

### Type of application
**Full-Stack Web Application** (Local Web App).

---

## 2. Technologies Used

### Frontend Technologies
- **React.js:** A JavaScript library for building the user interface. It makes the website fast and interactive without reloading pages.
- **Vite:** A build tool that makes React development extremely fast. It starts the local server instantly.
- **TypeScript:** A stricter version of JavaScript that catches errors before the code runs.
- **Tailwind CSS:** A styling tool that lets developers design the app using simple class names instead of writing complex CSS files.
- **shadcn/ui & Radix UI:** Pre-built, accessible UI components (like buttons, dialogs, and dropdowns) that look beautiful and work perfectly.

### Backend Technologies
- **Node.js:** Allows JavaScript to run on the server (backend) instead of just in the browser.
- **Express.js:** A simple framework for Node.js used to create the APIs (the bridge between the database and the frontend).

### Database
- **Local JSON File System:** Instead of a complex database like MySQL or MongoDB, this project stores all data in a simple text file (`restaurant-data.json`). This makes it extremely easy to install and backup.

### APIs / AI Tools
- **Google Gemini AI API:** Used to analyze restaurant sales data and suggest profitable combo meals or business insights.

---

## 3. Project Architecture

### Overall Architecture
This is a **Monolithic Client-Server application** running locally.
1. The **Backend (Express)** runs on port `7070` and acts as the brain.
2. The **Frontend (React)** is served by the backend or runs on Vite during development.
3. The **Database** is just a local file that the backend reads and writes to.

### How Frontend and Backend Communicate
The frontend uses `fetch` (standard internet request tool) to call Backend APIs (URLs starting with `/local-api/`). The backend processes the request, reads/writes to the JSON file, and sends JSON data back to the frontend.

### Request/Response Data Flow
1. **User (Waiter)** clicks "Place Order".
2. **Frontend** sends a POST request with order details to `/local-api/secure/orders`.
3. **Backend Middleware** checks if the waiter is logged in (Authentication).
4. **Backend Logic** calculates totals, adds an order number, and saves it to the JSON file.
5. **Backend** responds with "Success".
6. **Frontend** updates the screen to show the new order.

---

## 4. Complete Folder Structure Explanation

Here is what the project folders look like and what they do:

- `/local-server/` **(Backend)**
  - `server.mjs`: **[CRITICAL FILE]** This is the entire backend brain. It contains all APIs, database reading/writing logic, and authentication.
  - `geminiService.mjs`: Contains the logic to talk to Google Gemini AI.
- `/local-data/` **(Database)**
  - `restaurant-data.json`: The actual database file. If you delete this, all restaurant data is lost!
- `/src/` **(Frontend Source Code)**
  - `/components/`: Reusable UI pieces (buttons, cards, navigation bars).
    - `AuthProvider.tsx`: **[CRITICAL FILE]** Manages who is logged in and what role they have.
  - `/pages/`: The actual screens of the app (e.g., `Login.tsx`, `Dashboard.tsx`, `Orders.tsx`).
  - `/lib/`: Helper functions and utilities.
  - `App.tsx`: The main router that connects URLs to specific Pages.
  - `main.tsx`: The entry point that starts the React app.
- `/public/` **(Assets)**: Images, icons, and public files.
- `/dist/` **(Production Build)**: This folder is created when you build the app. It contains the final optimized files that the server sends to the browser.
- `.env`: Environment variables (e.g., Gemini API keys). Keep this secret!
- `package.json`: Lists all the libraries the project needs to run.

---

## 5. Project Flow (VERY IMPORTANT)

### Step-by-Step Execution
1. **Startup:** When you run `npm run start:open`, a script starts the Node.js backend (`server.mjs`). The backend ensures the `local-data` folder exists.
2. **Serving:** The backend serves the compiled React app (`dist/`) to the browser.
3. **Authentication:** 
   - A user opens the app and sees the Login page.
   - For a brand new device, they use default credentials (`admin` / `admin@123`).
   - The backend checks this, realizes it's a default password, and flags `needsPasswordReset`.
   - The frontend forces the user to set a new, secure username and password before letting them in.
4. **Dashboard:** Once logged in, the `AuthProvider` checks their role (Admin, Waiter, Kitchen) and redirects them to their specific screen.
5. **Ordering Flow:**
   - Waiter opens `/waiter`, selects a Table, and adds items.
   - Clicks "Submit". Backend saves the order with status `PLACED`.
   - Kitchen staff looks at `/kitchen`. Their screen automatically pulls the new `PLACED` order. They click "Start Prep" (changes to `PREPARING`) and then "Ready" (changes to `READY`).
   - Waiter serves the food.
   - Customer finishes, Cashier opens `/cashier`, takes cash/card, marks order as `PAID`, and clears the table (changes status to `COMPLETED`).
6. **AI Insights Flow:** Admin opens `/insights`. The frontend sends all historical orders to the backend. The backend forwards them to Gemini AI. Gemini analyzes the data and returns smart suggestions (e.g., "Sell more Coke with Pizza").

---

## 6. Module Wise Explanation

### 1. Waiter POS Module
- **Purpose:** Let waiters take orders quickly.
- **Logic:** Loads menu, allows cart building, ties order to a specific Table ID.
- **Related Files:** `src/pages/OrdersSimulation.tsx`.

### 2. Kitchen Display System (KDS) Module
- **Purpose:** Show chefs what to cook.
- **Logic:** Only fetches orders with status PLACED or PREPARING. Hides COMPLETED orders.
- **Related Files:** `src/pages/KitchenDashboard.tsx`.

### 3. Admin / Manager Dashboard
- **Purpose:** View live revenue, active tables, and business health.
- **Logic:** Aggregates totals from all `COMPLETED` orders for today.
- **Related Files:** `src/pages/Dashboard.tsx`.

### 4. AI Combo Engine
- **Purpose:** Generates "Frequently Bought Together" combos.
- **Logic:** Sends menu list to Gemini AI via backend, asks AI to pair items logically (e.g., Drink + Main Course).
- **Related Files:** `src/pages/ComboEngine.tsx`, `geminiService.mjs`.

---

## 7. Feature Breakdown

- **Role-Based Access Control (RBAC):** 
  - *How it works:* The backend checks the user's role before allowing API calls. The frontend hides pages based on the role.
  - *Files:* `AuthProvider.tsx`, `server.mjs` (`requireRoles` middleware).
- **Forced Password Update on First Login:**
  - *How it works:* If a user logs in with default credentials, a flag `needsPasswordReset` is sent. The UI traps the user on an update form until they change their password.
  - *Files:* `Login.tsx`, `server.mjs` (`/update-credentials` API).
- **QR Code Table Ordering:**
  - *How it works:* Customers scan a QR code mapped to their table. It opens a public menu page. They place an order without logging in. The order goes straight to the KDS.
  - *Files:* `TableOrder.tsx`, `/local-api/public/orders` API.

---

## 8. API Documentation

Here are the most critical APIs (all run locally):

- **`POST /local-api/auth/login`**
  - *Purpose:* Logs in a user.
  - *Body:* `{ "username": "admin", "password": "xyz" }`
  - *Response:* Returns a session `token`, user `role`, and `needsPasswordReset` flag.
- **`POST /local-api/auth/update-credentials`**
  - *Purpose:* Forces password update for new admins.
- **`GET /local-api/secure/orders`**
  - *Purpose:* Gets all orders.
  - *Auth:* Requires Admin, Waiter, Kitchen, or Cashier token.
- **`POST /local-api/secure/orders`**
  - *Purpose:* Creates a new order.
- **`PATCH /local-api/secure/orders/:id`**
  - *Purpose:* Updates an order's status (e.g., PLACED -> PREPARING).
- **`GET /local-api/public/menu`**
  - *Purpose:* Gets the menu for QR code scanning (No Auth required).

---

## 9. Database Documentation

Since it's a local JSON file (`local-data/restaurant-data.json`), the structure looks like this:

- **`auth.users`**: Array of staff members. Fields: `username`, `passwordHash`, `role`, `sessionSecret`.
- **`profile`**: Restaurant details (Name, Table Count).
- **`menuItems`**: The catalog. Fields: `id`, `name`, `price`, `cost`, `category`.
- **`orders`**: All bills. Fields: `id`, `tableId`, `items` (array), `total`, `status` (PLACED/COMPLETED), `paymentStatus` (PAID/UNPAID).
- **`inventory`** & **`cleaningTasks`**: Tracks stock levels and janitor duties.

*Data Flow:* Whenever an API modifies data, the backend calls `writeStore(store)`, which overwrites the JSON file instantly.

---

## 10. Authentication & Security

- **Flow:** User enters username/password -> Backend hashes password -> Compares with DB -> Generates a Token.
- **Token Type:** It's a simple custom Base64 token (`userId:sessionSecret`).
- **Session:** The frontend saves this token in Browser `localStorage`. Every secure API call includes it in the `Authorization: Basic <token>` header.
- **Security:** Passwords are never saved as plain text. They are hashed using `sha256` with a unique `salt` for each user.

---

## 11. Important Business Logic

- **Order Margin Calculation:**
  - Logic: `Margin % = ((Total Price - Total Cost) / Total Price) * 100`.
  - Where it happens: Backend `createOrderPayload` function.
- **Table Clearing Validation:**
  - Logic: You cannot clear a table (mark as COMPLETED) if the `paymentStatus` is `UNPAID`, unless you are a Manager overriding it.
- **AI Decision Flow:**
  - The KDS data is fed to AI. If the AI sees 100 orders of "Burger" but only 5 orders of "Fries", the AI generates a recommendation to "Bundle Fries at a 10% discount".

---

## 12. State Management

- **Global State:** Handled by React Context in `RestaurantDataProvider` and `AuthProvider`. This allows any part of the app to easily access the current user or the menu list.
- **Server State:** Handled by `@tanstack/react-query` (if used) or standard `useEffect` hooks fetching from the local server.
- **Local State:** Component-specific state handled via standard React `useState` (e.g., typing in a search bar).

---

## 13. UI/UX Structure

- **Layout System:** Uses a standard Sidebar + Main Content Area layout for admins. Waiter UI is optimized for mobile (touch-friendly buttons). KDS is optimized for large tablets (grid cards).
- **Theme:** Uses Tailwind utility classes to handle a sleek, modern, glassmorphism design.
- **Navigation:** Handled by `react-router-dom`. Protected routes check user roles before allowing entry.

---

## 14. Configurations & Environment

- **`.env` File:** Stores `GEMINI_API_KEY`. If this is missing, the basic POS works perfectly, but the AI Insight pages will show a warning asking the Admin to configure their key.
- **Network Access:** The app binds to `0.0.0.0`, meaning any phone connected to the same Wi-Fi router can access the app by typing the host computer's IP address (e.g., `192.168.1.5:7070`).

---

## 15. Dependencies Analysis

- **`vite`**: Runs the development environment and builds the app.
- **`express`**: Runs the backend APIs.
- **`lucide-react`**: Provides all the modern icons used in the UI.
- **`recharts`**: Renders the beautiful graphs on the Admin Dashboard.
- **`framer-motion`**: Handles smooth animations (like popups and sliding menus).

---

## 16. How To Run Project

1. **Install Node.js** on your computer.
2. Open terminal in the project folder.
3. **Install Dependencies:** Run `npm install`.
4. **Build Frontend:** Run `npm run build`.
5. **Start System:** Run `npm run start:open`.
   - The backend starts.
   - The frontend is served.
   - Your browser automatically opens `http://127.0.0.1:7070`.

---

## 17. Error Handling

- **Backend:** Uses `try/catch` blocks. If an API fails, it responds with `res.status(500).json({ error: "Message" })`.
- **Frontend:** API requests wrap errors and use a Toast notification library (`sonner`) to show a red popup to the user (e.g., "Failed to save order").

---

## 18. Logging & Debugging

- **Server Logs:** The Node.js server prints basic startup info to the console. Errors are logged directly to the terminal where the server is running.
- **Frontend Logs:** Standard browser `console.log` is used during development.

---

## 19. Performance Analysis

- **Optimization:** Since it is local, network latency is near zero. The database is loaded entirely into RAM on backend startup, making reads instantaneous. Writes are asynchronous to the disk.
- **Risk:** Since the JSON file is read into memory, if a restaurant has 1,000,000 orders, it might consume a lot of RAM. However, for a small restaurant, it will run smoothly for years.

---

## 20. Reusable Components & Utilities

- **`src/components/ui/`**: Contains dozens of reusable pieces like `Button`, `Card`, `Input`, `Dialog`. These follow shadcn/ui patterns and can be used anywhere.
- **Auth Functions**: `signIn()`, `signOut()`, `getRoleHome()` are reused globally to handle user flow.

---

## 21. Hidden/Advanced Functionalities

- **Automated Cleaning Tasks:** When a waiter/cashier "clears" a table after a customer leaves, the system *automatically* generates a background task in the `cleaningTasks` array for the Janitor to wipe that specific table.
- **Network Interface Scanner:** The backend automatically scans the computer's network cards to figure out its own local IP address (`192.168.x.x`), and displays this IP on the dashboard so waiters know what URL to type into their phones.

---

## 22. Potential Issues & Risks

- **JSON Data Corruption:** If the server crashes at the exact millisecond it is saving `restaurant-data.json`, the file could corrupt.
- **No Native Backups:** Currently, the user must manually copy the JSON file to a pendrive to back it up.
- **Concurrency Issues:** If two waiters try to modify the exact same order at the exact same millisecond, the last one to save wins (no complex locking mechanism).

---

## 23. Suggested Improvements

- **Database Upgrade:** Move from JSON to SQLite. SQLite is still a local file but is immune to corruption and handles concurrency perfectly.
- **Cloud Backup:** Add an automated daily backup that emails the JSON file to the owner or uploads it to Google Drive.
- **WebSockets:** Implement `Socket.io` so KDS and Waiter screens update *instantly* without needing to refresh or poll the server.

---

## 24. Deployment & Hosting

- **Environment:** Designed for **On-Premise (Local) Deployment**.
- **Process:** You do not deploy this to AWS or Vercel. Instead, you put the code on a laptop/server physically located inside the restaurant, run `npm run build` and `npm start`, and leave the laptop running.

---

## 25. Complete User Flow

1. **User Opens App:** Waiter opens `192.168.1.5:7070` on their phone browser.
2. **Login:** Enters `waiter1` / `password`.
3. **Takes Order:** Clicks "Table 4", adds 2 Pizzas, 1 Coke. Clicks "Send to Kitchen".
4. **Data Moves:** Phone sends JSON `POST` request to Laptop via Wi-Fi. Laptop backend adds to `orders` array, saves JSON file.
5. **Kitchen:** Chef's tablet (also connected to Wi-Fi) refreshes, sees Table 4 Pizzas. Chef cooks them and taps "Ready".
6. **Billing:** Customer walks to counter. Cashier taps "Table 4", taps "Mark Paid", collects cash. Table is cleared and a Cleaning task is auto-generated.

---

## 26. Developer Notes

- **Best Starting Point:** Read `local-server/server.mjs` first to understand data structure. Then read `src/App.tsx` to see all the routes.
- **Dangerous File:** Modifying the exact structure of `restaurant-data.json` manually can break the backend parser. Always use the APIs to modify data.
- **Critical Logic:** The Auth flow in `AuthProvider.tsx` handles all redirects. If you break this, you get stuck in infinite login loops.

---

## 27. Where To Find What (Cheat Sheet)

- **Backend / APIs:** `local-server/server.mjs`
- **Database File:** `local-data/restaurant-data.json`
- **Frontend Routing:** `src/App.tsx`
- **Login / Auth Logic:** `src/components/AuthProvider.tsx` & `src/pages/Login.tsx`
- **Waiter Order Screen:** `src/pages/OrdersSimulation.tsx`
- **AI Integrations:** `local-server/geminiService.mjs` & `src/pages/MenuIntelligence.tsx`
- **Styling Configuration:** `tailwind.config.ts`

---

## 28. Project Summary

This project is a highly capable, local-first restaurant operating system. 
- **Strengths:** Lightning-fast (zero latency), unaffected by internet outages, extremely rich modern UI, and smart AI integrations.
- **Weaknesses:** Uses a simple JSON file which limits scale to maybe 1-5 restaurant branches before needing a real database.
- **Complexity:** Medium. The frontend is beautifully complex with smooth animations, while the backend is intentionally kept extremely simple.
- **Maintainability:** Very high due to the use of modern standards like React, Tailwind, and local JSON.

---

## Quick Reference 

### 1. Beginner Learning Path
1. Learn how `fetch` talks to Node.js.
2. Review how `local-server/server.mjs` reads a JSON file using `fs.readFileSync`.
3. Understand React Router in `App.tsx`.
4. Play with Tailwind CSS classes to see how the KDS cards change colors.

### 2. Complete System Flow Summary
**UI Click -> React Fetch API -> Node.js Express Route -> Updates Local JSON -> Node.js Sends Response -> React Updates State -> UI Changes.**
