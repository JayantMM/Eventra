# Eventra – Event Ticket Booking Platform

A full-stack event discovery and ticket booking application built with **FastAPI, React, Tailwind CSS, and SQLAlchemy**.

Eventra allows users to discover upcoming events, search and filter events, book tickets, manage their bookings, and cancel eligible bookings. Administrators can manage event listings through protected APIs.

## Features

### Authentication
- User registration and login.
- JWT-based token authentication.
- Password hashing.
- Authenticated user profile endpoint.
- Role-based administrator access.

### Event Management
- Create, update, and delete events (Admin only).
- View upcoming events.
- Search events by name and venue.
- Filter by category, date range, and ticket price.
- Sort and paginate event results.
- Retrieve individual event details.
- Validate unique event codes.

### Ticket Booking
- Authenticated ticket booking.
- Validate ticket quantities and available seats.
- Prevent booking of events that have already started.
- Store booking details and total ticket price.
- View personal bookings.
- Cancel eligible bookings.
- Restore available seats after successful cancellation.
- Prevent unauthorized and duplicate cancellations.

## Technology Stack

| Component | Technology |
|---|---|
| Backend | Python, FastAPI |
| ORM | SQLAlchemy |
| Database | SQLite / PostgreSQL |
| Authentication | JWT |
| Password Security | bcrypt |
| Frontend | React 18 |
| Styling | Tailwind CSS 4 |
| Build Tool | Vite |
| HTTP Client | Axios |
| Routing | React Router |
| Backend Testing | Pytest |
| Frontend Testing | Vitest, React Testing Library |

## Project Structure

```text
Eventra/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── database.py
│   │   └── main.py
│   ├── tests/
│   └── requirements.txt
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
├── prompts/
├── screenshots/
├── test-reports/
└── README.md
```

## Local Setup and Installation

### Prerequisites

- Python 3.12
- Node.js and npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/JayantMM/Eventra.git
cd Eventra
```

### 2. Backend setup

Open a terminal inside the project root.

```powershell
cd backend

python -m venv venv

.\venv\Scripts\Activate.ps1

python -m pip install -r requirements.txt
```

### 3. Configure environment variables

Create a `.env` file inside the `backend` directory.

```env
DATABASE_URL=sqlite:///./eventra.db
JWT_SECRET_KEY=replace-with-a-secure-random-secret
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

For production, use a securely generated JWT secret and a persistent database configuration.

PostgreSQL can be configured using the `DATABASE_URL` environment variable.

### 4. Start the backend

From the `backend` directory:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8002
```

Backend URL:

`http://127.0.0.1:8002`

Interactive API documentation:

`http://127.0.0.1:8002/docs`

Health check:

`http://127.0.0.1:8002/api/health`

### 5. Frontend setup

Open another terminal.

```powershell
cd frontend

npm install

npm run dev
```

Frontend URL:

`http://localhost:5173`

## API Documentation

Base URL: `http://127.0.0.1:8002`

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Authenticate and obtain JWT |
| GET | `/api/auth/me` | Get authenticated user |

### Events

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/events` | Create event (Admin) |
| GET | `/api/events` | List, search, filter and sort events |
| GET | `/api/events/{event_id}` | Get event details |
| PUT | `/api/events/{event_id}` | Update event (Admin) |
| DELETE | `/api/events/{event_id}` | Delete event (Admin) |

Event listing supports search, name, venue, category, start date, end date, minimum price, maximum price, sorting, and pagination.

### Bookings

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/bookings` | Create a ticket booking |
| GET | `/api/bookings/my` | List current user's bookings |
| GET | `/api/bookings/{booking_id}` | Get booking details |
| POST | `/api/bookings/{booking_id}/cancel` | Cancel an eligible booking |

For exact request and response schemas, refer to the interactive Swagger documentation at `/docs`.

## Database

Eventra uses SQLAlchemy for database access.

- SQLite is the default persistent database.
- PostgreSQL is supported through the configured database URL and psycopg driver.
- Database tables are initialized when the FastAPI application starts.
- User, event, and booking data are stored in database tables.

## Testing

The following automated test results were obtained during development.

### Backend

- Framework: Pytest
- Tests passed: 59
- Tests failed: 0

### Frontend

- Framework: Vitest
- Test files passed: 11
- Tests passed: 34
- Tests failed: 0

### Overall

**93 automated tests passed, with 0 failures.**

One Starlette deprecation warning was reported in the backend test run.

## Screenshots

Application screenshots will be maintained in the `screenshots/` directory.

## My AI Usage

AI tools were used as development assistants during the implementation of Eventra.

**AI tool used:** ChatGPT (OpenAI).

Areas where AI assistance was used included:

- Discussing application architecture and development approaches.
- Understanding API implementation and validation requirements.
- Assisting with test-case design and debugging.
- Troubleshooting backend and frontend integration issues.
- Reviewing code and identifying potential improvements.
- Preparing technical documentation.

**Developer responsibility:**

AI-generated suggestions were reviewed and evaluated during development. The implementation, testing, debugging, and final verification were part of the development workflow.

**Reflection:**

Using AI assistance helped accelerate troubleshooting, improve understanding of testing practices, and explore implementation approaches. It was particularly useful for identifying edge cases and improving the development workflow. It also reinforced the importance of reviewing generated suggestions and validating functionality through actual tests.

Original AI conversation exports will be maintained in the `prompts/` directory in accordance with the assessment instructions.

## Future Improvements

- Additional automated integration testing.
- Production deployment and monitoring.
- Improved database migration management.
- Additional security and performance testing.

## Author

**Jayant Mohan Moger**

GitHub: https://github.com/JayantMM/Eventra

---

*Eventra – Event Discovery and Ticket Booking Platform.*
