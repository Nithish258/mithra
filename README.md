# SmartAttend: AI-Powered Academic Management System

SmartAttend is a modern, full-stack academic management solution designed to streamline attendance tracking, university communication, and performance analytics. built with a "Privacy-First" approach, it offers high-fidelity visual feedback and ultra-fast performance.

## 🚀 Vision
To replace outdated manual attendance registers with an intelligent, role-based platform that provides real-time insights for students, faculty, and administrators.

## ✨ Core Features

### 👨‍🎓 Student Portal
- **Dashboard Insights**: Subject-wise attendance breakdown with circular progress charts.
- **Weekly Schedule**: A visual, grid-based timetable with room numbers and faculty details.
- **Notice Center**: Real-time university announcements with priority filtering.
- **QR Scanning**: Secure, location-aware (future) attendance marking.

### 👩‍🏫 Faculty Dashboard
- **Class Management**: Effortless attendance marking and session history tracking.
- **Subject Analytics**: Automated calculation of average attendance and student participation.
- **Daily Schedule**: A dedicated "My Schedule" view showing upcoming classes and assigned rooms.
- **QR Generation**: Dynamic QR code generation for secure student check-ins.

### 🛡️ Admin Suite
- **User Management**: full control over student and staff profiles and role assignments.
- **Activity Monitoring**: A global "Activity Stream" to audit system events and security.
- **Broadcasting**: Centralized notice board to circulate information across the campus.
- **Reports**: Comprehensive PDF reports for classes, subjects, and individual student progress.

## 🛠️ Technology Stack
- **Frontend**: React 18 (Vite), TypeScript, Tailwind CSS v4.
- **Real-time Engine**: Firebase (Firestore, Auth, Functions).
- **Aesthetics**: Ultra-Premium Glassmorphism 2.0, Framer Motion transitions, Mesh Gradient Backgrounds.
- **Intelligence**: Vertex AI (Gemini Pro) via Firebase Cloud Functions for attendance insights.

## 📦 Setup & Deployment

### 1. Prerequisites
- Node.js 18+
- A Google Cloud / Firebase Project

### 2. Installation
```powershell
# Clone the repository
git clone <repository-url>
cd mithra

# Install dependencies
npm install
```

### 3. Environment Config
Replace the placeholders in `src/lib/firebase.ts` with your actual Firebase configuration keys from the Firebase Console.

### 4. Running Locally
```powershell
npm run dev
```

### 5. Deployment
```powershell
npm run build
firebase deploy
```

## 🔒 Security
- **Role-Based Access Control (RBAC)**: Strict Firestore security rules ensure students can only access their records and public notices.
- **JWT Authentication**: Powered by Firebase Auth for industry-standard security.

## 📄 License
This project was developed for academic purposes as a Final Year CSE Project.
