# SAZU SRC Management Portal — Frontend

A web-based Student Representative Council (SRC) Complaint and Suggestion Management Portal developed for **Sa'adu Zungur University (SAZU), Bauchi State, Nigeria**.

The platform provides a centralized digital environment where students can submit complaints and suggestions, access university-related announcements, stay informed about events, and communicate with relevant university representatives and administrative units.

The system also provides dedicated dashboards for SRC members, university administrative units, and system administrators to manage student submissions, monitor activities, and improve communication between students and the university.

## Overview

The SAZU SRC Management Portal is designed to improve student engagement, transparency, accountability, and institutional communication by replacing fragmented complaint-handling processes with a structured digital platform.

The frontend provides an intuitive, responsive interface through which users can access features according to their assigned roles and permissions.

### Key Features

- **Authentication and Authorization:** Secure user authentication and role-based access to platform features.
- **Student Dashboard:** Personalized dashboard for accessing portal services and tracking activities.
- **Complaints Management:** Submit complaints, monitor their status, and follow up on submitted reports.
- **Suggestions Management:** Submit suggestions and ideas aimed at improving the university community.
- **Announcements:** View important university and SRC announcements.
- **Events Management:** Access information about upcoming SRC and university events.
- **Representative Management:** View and manage student representatives.
- **Administrative Dashboards:** Dedicated interfaces for authorized management units to review and handle assigned complaints.
- **Notifications:** Receive relevant updates about activities and complaint status changes.
- **AI-Powered Assistance:** Integrated AI assistant to help users navigate the portal and access relevant information.
- **File Attachments:** Upload and access supporting documents where permitted.
- **Audit and Activity Tracking:** Support administrative transparency and accountability.

## User Roles

The platform supports role-based access for the following user categories:

| Role | Description |
|---|---|
| SUPER_ADMIN | Oversees platform administration and configuration. |
| STUDENT | Submits complaints and suggestions and accesses student services. |
| SRC_MEMBER | Manages SRC-related activities and student representation. |
| CLASS_REP | Supports communication between students and their representatives. |
| ICT_UNIT | Handles complaints and matters assigned to the ICT unit. |
| SECURITY_UNIT | Handles security-related complaints and reports. |
| HOSTEL_MANAGEMENT_UNIT | Handles hostel and accommodation-related complaints. |
| SENATE_UNIT | Handles matters assigned to the Senate unit. |

Access to specific pages, features, and actions depends on the authenticated user's role and permissions.

## Technology Stack

The frontend is built using the following technologies:

- **Next.js** — React framework for building the web application.
- **React** — Component-based user interface development.
- **TypeScript** — Static typing and improved code maintainability.
- **Tailwind CSS** — Utility-first styling and responsive layouts.
- **REST API** — Communication with the backend services.
- **Socket.IO** — Real-time communication and notification updates.
- **Vercel** — Frontend hosting and deployment.

## Project Structure

The application follows the Next.js App Router architecture.

```text
src-management-frontend/
│
├── public/                 # Static assets
│
├── src/
│   ├── app/                # Application routes and layouts
│   ├── components/         # Reusable UI components
│   ├── hooks/              # Custom React hooks
│   ├── lib/                # Utilities and shared configurations
│   ├── services/           # API and external service integrations
│   ├── contexts/           # Application context providers
│   └── types/              # TypeScript definitions
│
├── .env.example            # Example environment configuration
├── .gitignore
├── next.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

*Note: The directory structure above describes the intended organization. Adjust it to match the actual repository structure.*

## Getting Started

Follow these instructions to run the frontend application locally.

### Prerequisites

Ensure the following tools are installed:

- Node.js (LTS version recommended)
- npm, yarn, pnpm, or bun
- Git
- A running instance of the SAZU SRC backend API

### 1. Clone the Repository

```bash
git clone https://github.com/Mahmud2123/src-management-frontend.git
```

### 2. Navigate into the Project

```bash
cd src-management-frontend
```

### 3. Install Dependencies

Using npm:

```bash
npm install
```

### 4. Configure Environment Variables

Copy `.env.example` to `.env.local` in the project root and set the backend URLs for your environment.

Local development:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Production (set these as Vercel environment variables for Production; use the local values above for Development):

```env
NEXT_PUBLIC_API_URL=https://src-management-backend.onrender.com/api
NEXT_PUBLIC_SOCKET_URL=https://src-management-backend.onrender.com
NEXT_PUBLIC_APP_URL=https://srcsazu.com
```

`NEXT_PUBLIC_SOCKET_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_CDN_HOST`, and `NEXT_PUBLIC_SRC_LOGO` are optional. If the socket URL is omitted, the frontend derives the Socket.IO origin from `NEXT_PUBLIC_API_URL`. `NEXT_PUBLIC_API_BASE_URL` is accepted as a legacy alias, but new deployments should set only `NEXT_PUBLIC_API_URL`; the frontend normalizes either an API origin or an `/api` URL to exactly one `/api` prefix.

Do not commit `.env.local` or expose private API keys and secrets in frontend environment variables.

### 5. Start the Development Server

```bash
npm run dev
```

Open the application in your browser:

```text
http://localhost:3000
```

The application will automatically refresh when changes are made to the source files.

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts the development server. |
| `npm run build` | Builds the application for production. |
| `npm run start` | Starts the production server. |
| `npm run lint` | Runs the configured linting checks. |

Run only scripts that are defined in the project's `package.json`.

## Backend Integration

The frontend communicates with the SAZU SRC backend API for authentication, user management, complaints, suggestions, announcements, events, notifications, and other platform services.

**Backend Repository:**  
https://github.com/Mahmud2123/src-management-backend

**Backend API Base URL (Production):**

```text
https://src-management-backend.onrender.com/api
```

**API Documentation (Swagger):**

```text
https://src-management-backend.onrender.com/api/docs
```

The frontend uses HTTP requests for API communication and Socket.IO for supported real-time features.

## Deployment

The frontend is deployed using Vercel.

**Production Application:**  
https://src-management-frontend.vercel.app

**Project Domain:**  
https://srcsazu.com

### Deployment Steps

1. Push the latest changes to the connected GitHub repository.
2. Import the repository into Vercel.
3. Configure the required environment variables.
4. Ensure the backend API is accessible from the deployed frontend.
5. Configure the production domain.
6. Deploy the application.

For additional information, see the [Next.js Deployment Documentation](https://nextjs.org/docs/app/building-your-application/deploying).

## Security Considerations

- Authentication and authorization are enforced through the backend.
- Role-based permissions restrict access to protected functionality.
- Sensitive credentials and API secrets must never be exposed in client-side code.
- User-submitted information and attachments should be handled securely.
- Protected routes and administrative operations must be validated by the backend.
- Production deployments should use HTTPS.

## Project Scope

The project focuses on digitizing SRC-related complaint and suggestion management and improving communication between students and relevant university units.

The platform is developed as a web application and does not include a native Android or iOS application.

## Contributing

Contributions, suggestions, and improvements are welcome.

To contribute:

1. Fork the repository.
2. Create a new feature branch.
3. Implement your changes.
4. Test your changes locally.
5. Submit a pull request describing your contribution.

Please ensure that changes follow the existing project architecture and coding conventions.

## License

This project was developed as an academic and institutional software project for Sa'adu Zungur University.

Unless a separate license is added to this repository, all rights are reserved by the project authors.

---

**Developed for Sa'adu Zungur University (SAZU)**

*Improving student representation, communication, transparency, and accountability through technology.*
