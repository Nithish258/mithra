# SmartAttend: AI-Powered Academic Management System

SmartAttend is a modern, modular academic management solution featuring a high-performance React frontend and a robust Firebase backend.

## 📥 Getting the Code
To clone this project to your local machine:
```powershell
git clone https://github.com/Nithish258/mithra.git
cd mithra
```

## 📂 Project Structure

This project is organized into two main modules:

### 💻 [Frontend](./frontend)
The user interface and client-side logic.
- **Framework**: React 18, Vite, TypeScript.
- **Styling**: Tailwind CSS v4, Glassmorphism, Mesh Gradients.
- **State Management**: React Context API.

### ⚙️ [Backend](./backend)
The server-side logic and database configuration.
- **Platform**: Firebase (Cloud Functions, Firestore, Auth).
- **Functions**: Node.js 18.
- **Rules**: Firestore Security Rules & Indexes.

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js 18+
- Firebase CLI (`npm install -g firebase-tools`)

### 2. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```

### 3. Backend Setup
```powershell
cd backend
# Deploying to Firebase
firebase use <your-project-id>
firebase deploy
```

## ✨ Core Features
- **Attendance Tracking**: Marking, Session Management, and QR Scanning.
- **Notice Board**: Role-based university announcements.
- **Timetable**: Day-wise weekly schedules with room assignments.
- **Admin Dashboard**: System activity monitoring and user management.
- **AI Insights**: Personalized feedback powered by Gemini Pro.

## 📄 Documentation
- [Root Documentation](./DOCUMENTATION.md) — Comprehensive architecture and manual.
- [Walkthrough History](./C:/Users/nithi/.gemini/antigravity/brain/4093c0c1-30e0-49f2-b053-23979046173a/walkthrough.md) — Implementation logs.
