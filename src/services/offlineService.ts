import { openDB, IDBPDatabase } from 'idb';
import { RoadData, Complaint } from '../types';

const DB_NAME = 'hyd_roads_offline';
const STORE_ROAD_DATA = 'road_data';
const STORE_COMPLAINTS = 'complaints';
const STORE_REGIONS = 'downloaded_regions';

interface OfflineDB {
  [STORE_ROAD_DATA]: RoadData;
  [STORE_COMPLAINTS]: Complaint;
  [STORE_REGIONS]: { name: string; timestamp: number };
}

let dbPromise: Promise<IDBPDatabase<any>>;

export const initDB = () => {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(db) {
        db.createObjectStore(STORE_ROAD_DATA, { keyPath: 'id' });
        db.createObjectStore(STORE_COMPLAINTS, { keyPath: 'id' });
        db.createObjectStore(STORE_REGIONS, { keyPath: 'name' });
      },
    });
  }
  return dbPromise;
};

export const saveRegionData = async (regionName: string, roadData: RoadData[], complaints: Complaint[]) => {
  const db = await initDB();
  const tx = db.transaction([STORE_ROAD_DATA, STORE_COMPLAINTS, STORE_REGIONS], 'readwrite');
  
  // Save road data
  for (const item of roadData) {
    await tx.objectStore(STORE_ROAD_DATA).put(item);
  }
  
  // Save complaints
  for (const item of complaints) {
    await tx.objectStore(STORE_COMPLAINTS).put(item);
  }
  
  // Mark region as downloaded
  await tx.objectStore(STORE_REGIONS).put({ name: regionName, timestamp: Date.now() });
  
  await tx.done;
};

export const getOfflineData = async () => {
  const db = await initDB();
  const roadData = await db.getAll(STORE_ROAD_DATA);
  const complaints = await db.getAll(STORE_COMPLAINTS);
  return { roadData, complaints };
};

export const getDownloadedRegions = async () => {
  const db = await initDB();
  return db.getAll(STORE_REGIONS);
};
