// Data ingestion pipeline for Neerakshi
// Processes groundwater, irrigation, and crop production datasets
// Filters to Karnataka and normalizes for application use
// Run with: npx tsx scripts/ingest-data.js

const fs = require("fs");
const path = require("path");
const { parse } = require("papaparse");

// --- Configuration ---
const ROOT = path.resolve("./");
const RAW = path.join(ROOT, "data", "raw");
const PROCESSED = path.join(ROOT, "data", "processed");

const GROUNDWATER_RAW = path.join(RAW, "groundwater_karnataka_original.csv");
const CROP_PRODUCTION_RAW = path.join(ROOT, "data", "prepared", "crop_production.csv");
const IRRIGATION_RAW = path.join(ROOT, "data", "prepared", "irrigation_district.csv");

// Karnataka district names (from groundwater data)
const KARNATAKA_DISTRICTS = [
  "Bagalkote",
  "Bangalore Rural",
  "Bangalore Urban",
  "Belgaum",
  "Bellary",
  "Bidar",
  "Bijapur",
  "Chamarajanagara",
  "Chikkamagaluru",
  "Chitradurga",
  "Dakshin Kannada",
  "Davanagere",
  "Dharwad",
  "Gadag",
  "Gulbarga",
  "Hassan",
  "Haveri",
  "Kalaburagi",
  "Kodagu",
  "Kolar",
  "Koppal",
  "Mandya",
  "Mysore",
  "Raichur",
  "Shivamogga",
  "Tumkur",
  "Udupi",
  "Uttara Kannada",
  "Yadgir",
];

// Normalized district name mapping
const DISTRICT_NAME_MAP = {
  "Bellary": "Ballary",
  "Bijapur": "Vijayapura",
  "Gulbarga": "Kalaburagi",
  "Bangalore": "Bengaluru",
};

// --- Helper: normalize district name ---
function normalizeDistrict(name) {
  const trimmed = (name || "").trim();
  if (DISTRICT_NAME_MAP[trimmed]) {
    return DISTRICT_NAME_MAP[trimmed];
  }
  return trimmed;
}

// --- Helper: is Karnataka district ---
function isKarnatakaDistrict(name) {
  return KARNATAKA_DISTRICTS.includes(normalizeDistrict(name));
}

// --- Step 2a: Process groundwater data ---
function processGroundwater() {
  const records = [];
  if (!fs.existsSync(GROUNDWATER_RAW)) {
    console.error(`Groundwater raw not found at ${GROUNDWATER_RAW}`);
    return records;
  }

  const content = fs.readFileSync(GROUNDWATER_RAW, "utf-8");
  const lines = content.split("\n");
  if (lines.length < 2) return records;

  // Skip header line (index 0), process data rows
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(",");
    if (parts.length < 22) continue; // skip malformed rows

    const station = (parts[2] || "").trim();
    const agency = (parts[3] || "").trim();
    const stateLgdCode = (parts[4] || "").trim();
    const state = (parts[5] || "").trim();
    const districtLgdCode = (parts[6] || "").trim();
    const district = (parts[7] || "").trim();
    const tehsil = (parts[8] || "").trim();
    const village = (parts[9] || "").trim();
    const river = (parts[11] || "").trim();
    const basin = (parts[12] || "").trim();
    const latitude = parseFloat(parts[17] || "0");
    const longitude = parseFloat(parts[18] || "0");
    const rlMsl = parts[19] ? parseFloat(parts[19]) : null;
    const dataAcquisitionTime = (parts[20] || "").trim();
    const gwLevel = (parts[21] || "").trim();

    // Filter to Karnataka only
    if (!isKarnatakaDistrict(district)) continue;

    // Skip if no valid data
    if (!gwLevel || gwLevel === "") continue;

    const depth = parseFloat(gwLevel);
    if (isNaN(depth)) continue;

    records.push({
      station,
      agency,
      stateLgdCode,
      state,
      districtLgdCode,
      district: normalizeDistrict(district),
      tehsil,
      village,
      river,
      basin,
      latitude,
      longitude,
      rlMsl: isNaN(rlMsl) ? null : rlMsl,
      dataAcquisitionTime,
      groundwaterLevel_m: depth,
      observationDate: dataAcquisitionTime ? dataAcquisitionTime.split(" ")[0] : null,
      year: dataAcquisitionTime ? parseInt(dataAcquisitionTime.split(" ")[0].split("-")[0], 10) : 2021,
    });
  }
  return records;
}

// --- Step 2b: Process crop production data ---
function processCropProduction() {
  const records = [];
  if (!fs.existsSync(CROP_PRODUCTION_RAW)) {
    console.error(`Crop production raw not found at ${CROP_PRODUCTION_RAW}`);
    return records;
  }

  const content = fs.readFileSync(CROP_PRODUCTION_RAW, "utf-8");
  const parsed = parse(content, {
    header: true,
    dynamicTyping: true,
    skipEmptyLines: true,
  });

  const districtIdx = "district_name";
  const stateIdx = "state";
  const yearIdx = "year";
  const seasonIdx = "season";
  const cropIdx = "crop";
  const areaIdx = "area_ha";
  const productionIdx = "production_tonnes";
  const yieldIdx = "yield_kg_per_ha";
  const irrigatedShareIdx = "irrigated_share_pct";
  const provenanceIdx = "provenance";
  const sourceIdx = "source";

  for (const row of parsed.data) {
    // Helper to safely get string values
    const safeStr = (val) => (val != null && typeof val === "string" ? val.trim() : String(val || "").trim());
    // Helper to safely get number values
    const safeNum = (val) => {
      const n = Number(val);
      return isNaN(n) ? 0 : n;
    };

    const district = safeStr(row[districtIdx]);
    const state = safeStr(row[stateIdx]);
    const year = safeNum(row[yearIdx]);
    const season = safeStr(row[seasonIdx]);
    const crop = safeStr(row[cropIdx]);
    const area = safeNum(row[areaIdx]);
    const production = safeNum(row[productionIdx]);
    const yieldKgHa = safeNum(row[yieldIdx]);
    const irrigatedShare = safeStr(row[irrigatedShareIdx]);
    const provenance = safeStr(row[provenanceIdx]);
    const source = safeStr(row[sourceIdx]);

    // Filter to Karnataka only
    if (!district || state !== "Karnataka") continue;

    // Skip demo_fixture provenance - these are synthetic
    if (provenance === "demo_fixture") continue;

    // Skip State Total
    if (district === "State Total" || district === "Total") continue;

    records.push({
      district: normalizeDistrict(district),
      state,
      year,
      season,
      crop,
      area_ha: area,
      production_tonnes: production,
      yield_kg_per_ha: yieldKgHa,
      irrigated_share_pct: irrigatedShare ? parseFloat(irrigatedShare) : null,
      source,
      provenance,
    });
  }
  return records;
}

// --- Step 2c: Process irrigation data ---
function processIrrigation() {
  const records = [];
  if (!fs.existsSync(IRRIGATION_RAW)) {
    console.error(`Irrigation raw not found at ${IRRIGATION_RAW}`);
    return records;
  }

  const content = fs.readFileSync(IRRIGATION_RAW, "utf-8");
  const parsed = parse(content, {
    header: true,
    dynamicTyping: true,
    skipEmptyLines: true,
  });

  const districtIdIdx = "district_id";
  const districtNameIdx = "district_name";
  const stateIdx = "state";
  const yearIdx = "year";
  const netSownIdx = "net_sown_area_ha";
  const irrigatedAreaIdx = "irrigated_area_ha";
  const irrigatedShareIdx = "irrigated_share_pct";
  const provenanceIdx = "provenance";

  for (const row of parsed.data) {
    const districtId = (row[districtIdIdx] || "").trim();
    const districtName = (row[districtNameIdx] || "").trim();
    const state = (row[stateIdx] || "").trim();
    const year = parseInt(row[yearIdx] || "0", 10);
    const netSown = parseFloat(row[netSownIdx]) || 0;
    const irrigatedArea = parseFloat(row[irrigatedAreaIdx]) || 0;
    const irrigatedShare = parseFloat(row[irrigatedShareIdx]) || 0;
    const provenance = (row[provenanceIdx] || "").trim();

    // Filter to Karnataka only
    if (!isKarnatakaDistrict(districtName)) continue;

    // For demo_fixture provenance, we still include but mark clearly
    records.push({
      district_id: districtId,
      district_name: normalizeDistrict(districtName),
      state,
      year,
      net_sown_area_ha: isNaN(netSown) ? 0 : netSown,
      irrigated_area_ha: isNaN(irrigatedArea) ? 0 : irrigatedArea,
      irrigated_share_pct: isNaN(irrigatedShare) ? 0 : irrigatedShare,
      source: "Synthetic fixture (ICRISAT DLD schema) - Karnataka filtered",
      provenance: "demo_fixture_filtered",
      note:
        "Synthetic demo fixture data for interface demonstration. Not real CGWB/ICRISAT data. Use with unverified status label.",
    });
  }
  return records;
}

// --- Aggregate crop records by district-crop-season ---
function aggregateCropRecords(records) {
  const aggregated = {};

  for (const rec of records) {
    const key = `${rec.district}|${rec.crop}|${rec.season}`;
    if (!aggregated[key]) {
      aggregated[key] = {
        district: rec.district,
        crop: rec.crop,
        season: rec.season,
        area_ha: 0,
        production_tonnes: 0,
        source: rec.source,
        provenance: rec.provenance,
        note: rec.note,
      };
    }
    aggregated[key].area_ha += rec.area_ha;
    aggregated[key].production_tonnes += rec.production_tonnes;
  }

  // Calculate yield where possible
  const result = Object.values(aggregated);
  for (const rec of result) {
    if (rec.area_ha && rec.area_ha > 0 && rec.production_tonnes > 0) {
      rec.yield_kg_per_ha = Math.round((rec.production_tonnes * 1000) / rec.area_ha);
    } else {
      rec.yield_kg_per_ha = rec.yield_kg_per_ha || 0;
    }
  }
  return result;
}

// --- Main: Run ingestion and write processed files ---
function main() {
  console.log("=== Neerakshi Data Ingestion Pipeline ===\n");

  // 1. Process groundwater
  console.log("Processing groundwater data...");
  const gwRecords = processGroundwater();
  console.log(`  Found ${gwRecords.length} groundwater observations for Karnataka`);
  if (gwRecords.length > 0) {
    const gwOutputPath = path.join(PROCESSED, "groundwater_karnataka.csv");
    writeCsv(gwOutputPath, gwRecords, [
      "station",
      "agency",
      "stateLgdCode",
      "state",
      "districtLgdCode",
      "district",
      "tehsil",
      "village",
      "river",
      "basin",
      "latitude",
      "longitude",
      "rlMsl",
      "dataAcquisitionTime",
      "groundwaterLevel_m",
      "observationDate",
      "year",
    ]);
    console.log(`  Written to ${gwOutputPath}`);
  }

  // 2. Process crop production
  console.log("\nProcessing crop production data...");
  const cropRecords = processCropProduction();
  console.log(`  Found ${cropRecords.length} crop records for Karnataka (non-demo)`);
  const aggregatedCrop = aggregateCropRecords(cropRecords);
  if (aggregatedCrop.length > 0) {
    const cropOutputPath = path.join(PROCESSED, "crop_production_karnataka.csv");
    writeCsv(cropOutputPath, aggregatedCrop, [
      "district",
      "crop",
      "season",
      "area_ha",
      "production_tonnes",
      "yield_kg_per_ha",
      "source",
      "provenance",
      "note",
    ]);
    console.log(`  Written to ${cropOutputPath}`);
  } else {
    // Fall back to the existing processed file if no real data found
    const existingPath = path.join(PROCESSED, "crop_production_karnataka.csv");
    if (fs.existsSync(existingPath)) {
      console.log(`  Using existing processed file (no real data found)`);
      // Already exists, no action needed
    } else {
      console.log(`  ERROR: No crop data found - neither real nor existing processed file`);
    }
  }

  // 3. Process irrigation
  console.log("\nProcessing irrigation data...");
  const irrRecords = processIrrigation();
  console.log(`  Found ${irrRecords.length} irrigation records for Karnataka`);
  if (irrRecords.length > 0) {
    const irrOutputPath = path.join(PROCESSED, "irrigation_karnataka.csv");
    writeCsv(irrOutputPath, irrRecords, [
      "district_id",
      "district_name",
      "state",
      "year",
      "net_sown_area_ha",
      "irrigated_area_ha",
      "irrigated_share_pct",
      "source",
      "provenance",
      "note",
    ]);
    console.log(`  Written to ${irrOutputPath}`);
  }

  console.log("\n=== Ingestion complete ===");
}

// Write CSV using papaparse
function writeCsv(filePath, records, headers) {
  if (!records || records.length === 0) {
    fs.writeFileSync(filePath, headers.join(",") + "\n");
    return;
  }
  // Add headers
  const headerLine = headers.join(",");
  const dataLines = records.map((rec) =>
    headers.map((h) => {
      const val = rec[h];
      if (val === null || val === undefined) return "";
      if (typeof val === "number") return val.toFixed(2);
      if (typeof val === "string") {
        // Escape any commas or quotes in the value
        if (val.includes(",") || val.includes('"')) {
          return `"${val.replace(/"/g, '""')}"`;
        }
        return val;
      }
      return String(val);
    }).join(","),
  );
  fs.writeFileSync(filePath, headerLine + "\n" + dataLines.join("\n"));
}

main();