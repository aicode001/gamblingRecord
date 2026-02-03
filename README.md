# Gambling Record App

A premium desktop application for keeping track of gambling scores/money, built with Tauri, Vite, React, and Shadcn/UI.

## 🚀 Setup Instructions

Since this project was generated in an environment without Node.js access, you need to perform a few manual steps to get it running.

### 1. Install Dependencies
Open a terminal in this folder and run:
```bash
npm install
```

### 2. Initialize Tauri
To enable the desktop capabilities, you need to initialize Tauri. Run:
```bash
npx tauri init
```
- Accept the defaults (it should detect Vite/React).
- This will create the `src-tauri` folder needed for the desktop app.

### 3. Run the App
To start the development server:
```bash
npm run dev
```
To run as a desktop app:
```bash
npm run tauri dev
```

## ✨ Features
- **Player Management**: Add and remove players (e.g., Zhang San, Wang Si).
- **Transaction Log**: Record "Up Points" (Buy In) and "Down Points" (Cash Out).
- **Real-time Stats**: Instantly see net scores for each player and the total pool.
- **Data Persistence**: Data is saved automatically to local storage.
- **Premium UI**: Designed with a dark, glassmorphism aesthetic using Tailwind CSS.

## 🛠 Tech Stack
- **Framework**: React + Vite
- **Language**: TypeScript
- **Styling**: Tailwind CSS + Shadcn/UI (Simulated)
- **Icons**: Lucide React
- **Desktop Runtime**: Tauri
