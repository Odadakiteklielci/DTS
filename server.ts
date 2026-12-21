
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, query, orderBy, limit, getDocs, onSnapshot } from "firebase/firestore";
import fs from "fs";
import { ROUTES_DATA } from "./src/shared/simulationData.js";
import { Route } from "./src/types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Simulation State (Minimal for API/Static)
let dynamicRoutes: Route[] = [];

// Load Firebase Config
let firebaseConfig;
if (process.env.FIREBASE_CONFIG) {
  firebaseConfig = JSON.parse(process.env.FIREBASE_CONFIG);
} else {
  try {
    firebaseConfig = JSON.parse(fs.readFileSync(path.join(__dirname, "firebase-applet-config.json"), "utf8"));
  } catch (err) {
    console.error("Firebase config not found in env or file. Simulation might not work correctly.");
    firebaseConfig = {};
  }
}

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function startServer() {
  const expressApp = express();
  // Hosting platforms such as Heroku choose the port through the PORT variable
  const PORT = Number(process.env.PORT) || 3000;

  // 1. Initialize Dynamic Routes from Firestore
  try {
    const routesSnapshot = await getDocs(collection(db, "routes"));
    if (routesSnapshot.empty) {
      dynamicRoutes = [...ROUTES_DATA];
    } else {
      dynamicRoutes = routesSnapshot.docs.map(doc => doc.data() as Route);
    }

    // Listen for real-time route updates (Remote Control)
    onSnapshot(collection(db, "routes"), (snapshot) => {
      dynamicRoutes = snapshot.docs.map(doc => doc.data() as Route);
    });
  } catch (err) {
    console.error("Error initializing dynamic routes:", err);
    dynamicRoutes = [...ROUTES_DATA];
  }

  // API routes
  expressApp.get("/api/simulation/history", async (req, res) => {
    try {
      const q = query(collection(db, "simulation_history"), orderBy("timestamp", "desc"), limit(100)); 
      const snapshot = await getDocs(q);
      const history = snapshot.docs.map(doc => doc.data());
      res.json(history);
    } catch (err) {
      console.error("Error fetching history:", err);
      res.status(500).json({ error: "Failed to fetch history" });
    }
  });

  expressApp.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    expressApp.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    expressApp.use(express.static(distPath));
    expressApp.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  expressApp.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
