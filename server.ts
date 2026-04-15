import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import dotenv from 'dotenv';

dotenv.config();

// Load Firebase config using fs to avoid ESM import attribute issues
const firebaseConfigPath = path.join(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));

// Initialize Firebase Admin
if (!getApps().length) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}
const db = getFirestore(firebaseConfig.firestoreDatabaseId);

// In-memory data store for API responses
let dataStore: any[] = [];

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  app.use(express.json());
  app.use(cors());


  // Root route for testing
  app.get('/', (req, res) => {
    res.send("Server is running");
  });

  // GET route to retrieve sensor data
  app.get('/api/sensor-data', (req, res) => {
    res.json(dataStore);
  });

  // POST route to store sensor data (from ESP32)
  app.post('/api/sensor-data', async (req, res) => {
    const { lat, lng, roughness, status, speed, deviceId, timestamp } = req.body;

    if (lat === undefined || lng === undefined || roughness === undefined) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    try {
      const sensorDataPoint = {
        lat: Number(lat),
        lng: Number(lng),
        roughness: Number(roughness),
        status: status || 'unknown',
        speed: speed !== undefined ? Number(speed) : null,
        deviceId: deviceId || 'esp32_default',
        timestamp: timestamp || Date.now(),
        receivedAt: new Date().toISOString()
      };

      // Store in memory for GET requests
      dataStore.push(sensorDataPoint);
      
      // Keep only last 500 entries to prevent memory bloat
      if (dataStore.length > 500) {
        dataStore = dataStore.slice(-500);
      }

      // Also store in Firestore for persistence
      await db.collection('road_data').add({
        lat: Number(lat),
        lng: Number(lng),
        roughness: Number(roughness),
        status: status || 'unknown',
        speed: speed !== undefined ? Number(speed) : null,
        source: 'esp32',
        accel: req.body.accel || null,
        timestamp: FieldValue.serverTimestamp(),
      });
      
      console.log(`[ESP32] Data logged: Lat ${lat}, Lng ${lng}, Roughness ${roughness}`);
      res.json({ status: 'success' });
    } catch (error) {
      console.error('Error storing sensor data:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // POST route for complaints
  app.post('/api/complaints', async (req, res) => {
    const { lat, lng, description, type } = req.body;

    if (lat === undefined || lng === undefined || !description) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    try {
      await db.collection('complaints').add({
        lat: Number(lat),
        lng: Number(lng),
        description,
        type: type || 'pothole',
        status: 'pending',
        timestamp: FieldValue.serverTimestamp(),
      });
      res.json({ status: 'success' });
    } catch (error) {
      console.error('Error storing complaint:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });


  // SPA Middleware (must come AFTER API routes)
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`API available at http://localhost:${PORT}/api/sensor-data`);
  });
}

startServer();
