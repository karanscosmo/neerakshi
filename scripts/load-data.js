import fs from "fs";
import path from "path";
import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";

async function main() {
  const ROOT = "./";

  // Connect to database
  const db = new Database(path.join(ROOT, "data", "app", "neerakshi.db"));

  console.log("=== Neerakshi Data Loading Pipeline ===\n");

  // Helper: read CSV using papapare-like parsing
  function readCsv(filePath) {
    const content = fs.readFileSync(filePath, "utf-8");
    const parsed = content.trim().split("\n");
    if (parsed.length < 2) return { headers: [], data: [] };
    const header = parsed[0].split(",");
    const data = [];
    for (let i = 1; i < parsed.length; i++) {
      const values = parsed[i].split(",");
      const row = {};
      for (let j = 0; j < header.length; j++) {
        row[header[j].trim()] = j < values.length ? values[j].trim() : "";
      }
      data.push(row);
    }
    return { headers: header, data };
  }

  // 1. Load groundwater data
  console.log("Loading groundwater data...");
  const gwPath = path.join(ROOT, "data", "processed", "groundwater_karnataka.csv");
  if (fs.existsSync(gwPath)) {
    const { data: gwRecords } = readCsv(gwPath);
    console.log(`  Found ${gwRecords.length} records`);

    // Insert into fields table with groundwater context
    // All columns are NOT NULL (except id which is PK), need values for all
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO fields
        (id, name, geometry, centroid_lat, centroid_lon, area_ha, crop, soil, irrigation_method, sowing_date, created_at)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    let inserted = 0;
    for (const rec of gwRecords.slice(0, 50)) {
      const id = `${rec.station}_${rec.year}`;
      const centroidLat = parseFloat(rec.latitude);
      const centroidLon = parseFloat(rec.longitude);

      try {
        stmt.run(
          id,
          rec.station,
          null, // geometry
          centroidLat,
          centroidLon,
          1.0, // area_ha minimum
          `${rec.district}-groundwater`,
          "monitoring",
          "manual",
          rec.observationDate || "2021-01-01",
          rec.dataAcquisitionTime || new Date().toISOString()
        );
        inserted++;
      } catch (e) {
        // Skip duplicates or errors - log for debugging
        // console.warn(`Failed ${id}:`, e.message.substring(0, 60));
      }
    }
    console.log(`  Inserted ${inserted} groundwater-referenced field records`);
  } else {
    console.log(`  Groundwater file not found: ${gwPath}`);
  }

  // 2. Load irrigation data
  console.log("\nLoading irrigation data...");
  const irrPath = path.join(ROOT, "data", "processed", "irrigation_karnataka.csv");
  if (fs.existsSync(irrPath)) {
    const { data: irrRecords } = readCsv(irrPath);
    console.log(`  Found ${irrRecords.length} records`);

    // Insert irrigation events
    const irrStmt = db.prepare(`
      INSERT OR IGNORE INTO irrigation_events
        (id, field_id, applied_on, depth_mm, note, created_at)
      VALUES
        (?, ?, ?, ?, ?, ?)
    `);

    let inserted = 0;
    for (const rec of irrRecords.slice(0, 20)) {
      const id = `karnataka-irrigation-${rec.district_name}-${rec.year}`;
      try {
        irrStmt.run(
          id,
          `${rec.district_name}-field`, // field_id
          `${rec.year}-01-01`, // applied_on
          null, // depth_mm
          `Karnataka taluk: ${rec.district_name}, irrigated share ${rec.irrigated_share_pct}%, source: ${rec.source}`,
          new Date().toISOString()
        );
        inserted++;
      } catch (e) {
        // Skip
      }
    }
    console.log(`  Inserted ${inserted} irrigation event records`);
  } else {
    console.log(`  Irrigation file not found: ${irrPath}`);
  }

  // 3. Load crop production data
  console.log("\nLoading crop production data...");
  const cropPath = path.join(ROOT, "data", "processed", "crop_production_karnataka.csv");
  if (fs.existsSync(cropPath)) {
    const { data: cropRecords } = readCsv(cropPath);
    console.log(`  Found ${cropRecords.length} records`);

    // Insert crop-referenced field records
    const cropStmt = db.prepare(`
      INSERT OR IGNORE INTO fields
        (id, name, geometry, centroid_lat, centroid_lon, area_ha, crop, soil, irrigation_method, sowing_date, created_at)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    let inserted = 0;
    // Take a sample of distinct districts and crops
    const districts = [...new Set(cropRecords.map(r => r.district))].slice(0, 5);
    const crops = [...new Set(cropRecords.map(r => r.crop))].slice(0, 5);

    for (const district of districts) {
      for (const crop of crops) {
        const rec = cropRecords.find((r) => r.district === district && r.crop === crop);
        if (!rec) continue;

        const id = `karnataka-field-${district}-${crop}-2024`;
        try {
          cropStmt.run(
            id,
            `${district} field`, // name
            null, // geometry
            null, // centroid_lat
            null, // centroid_lon
            rec.area_ha || 1.0, // area_ha
            crop, // crop
            "unknown", // soil
            "flood", // irrigation_method
            "2024-06-01", // sowing_date
            new Date().toISOString() // created_at
          );
          inserted++;
        } catch (e) {
          // Skip
        }
      }
    }
    console.log(`  Inserted ${inserted} crop-referenced field records`);
  } else {
    console.log(`  Crop file not found: ${cropPath}`);
  }

  // 4. Verify final state
  console.log("\n=== Final database state ===");
  const counts = {
    fields: db.prepare("SELECT COUNT(*) as count FROM fields").get().count,
    advisories: db.prepare("SELECT COUNT(*) as count FROM advisories").get().count,
    irrigation_events: db.prepare("SELECT COUNT(*) as count FROM irrigation_events").get().count,
  };
  console.log("  fields:", counts.fields);
  console.log("  advisories:", counts.advisories);
  console.log("  irrigation_events:", counts.irrigation_events);

  // Show sample records
  const sampleFields = db.prepare("SELECT * FROM fields LIMIT 3").all();
  console.log("\nSample fields:");
  console.log("  ", JSON.stringify(sampleFields, null, 2));

  db.close();
  console.log("\n=== Data loading complete ===");
}

main().catch((err) => {
  console.error("Data loading failed:", err);
  process.exit(1);
});