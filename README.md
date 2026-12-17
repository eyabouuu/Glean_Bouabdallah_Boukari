# Glean – Intelligent Restaurant Management Platform

**Glean** is an intelligent restaurant management platform that combines web technologies, artificial intelligence, and mobile communication to simplify restaurant operations and enhance the customer experience.

The project integrates restaurant management features with AI-powered services, including food image classification, a conversational assistant, voice transcription, and SMS notifications.

---

## Overview

Glean aims to provide a centralized platform where restaurant administrators and customers can interact with restaurant services through an intuitive web application.

The platform combines a web interface, a backend API, AI services, and an Android-based SMS gateway.

## Key Features

### Restaurant Management
- Restaurant information management.
- Reservation management.
- Offers and promotions.
- User authentication and profile management.
- Administrative dashboard.

### Artificial Intelligence

- **Food Image Classification:** Uses CLIP-based image classification to identify food categories.
- **Intelligent Assistant:** Provides conversational assistance and responds to user queries.
- **Voice Transcription:** Integrates OpenAI Whisper to convert voice messages into text.

### SMS Integration
- SMS notifications through an Android-based SMS gateway.
- Communication between the Express backend and the Android device.
- HTTP-based gateway integration.
- Network connectivity between the backend server and the mobile device.

### Security
- JWT-based authentication.
- Backend API validation.
- Controlled communication between application components.

---

## System Architecture

The application follows a modular architecture in which the frontend communicates with the backend through REST APIs.

```mermaid
flowchart TD
    A[Web Application] --> B[Express Backend]
    B --> C[Authentication and REST APIs]
    B --> D[AI Services]
    D --> E[CLIP - Food Classification]
    D --> F[Whisper - Voice Transcription]
    D --> G[Conversational Assistant]
    B --> H[Android SMS Gateway]
    H --> I[SMS Notifications]
```

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | Web technologies |
| Backend | Node.js, Express.js |
| Authentication | JWT |
| Food Classification | CLIP |
| Voice Processing | OpenAI Whisper |
| Communication | REST API, HTTP |
| SMS Gateway | Android-based gateway |

## Project Structure

The project is organized into two main application components:

```text
Glean/
├── web/
│   ├── frontend/
│   └── backend/
│
├── README.md
└── .gitignore
```

*Additional AI services and configuration files are maintained according to their respective modules.*

## Installation and Setup

### Prerequisites

- Node.js and npm
- Git
- Python (for Python-based AI services)
- Android device configured as an SMS gateway (for SMS functionality)

### 1. Clone the repository

```bash
git clone <REPOSITORY_URL>
cd Glean
```

### 2. Configure the Backend

Navigate to the backend directory:

```bash
cd web/backend
npm install
```

Create a `.env` file based on the required backend configuration.

Example SMS gateway configuration:

```env
SMS_GATEWAY_URL=http://<ANDROID_DEVICE_IP>:8080
```

Replace `<ANDROID_DEVICE_IP>` with the IP address of the Android device running the SMS gateway.

### 3. Configure the Frontend

Navigate to the frontend directory:

```bash
cd web/frontend
npm install
```

Configure the frontend API URL according to the backend server configuration.

### 4. Launch the Application

Start the backend and frontend using their respective project scripts.

```bash
npm run dev
```

*The exact startup commands depend on the scripts defined in each module's `package.json`.*

---

## SMS Communication Workflow

The SMS integration uses an Android device as a gateway.

1. The user initiates an SMS-related action from the web application.
2. The frontend sends an HTTP request to the Express backend.
3. The backend processes the request.
4. Express communicates with the Android SMS gateway using its local network IP address.
5. The Android device handles the SMS transmission.
6. The backend returns the operation status to the frontend.

Example network configuration:

| Component | Address |
|---|---|
| Backend | `localhost:3000` |
| Android Gateway | `192.168.100.6:8080` |

Both devices must be reachable over the same network or an appropriately configured network connection.

---

## Artificial Intelligence Modules

### Food Image Classification
The classification module uses CLIP to analyze food images and associate them with predefined food categories.

### Voice Transcription
Whisper processes voice input and converts audio into text, enabling voice-based interaction.

### Conversational Assistant
The assistant provides an interactive interface for users to obtain information and communicate with the platform.

---

## Security Considerations

- Keep credentials and API keys in environment variables.
- Never commit `.env` files.
- Validate incoming API requests.
- Protect sensitive endpoints with authentication.
- Restrict access to the SMS gateway to trusted network clients.

---

## Project Contributors

**Project: Glean**

Developed by:

- **Eya Bouabdallah**
- **Boukari**

---

## License

This project is developed for academic purposes. Licensing and redistribution conditions should be defined by the project owners.
