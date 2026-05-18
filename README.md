# SecureMeet

SecureMeet is a full-stack, AI-powered secure video conferencing web application inspired by Google Meet, designed specifically for paid online workshops and courses.

## Features

- **Authentication & Authorization**: JWT, OTP verification, RBAC (Admin, Instructor, Student).
- **Course & Enrollment**: Purchase and enroll in courses to unlock meeting access.
- **Secure WebRTC Meetings**: Tokenized, single-use meeting URLs. Room management via Socket.IO.
- **AI Fraud Detection**: Detects multiple device logins, rapid IP switching, and geo-anomalies.
- **Face Verification**: Uses `face-api.js` to ensure the identity of the person entering the meeting matches the enrolled user.
- **Device Binding**: Links sessions to browser fingerprints to prevent account sharing.
- **Admin Dashboard**: View metrics, manage users, resolve fraud alerts, and monitor attendance.

## Setup

1. **Install dependencies**:
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```

2. **Backend Config**:
   Copy `backend/.env.example` to `backend/.env` and update the `MONGODB_URI` and SMTP details.

3. **Face API Models**:
   The frontend requires the `face-api.js` weights. Download the following models from the `face-api.js` repository and place them in `frontend/public/models/`:
   - `tiny_face_detector_model-weights_manifest.json` & `.shard1`
   - `face_landmark_68_model-weights_manifest.json` & `.shard1`
   - `face_recognition_model-weights_manifest.json` & `.shard1`

4. **Start Development Servers**:
   ```bash
   # Terminal 1
   cd backend && npm run dev

   # Terminal 2
   cd frontend && npm run dev
   ```

## Tech Stack
- **Frontend**: React 18, Vite, Tailwind CSS, Redux Toolkit, Socket.IO Client, WebRTC
- **Backend**: Node.js, Express, MongoDB (Mongoose), Socket.IO, JWT, bcrypt
- **Security/AI**: FingerprintJS, face-api.js
