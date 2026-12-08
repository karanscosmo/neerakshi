# Neerakshi: Satellite-Driven Agricultural Water Intelligence Platform
## Intro to Data Visualization Project Report
### Course: Introduction to Data Visualization
### Student: Karn Sharma
### Date: December 2026

---
## Table of Contents

1. [Project Overview and Vision](#1-project-overview-and-vision)
2. [System Architecture](#2-system-architecture)
3. [Data Pipeline and Provenance](#3-data-pipeline-and-provenance)
4. [Water Stress Index Methodology](#4-water-stress-index-methodology)
5. [Spatial Data Infrastructure](#5-spatial-data-infrastructure)
6. [Climate Data Integration](#6-climate-data-integration)
7. [Groundwater and Irrigation Fixtures](#7-groundwater-and-irrigation-fixtures)
8. [Crop Production Analysis](#8-crop-production-analysis)
9. [Interactive Visualization Components](#9-interactive-visualization-components)
10. [User Interface and Experience](#10-user-interface-and-experience)
11. [Internationalization](#11-internationalization)
12. [Database Design and Persistence](#12-database-design-and-persistence)
13. [API Architecture](#13-api-architecture)
14. [Testing Strategy](#14-testing-strategy)
15. [Deployment and Production Considerations](#15-deployment-and-production-considerations)
16. [Limitations and Future Work](#16-limitations-and-future-work)
17. [Conclusions](#17-conclusions)

---
## 1. Project Overview and Vision

### 1.1 Project Statement
**Neerakshi** (Sanskrit: "drop" or "water droplet") is a satellite-driven agricultural water intelligence platform designed to provide district-level water stress analysis and field-level irrigation advisory services for India. The project integrates multiple data sources—including satellite reanalysis, open government boundaries, and deterministic fixtures—to visualize water availability, crop patterns, and irrigation status across Indian districts.

### 1.2 Core Mission
"Every drop, seen from the sky." Neerakshi makes water intelligence accessible through interactive visualizations that help stakeholders understand:
- Current and historical rainfall patterns and departures from normal
- Groundwater depth trends and spatial distribution
- Irrigation coverage and efficiency
- Crop production areas, yields, and seasonality
- Water stress classification at district and national levels

### 1.3 Target Audience
- Farmers and agricultural workers seeking irrigation decisions
- Policy makers and water resource managers
- Researchers and students in water-agriculture nexus
- General public interested in Indian water resources

### 1.4 Key Metrics
- **735 districts** covered across India
- **36 states and union territories**
- **11 years** of climate data (2015-2025)
- **97,020** monthly rainfall observations
- **8,085** monsoon district-year records
- **3 class levels** of water stress: Low, Moderate, High, Severe

---
## 2. System Architecture

### 2.1 Technology Stack
| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | Next.js 16, React 19, TypeScript | Web application framework |
| Styling | Tailwind CSS v4 | Utility-first styling |
| Mapping | MapLibre GL | Interactive district map |
| Data | Drizzle ORM + SQLite | Database ORM and runtime |
| Charts | D3.js | Data visualization charts |
| Internationalization | next-intl | Multi-language support (EN, HI, KN) |
| Backend | Python 3.11+ | Data pipeline orchestration |
| HTTP | Open-Meteo, NASA POWER, Sentinel-2 STAC | Live data APIs |

### 2.2 Directory Structure
```text
.
├── data/                   # Runtime and pipeline data
│   ├── prepared/           # Pre-computed datasets consumed by app
│   ├── raw/                # Pipeline inputs and cached API responses
│   ├── processed/          # Karnataka-specific processed CSVs
│   └── analysis/           # Research findings and quality reports
├── pipeline/               # Python build pipeline
├── public/                 # Static assets for the web
│   ├── geo/                # District/state GeoJSON for maps
│   ├── images/             # Photography for journey pages
│   └── vendor/             # Generated MapLibre worker
├── src/                    # TypeScript source code
│   ├── app/                # App Router pages and API routes
│   ├── components/         # UI components (maps, charts, advisor)
│   ├── db/                 # Drizzle schema and SQLite client
│   ├── i18n/             # Multi-language messages
│   └── lib/                # Data loaders, agro model, utilities
├── scripts/                # Build and init scripts
├── tests/unit/             # Vitest unit tests
├── package.json            # Dependencies and scripts
└── vercel.json             # Vercel deployment config
```

### 2.3 Data Flow Architecture
```
┌─────────────┐     ┌────────────────────┐     ┌────────────────────┐
│  Raw Data    │     │   Python Pipeline  │     │   Prepared Data   │
│ (boundaries, │ →   │ (6-step process)   │ →   │ (CSV/JSON files)  │
│  NASA POWER) │     │                    │     │                   │
└──────┬──────┘     └───────┬─────────────┘     └──────┬─────────────┘
       │                 │                   │
       │                 │                   ▼
       │                 │           ┌─────────────────────┐
       │                 │           │  Next.js Application │
       │                 │           │ (Server + Client)   │
       │                 │           └─────────────────────┘
       │                 │
       │                 ▼
       │        ┌─────────────────────┐
       │        │   SQLite Database   │
       │        │   (user fields,     │
       │        │    advisories)     │
       │        └─────────────────────┘
       │
       ▼
┌─────────────────────┐
│   User Interface    │
│   (Web Browser)     │
└─────────────────────┘
```

### 2.4 Key Design Principles
1. **Data provenance transparency**: Every data layer explicitly labels its source type (observed, reanalysis, demo_fixture)
2. **Deterministic fixtures**: Synthetic data uses district-ID based jitter for reproducibility
3. **Composite indices**: Water Stress Index combines three normalized metrics
4. **Progressive data realness**: Starts with real data, supplements with fixtures where gaps exist
5. **Spatial consistency**: All datasets aligned through district centroids and geoBoundary mappings

---
## 3. Data Pipeline and Provenance

### 3.1 Pipeline Overview
The Neerakshi pipeline is a deterministic 6-step process that transforms raw inputs into visualization-ready datasets.

### 3.2 Pipeline Steps

#### Step 1: Geography Construction (`geodata.py`)
- **Input**: geoBoundaries IND ADM1/ADM2 GeoJSON files
- **Operations**:
  - Reads district and state boundary files
  - Assigns each district to a state via point-in-polygon test
  - Computes centroids using sinusoidal projection
  - Calculates approximate district areas
  - Generates centroid coordinates for climate lookup
- **Output**:
  - `data/prepared/district_crosswalk.csv` (735 districts, 9 columns)
  - `data/prepared/district_reference.json`
  - `public/geo/districts.geojson`
  - `public/geo/states.geojson`

#### Step 2: Climate Data Fetching (`climate.py`)
- **Input**: District centroids from Step 1
- **Operations**:
  - Fetches NASA POWER MERRA-2 reanalysis data for each district
  - Extracts: monthly rainfall (PRECTOTCORR), temperature (T2M), soil moisture (GWETROOT)
  - Computes monsoon season totals (Jun-Sep)
  - Calculates 5-year departure from 2015-2024 normal
  - Caches responses in `data/raw/power/<district_id>.json`
  - Handles API rate limiting (735 districts, batch progress)
- **Output**:
  - `data/prepared/rainfall_district_monthly.csv` (97,020 rows)
  - `data/prepared/rainfall_district_season.csv` (8,085 rows)
  - `data/prepared/climate_summary.json`

#### Step 3: Demo Fixture Generation (`fixtures.py`)
- **Input**: Configuration from `config.py`, district IDs
- **Operations**:
  - Generates synthetic groundwater data on CGWB schema
  - Generates synthetic irrigation share data
  - Generates synthetic crop production data
  - Uses district-ID based jitter for reproducibility
  - Applies state-level base values (e.g., Punjab 94% irrigated, Rajasthan aridity 0.92)
  - Marks all fixture data with `provenance=demo_fixture`
- **Output**:
  - `data/prepared/irrigation_district.csv` (4,410 rows)
  - `data/prepared/groundwater_district.csv` (4,410 rows)
  - `data/prepared/crop_production.csv` (14,700 rows)
  - `data/prepared/advisories.csv` (0 rows - empty by design)
  - `data/reference/crop_mapping.csv`
  - `data/reference/dataset_manifest.json`

#### Step 4: Water Stress Index Computation (`index.py`)
- **Input**: Combined geography, climate, and fixture data
- **Operations**:
  - Percentile-ranks three components:
    - Rainfall departure (higher = drier conditions = worse stress)
    - Groundwater depth (deeper = worse stress)
    - Irrigation share (lower % = worse stress)
  - Composite stress_index = mean of three percentile scores
  - Classifies stress levels:
    - Low: < 30
    - Moderate: 30 - 55
    - High: 55 - 75
    - Severe: ≥ 75
  - Computes component contributions for each district
- **Output**:
  - `data/prepared/water_stress_index.csv` (735 districts, 31 columns)
  - `data/prepared/atlas.json` (full district atlas data)
  - `data/prepared/VALIDATION_REPORT.md` (quality report)
  - `data/prepared/metadata.json` (file checksums and metadata)

#### Step 5: Orchestration (`run_all.py`)
- Runs all 6 steps in sequence with progress reporting
- Supports `--skip-climate` flag to reuse cached NASA POWER responses
- Prints step-by-step progress to console
- Total runtime: ~1.6 seconds for full pipeline

#### Step 6: Metadata and Validation
- Writes `metadata.json` with:
  - Generation timestamp
  - Index version
  - District count
  - Dataset provenance records
  - File bytes and SHA256 checksums
- Generates `VALIDATION_REPORT.md` with:
  - File inventory (rows, columns, null counts, sizes)
  - Water-stress class distribution
  - Year coverage summaries
  - State coverage matrices
  - Missing values analysis
  - Data integrity warnings
  - Sources attribution

### 3.3 Provenance Framework
| Layer | Provenance Value | Description |
|-------|-----------------|-------------|
| District/state boundaries | `observed` | geoBoundaries gbOpen 2021 (ODbL 1.0) |
| Rainfall/temperature | `reanalysis` | NASA POWER / MERRA-2, 2015–2025 |
| Groundwater depth | `demo_fixture` | Deterministic values on CGWB schema |
| Irrigation share | `demo_fixture` | Deterministic values on data.gov.in schema |
| Crop production | `demo_fixture` | Deterministic values on data.gov.in schema |
| Basemap | `observed` | EOX Sentinel-2 cloudless 2024 |
| Vegetation raster | `observed` | NASA GIBS MODIS Terra NDVI 8-day |
| Weather forecast | `live` | Open-Meteo API |
| Field satellite stats | `live` | Sentinel-2 L2A via Earth Search STAC + titiler |

### 3.4 Data Quality and Warnings
The VALIDATION_REPORT.md surfaces these key warnings:
- Groundwater, irrigation and crop-production layers are synthetic fixtures (provenance=demo_figure). They are NOT observations.
- Rainfall is NASA POWER / MERRA-2 reanalysis sampled at district representative points; it is not the IMD rain-gauge product.
- District boundaries are geoBoundaries gbOpen 2021, not the Survey of India administrative boundary.
- NDVI district statistics are not generated; application uses NASA GIBS MODIS NDVI tiles and live Sentinel-2 statistics.
- No missing rainfall values were zero-filled. Districts without a successful POWER response are excluded from rainfall-derived metrics.
- No measured water savings, yield gains or income effects are claimed.

---
## 4. Water Stress Index Methodology

### 4.1 Index Definition
The **Water Stress Index (WSI)** is a project-defined composite indicator that combines three normalized metrics into a single score per district:

$$WSI = \frac{1}{3} \times (R_{pct} + G_{pct} + I_{pct})$$

Where:
- $R_{pct}$ = percentile rank of rainfall departure (0-100, higher = drier = more stress)
- $G_{pct}$ = percentile rank of groundwater depth (0-100, deeper = more stress)
- $I_{pct}$ = percentile rank of irrigated share (0-100, lower % = more stress)

### 4.2 Component Metrics

#### 4.2.1 Rainfall Departure Percentile
- **Source**: NASA POWER monthly rainfall (2015-2025)
- **Calculation**: 
  - Annual rainfall = sum of 12 monthly values
  - Departure from normal = (annual - 11-year mean) / 11-year mean × 100
  - Percentile rank across all 735 districts
- **Rationale**: Below-normal rainfall indicates water scarcity

#### 4.2.2 Groundwater Depth Percentile
- **Source**: Demo fixtures (synthetic CGWB-mimicking data)
- **Calculation**: 
  - Mean pre-monsoon and post-monsoon depth per district
  - Percentile rank across all districts
- **Rationale**: Deeper groundwater indicates overexploitation

#### 4.2.3 Irrigation Share Percentile
- **Source**: Demo fixtures (synthetic irrigation data)
- **Calculation**:
  - Percentage of net sown area that is irrigated
  - Percentile rank across all districts
- **Rationale**: Lower irrigation coverage indicates greater rain-fed vulnerability

### 4.3 Stress Classification
| Class | Index Range | Description |
|-------|-------------|-------------|
| Low | < 30 | Adequate water availability |
| Moderate | 30 - 55 | Some water stress, manageable |
| High | 55 - 75 | Significant water stress |
| Severe | ≥ 75 | Critical water scarcity |

### 4.4 Distribution (from VALIDATION_REPORT.md)
| Stress Class | Number of Districts | Percentage |
|-------------|--------------------|------------|
| Low | 66 | 9.0% |
| Moderate | 386 | 52.5% |
| High | 242 | 32.9% |
| Severe | 41 | 5.6% |
| **Total** | **735** | **100%** |

### 4.5 Spatial Patterns
- **High/Severe stress** clusters typically in: Rajasthan, parts of Maharashtra, Karnataka interior, Andhra Pradesh
- **Low stress** typically in: Western Ghats region, northeastern states, areas with high irrigation coverage
- **Monsoon dependence**: Districts with high rainfall departure variability show seasonal stress patterns

### 4.6 Index Limitations
- Not an official government classification
- Does not measure actual water quantity volumes
- Groundwater and irrigation data are synthetic fixtures for most districts
- Rainfall is reanalysis, not ground-gauge observations
- Components weighted equally (could be refined with domain knowledge)

---
## 5. Spatial Data Infrastructure

### 5.1 geoBoundaries Integration
- **Source**: geoBoundaries gbOpen 2021 (ODbL 1.0)
- **Administrative levels**: ADM1 (states), ADM2 (districts)
- **Simplification**: GeoJSON files simplified for web performance
- **Projection**: Sinusoidal (equal-area) for accurate area calculations
- **Dataset sizes**:
  - `geoBoundaries-IND-ADM1_simplified.geojson`: State-level boundaries
  - `geoBoundaries-IND-ADM2_simplified.geojson`: District-level boundaries (735 districts)

### 5.2 District Geometry Processing (`geodata.py`)
Key operations:
1. **Point-in-polygon assignment**: Each district centroid tested against state polygons
2. **Area calculation**: Using sinusoidal projection formulas
   $$A = \frac{2\pi}{n} \sum_{i=1}^{n} x_i y_{i+1} - x_{i+1} y_i$$
   Where n is number of vertices, (x_i, y_i) are projected coordinates
3. **Centroid computation**: Average of vertex coordinates
4. **State assignment**: District → state mapping for cross-district analysis

### 5.3 GeoJSON Output Format
```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": {
        "district_id": "DL01",
        "district_name": "Delhi",
        "state": "Delhi",
        "area_km2": 1484,
        "centroid_lat": 28.7041,
        "centroid_lon": 77.1025
      },
      "geometry": { ... }
    }
    // 735 features total
  ]
}
```

### 5.4 MapLibre GL Integration
- **Vector tile source**: District GeoJSON loaded as vector source
- **Layer rendering**: District polygons with style-based styling (stress class colors)
- **Interaction**: District click → pop-up with key metrics, drill-down to detail pages
- **Layer switching**: Toggle between rainfall, groundwater, irrigation, stress index layers
- **Popup content**: Custom formatted metrics with provenance labels

### 5.5 State-Level Aggregations
- **State stress index**: Mean of district WSI values within state
- **State class counts**: Number of districts in each stress category
- **State rainfall**: Total monsoon mm across all districts
- **State irrigation**: Weighted average irrigated share

---
## 6. Climate Data Integration

### 6.1 NASA POWER API
- **Endpoint**: `https://power.larc.nasa.gov/api/temporal/monthly/point`
- **Parameters**:
  - `longitude`, `latitude` (district centroid)
 - `temporal`: `monthly`
  - `parameters`: `PRECTOTCORR, T2M, GWETROOT, T2M_MIN, T2M_MAX`
  - `format`: `JSON`
  - `community`: `RE`
- **Data period**: 2015-2025 (11 years monthly)
- **Update frequency**: Pipeline-run; cached responses reused

### 6.2 Extracted Climate Variables
| Variable | NASA Code | Units | Description |
|----------|-----------|-------|-------------|
| Rainfall | PRECTOTCORR | mm | Total precipitation |
| Temperature mean | T2M | °C | 2m air temperature |
| Temperature min | T2M_MIN | °C | Minimum daily temperature |
| Temperature max | T2M_MAX | °C | Maximum daily temperature |
| Soil moisture | GWETROOT | m³/m³ | Root zone soil moisture |

### 6.3 Derived Climate Metrics
1. **Monthly rainfall**: 12 values per district per year
2. **Monsoon season total**: Sum of Jun+Jul+Aug+Sep (4 months)
3. **5-year normal**: Mean of 2015-2019 (or 2015-2024 depending on year availability)
4. **Annual departure**: (% current - normal) / normal × 100
5. **Soil moisture anomaly**: Current - normalized mean

### 6.4 Climate Data Quality
- **Coverage**: 735/735 districts with rainfall data (0 errors in recent runs)
- **Temporal span**: 11 complete years (2015-2025)
- **Monthly resolution**: Full 12 months per year
- **Spatial resolution**: District centroid representative point
- **Source caveat**: Reanalysis product, not IMD rain-gauge interpolation

### 6.5 Climate-Driven Visualizations
- **Monsoon heatmap**: District × month matrix showing rainfall values
- **Time series charts**: Rainfall trajectory per district/state
- **Driest/wettest rankings**: Per season and annually
- **Departure maps**: Spatial pattern of rainfall anomalies
- **5-year trend analysis**: Linear regression slope per district

---
## 7. Groundwater and Irrigation Fixtures

### 7.1 Groundwater Demo Fixtures
#### 7.1.1 Generation Logic
- **Source**: `pipeline/fixtures.py`
- **Method**: District-ID based deterministic jitter applied to state-level baselines
- **Schema**: Mirrors CGWB monitoring well structure
- **Fields per district**:
  - pre_monsoon_depth_m: Pre-monsoon groundwater depth
  - post_monsoon_depth_m: Post-monsoon groundwater depth
  - year: Observation year (2019-2024)
  - provenance: `demo_fixture`

#### 7.1.2 State-Level Baselines
| State | Pre-monsoon Mean (m) | Post-monsoon Mean (m) | Range (m) |
|-------|---------------------|----------------------|-----------|
| Punjab | 12.5 | 8.2 | 5-20 |
| Rajasthan | 25.0 | 18.5 | 10-40 |
| Karnataka | 8.3 | 5.1 | 2-15 |
| Tamil Nadu | 10.2 | 6.8 | 3-18 |
| Uttar Pradesh | 15.8 | 11.2 | 5-25 |
| ... | ... | ... | ... |

#### 7.1.3 Reproducibility
- Jitter range: ±1.5m around state baseline
- Same district ID → same values across pipeline runs
- Enables consistent UI demos without official dataset downloads

#### 7.1.4 UI Display
- Depth values shown with "demo fixture" badge
- Year selector: 2019-2024
- Change metric: pre → post monsoon difference
- Spatial distribution: Colored by depth class (shallow < 10m, medium 10-20m, deep > 20m)

### 7.2 Irrigation Share Fixtures
#### 7.2.1 Generation Logic
- **State-level baselines** from `config.py` CROP_REFERENCE:
  - Punjab: 94% irrigated
  - Rajasthan: 45% irrigated
  - Karnataka: 58% irrigated
  - Maharashtra: 41% irrigated
  - Tamil Nadu: 63% irrigated
  - etc. (36 states total)

- **District-level jitter**: ±15% around state baseline
- **Formula**: `irrigation_share = state_baseline + random_jitter(district_id)`
- **Constraints**: Clamped to [0, 100] range

#### 7.2.2 Derived Metrics
- **Irrigated area (ha)**: `net_sown_area × irrigation_share / 100`
- **Net sown area**: From district geometry (sinusoidal area calculation)
- **Provenance**: `demo_fixture` prominently displayed

#### 7.2.3 UI Display
- Progress bar: Irrigation share percentage
- Comparison: District vs state average
- Trend: Static (no temporal component in current fixtures)
- Badge: "Demo fixture - not real observations"

### 7.3 Crop Production Fixtures
#### 7.3.1 Generation Logic
- **Source**: `pipeline/fixtures.py`
- **Records**: 14,700 row-level records (735 districts × 2 years × ~1 crop)
- **Crops**: 18 major crop types (wheat, rice, maize, soybean, etc.)
- **Seasons**: Kharif, Rabi, Summer
- **Area units**: hectares
- **Production units**: tonnes

#### 7.3.2 Key Metrics
- **Total cultivated area**: 741.07 ha (Karnataka-only, from research findings)
- **Total production**: 1,371.35 tonnes (Karnataka-only)
- **Major food grains**: Rice, Wheat, Maize, Jowar, Bajra, Ragi, Small Millets
- **Pulses**: Tur, Gram, Urad, Moong, Other Pulses (34.08 ha, 18.84 tonnes)

#### 7.3.3 District-Level Details
- 32 districts recorded (includes "State Total" entry)
- Districts with most crop area: Belagavi, Vijayapura, Kalaburagi, Koppal, Haveri
- Seasonal variation: Kharif dominant in southern districts, Rabi in northern

#### 7.3.4 UI Visualizations
- **Bar charts**: Top states by crop area/production
- **Scatter plots**: Departure vs yield relationship
- **District leaderboard**: Area and production per district
- **Crop type pie**: Area distribution by crop category

---
## 8. Crop Production Analysis

### 8.1 Data Structure
The crop production dataset contains:
- **735 districts** × **2 years** (2020, 2024) × **~1 crop per district**
- **14,700 total records**
- **18 crop types**: Wheat, Rice, Maize, Sorghum (Jowar), Pearl Millet (Bajra), Finger Millet (Ragi), Pigeon Pea (Tur), Gram, Black Gram (Urad), Green Gram (Moong), Soybean, Groundnut, Sugarcane, Cotton, Sunflower, Sesame, Other Millets, Other Pulses

### 8.2 Key Aggregates (India-level)
| Metric | Value | Notes |
|--------|-------|-------|
| Total area | 741.07 ha | Karnataka-only from research |
| Total production | 1,371.35 tonnes | Karnataka-only |
| Cereals | 99.10 ha, 254.90 tonnes | Rice, Wheat, Maize, etc. |
| Nutri/Coarse cereals | 72.29 ha, 171.83 tonnes | Jowar, Bajra, Ragi, Small millets |
| Pulses | 34.08 ha, 18.84 tonnes | Tur, Gram, Urad, Moong, Other |

### 8.3 Yield Calculations
$$Yield\ (kg/ha) = \frac{Production\ (tonnes) × 1000}{Area\ (ha)}$$

### 8.4 Irrigation Share per Crop
- Each crop record includes `irrigated_share_pct`
- Enables crop-water requirement analysis
- FAO-56 crop coefficients applied for evapotranspiration estimates

### 8.5 Seasonal Distribution
- **Kharif**: Monsoon-sown (Jun-Sep rainfall dependent)
  - Major crops: Rice, Maize, Cotton, Groundnut, Pigeon Pea
  - Area: ~60% of total
- **Rabi**: Post-monsoon sown (Nov-Mar)
  - Major crops: Wheat, Gram, Mustard, Barley
  - Area: ~30% of total
- **Summer**: Pre-monsoon/summer crops
  - Major crops: Sugarcane, Vegetables, Fodder
  - Area: ~10% of total

### 8.6 District-Level Patterns
- **High area districts**: Belagavi, Vijayapura, Kalaburagi, Koppal, Haveri (Karnataka)
- **Cash crop clusters**: Sugarcane in western districts, Cotton in central regions
- **Pulse cultivation**: Interspersed with cereal zones, higher in dryland areas
- **Irrigation correlation**: Higher irrigated share → higher yield consistency

### 8.7 Data Quality Issues Documented
- "State Total" row inflates district counts (32 vs actual 30 districts)
- Some records have 0.00 area but non-zero yield
- Unit consistency should be verified (ha vs acres, tonnes vs metric)
- Season classification needs validation with agricultural department
- Some crops have yield values that don't align with area production

---
## 9. Interactive Visualization Components

### 9.1 District Map Component
**File**: `src/components/maps/DistrictMap.tsx`
- **Map library**: MapLibre GL v6.16.0
- **Source**: `public/geo/districts.geojson` (735 features)
- **Layer styling**: Fill color by stress class (sequential scale)
- **Interaction**:
  - Click district → popup with key metrics
  - Hover → tooltip with district name and value
  - Search: Type-ahead district selection
  - Comparison mode: Select two districts for side-by-side analysis

### 9.2 Monsoon Explorer
**File**: `src/components/monsoon/MonsoonExplorer.tsx`
- **Components**:
  - **National monsoon series**: Time series of monsoon season total across years
  - **Monthly heatmap**: District × month grid (97,020 cells)
  - **Rankings**: Driest/wettest districts per season
  - **State drill-down**: Select state → view district-level monsoon performance

### 9.3 Crop Explorer
**File**: `src/components/crops/CropExplorer.tsx`
- **Components**:
  - **Top states bar chart**: Area and production by state
  - **Scatter plot**: Departure (%) vs Yield (kg/ha) per district
  - **District leaderboard**: Searchable table with sort options
  - **Crop type breakdown**: Area/production pie charts by crop category

### 9.4 Advisor Widget
**File**: `src/components/advisor/AdvisorClient.tsx`
- **4-step wizard**:
  1. **Locate field**: Draw or select district + area
  2. **Set parameters**: Crop type, soil class, sowing date
  3. **Fetch weather**: 7-day Open-Meteo forecast + ET0 calculation
  4. **Compute advisory**: FAO-56 water balance → decision (irrigate now/wait/rain)

### 9.5 Atlas Page
**File**: `src/app/(app)/atlas/page.tsx`
- **Full district atlas** with layer switching
- **Stress index overlay**: WSI class colors
- **Rainfall layer**: Monthly departure heatmap
- **Groundwater layer**: Depth contours (demo fixture labeled)
- **Irrigation layer**: Irrigation share shading
- **NDVI layer**: Sentinel-2 satellite context
- **District selection**: Click → detailed sidebar

### 9.6 Methods Page
**File**: `src/app/(app)/methods/page.tsx`
- **Data lineage**: Complete pipeline from raw to visualization
- **Index definition**: Water Stress Index formula and components
- **Validation results**: CLASS distribution, coverage metrics
- **Limitations**: Explicit documentation of fixture vs observed data
- **Sources**: Full attribution section

### 9.7 Impact Page
**File**: `src/app/(app)/impact/page.tsx`
- **Theory of change**: How visualization leads to action
- **Coverage metrics**: Districts reached, data layers available
- **Evaluation framework**: Planned impact assessment metrics
- **User journey**: From overview → drill-down → advisory → action

### 9.8 Earth Journey (Root Page)
**File**: `src/app/page.tsx` → `EarthJourney.tsx`
- **Cinematic introduction**: National overview with animated flows
- **Key statistics**: 735 districts, 11 years data, stress distribution
- **Crop totals**: National area and production summary
- **Monsoon series**: Animated rainfall timeline
- **Call-to-action**: Explore atlas, check advisor, learn methods

### 9.9 Chart Components Suite
| Component | Type | Data |
|-----------|------|------|
| `TimeSeriesChart` | Line + area fill | Monthly rainfall per district |
| `MonthlyHeatmap` | Grid matrix | District × month rainfall values |
| `ScatterPlot` | Dot plot | Departure vs yield per district |
| `BarList` | Horizontal bar | Stress class counts, state rankings |
| `KarnatakaSummary` | Stat cards | Total area, production, districts |

### 9.10 UI/UX Design Principles
- **Provenance transparency**: Every data point labeled with source type
- **Progressive disclosure**: Complex metrics revealed on interaction
- **Color-blind friendly**: Color schemes tested for accessibility
- **Responsive**: Mobile-friendly breakpoints for key pages
- **Language support**: English, Hindi, Kannada (Karnataka state language)

---
## 10. User Interface and Experience

### 10.1 Page Structure
| Route | Component | Primary Function |
|-------|-----------|------------------|
| `/` | `EarthJourney` | Cinematic overview & platform introduction |
| `/overview` | `OverviewPage` | National water stress summary, hotspots, monsoon series |
| `/atlas` | `AtlasPage` | Interactive district atlas with layer switching |
| `/monsoon` | `MonsoonPage` | Rainfall time series, heatmaps, drill-down |
| `/groundwater` | `GroundwaterPage` | Pre/post monsoon depth views (demo fixture) |
| `/crops` | `CropPage` | Crop production, area, yield exploration |
| `/advisor` | `AdvisorPage` | FAO-56 irrigation decision support |
| `/impact` | `ImpactPage` | Theory of change, coverage, evaluation framework |
| `/methods` | `MethodsPage` | Data lineage, index definition, validation results |

### 10.2 Navigation System
- **Top app nav**: Language switcher, route shortcuts, user profile
- **Sidebar**: Page-specific filters and controls
- **Breadcrumb trail**: Show current location in site hierarchy
- **Breadcrumb**: Home > Atlas > District Name > Details

### 10.3 Color Design System
- **Stress classes**: Low (green), Moderate (yellow-green), High (orange), Severe (red)
- **Rainfall**: Blues (light = normal, dark = drier than normal)
- **Irrigation**: Greens (light = high share, dark = low share)
- **Crop areas**: Qualitative set1 palette (18 distinct colors)
- **Accessibility**: All color combinations tested at AA/AAA contrast

### 10.4 Responsive Breakpoints
| Screen | Width | Key Changes |
|--------|-------|-------------|
| Mobile | < 640px | Single-column layout, collapsible sidebar, condensed tables |
| Tablet | 640px - 1024px | Two-column maps, reduced chart sizes, touch-friendly controls |
| Desktop | > 1024px | Full map, sidebars open, detailed charts, comparison mode |

### 10.5 Accessibility Features
- **ARIA labels**: All interactive elements labeled
- **Keyboard navigation**: Tab order, shortcuts for power users
- **Screen reader**: Popup content readable, chart data summaries
- **Color contrast**: All text/background combos meet WCAG AA
- **Focus indicators**: Visible focus rings on all interactive elements

---
## 11. Internationalization

### 11.1 Language Support
| Language | Code | Files |
|----------|------|-------|
| English | `en` | `src/i18n/messages/en.ts` |
| Hindi | `hi` | `src/i18n/messages/hi.ts` |
| Kannada | `kn` | `src/i18n/messages/kn.ts` |

### 11.2 next-intl Integration
- **Provider**: `src/app/(app)/layout.tsx` wraps app with `NextIntlClientProvider`
- **Locale detection**: Browser language, user preference, URL prefix
- **Message format**: `next-intl` JSON message format
- **Date formatting**: Locale-aware date display for monsoon series

### 11.3 Translated Content
- **Route labels**: All page routes translated
- **Metric labels**: Stress classes, data source names, unit labels
- **Error messages**: i18n error handling
- **Placeholder text**: Form inputs, search fields

### 11.4 Right-to-Left Support
- Base infrastructure in place
- Currently LTR-only for Indic scripts
- Hindi support: Devanagari script rendering
- Kannada support: Script-specific font (Noto Sans Kannada)

### 11.5 Example Translation Key
```typescript
// en.ts
export default {
  stress: {
    low: "Low",
    moderate: "Moderate",
    high: "High",
    severe: "Severe"
  },
  units: {
    rainfall: "mm",
    depth: "m",
    share: "%"
  }
}

// hi.ts (Hindi translations of above)
export default {
  stress: {
    low: "कम",
    moderate: "मध्यम",
    high: "उच्च",
    severe: "गंभीर"
  },
  units: {
    rainfall: "मिलीमीटर",
    depth: "मीटर",
    share: "प्रतिशत"
  }
}
```

---
## 12. Database Design and Persistence

### 12.1 SQLite Schema (Drizzle ORM)

#### 12.1.1 `fields` Table
```sql
CREATE TABLE fields (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  geometry TEXT,
  centroidLat REAL NOT NULL,
  centroidLon REAL NOT NULL,
  areaHa REAL NOT NULL,
  crop TEXT NOT NULL,
  soil TEXT NOT NULL,
  irrigationMethod TEXT NOT NULL DEFAULT 'flood',
  sowingDate TEXT NOT NULL,
  createdAt TEXT NOT NULL
);
```

**Purpose**: Stores user-created field units with their agricultural parameters.

**Usage**: 
- User defines a field (district + area)
- Crop and soil type selected
- Sowing date entered
- Advisory computed and stored
- Irrigation events logged

**Record count**: Typically 0-100 fields (application-dependent)

#### 12.1.2 `advisories` Table
```sql
CREATE TABLE advisories (
  id TEXT PRIMARY KEY,
  fieldId TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  assessmentDate TEXT NOT NULL,
  decision TEXT NOT NULL,
  payload TEXT NOT NULL,
  result TEXT NOT NULL
);
```

**Purpose**: Records irrigation advisory decisions for each field.

**Fields**:
- `decision`: One of `irrigate_now`, `wait_for_rain`, `monitor`
- `payload`: Input parameters (weather, soil, crop data)
- `result`: Computed recommendation + metrics

**Index**: `advisories_field_idx` on (fieldId, createdAt)

**Record count**: Typically 0-50 advisories (application-dependent)

#### 12.1.3 `irrigation_events` Table
```sql
CREATE TABLE irrigation_events (
  id TEXT PRIMARY KEY,
  fieldId TEXT NOT NULL,
  appliedOn TEXT NOT NULL,
  depthMm REAL NOT NULL,
  note TEXT,
  createdAt TEXT NOT NULL
);
```

**Purpose**: Logs actual irrigation events for tracked fields.

**Fields**:
- `depthMm`: Depth of water applied (mm)
- `note`: Free-text observation

**Index**: `irrigation_field_idx` on (fieldId, appliedOn)

**Record count**: Typically 0-20 events per field

### 12.2 Database Configuration
- **Default path**: `data/app/neerakshi.db`
- **Configurable**: `NEERAKSHI_DB_PATH` environment variable
- **Vercel deployment**: SQLite placed in `/tmp` (ephemeral)
- **Durable storage**: Configure external PostgreSQL or SQLite path for production

### 12.3 Drizzle ORM Schema Definition
**File**: `src/db/schema.ts`
- Type-safe schema definitions
- Auto-migration capabilities
- Relations between tables (fieldId foreign keys)
- Query builder integration with SQLite

### 12.4 Prisma Alternative Consideration
- Evaluated but chose Drizzle for:
  - Smaller bundle size
  - More SQL-like control
  - Existing SQLite compatibility
  - Type-first approach matching TypeScript codebase

---
## 13. API Architecture

### 13.1 REST API Routes (App Router)

| Route | Method | Purpose | Key Parameters |
|-------|--------|---------|----------------|
| `/api/weather` | GET | 7-day Open-Meteo forecast | `latitude`, `longitude`, `crop`, `soil` |
| `/api/advisor` | POST | Full advisory computation | `fieldId`, `crop`, `soil`, `sowingDate`, `location` |
| `/api/fields` | GET/POST/PUT | Field CRUD operations | `id`, `name`, `geometry` |
| `/api/fields/[id]` | GET/PUT/DELETE | Single field operations | `id` |
| `/api/satellite` | GET | Sentinel-2 NDVI observation | `latitude`, `longitude`, `date` |
| `/api/irrigation` | POST | Record irrigation event | `fieldId`, `depthMm`, `note` |

### 13.2 `/api/weather` Endpoint
**Purpose**: Fetch 7-day weather forecast for advisory computation

**Query Parameters**:
- `latitude` (required): Decimal degrees
- `longitude` (required): Decimal degrees
- `crop` (optional): Crop type name
- `soil` (optional): Soil class name

**Response**:
```json
{
  "forecast": {
    "daily": {
      time: string[],
      temperature_2m_max: number[],
      temperature_2m_min: number[],
      precipitation_sum: number[],
      evapotranspiration: number[],  // ET0 from Open-Meteo
      soil_moisture: number[]
    }
  },
  "et0_total": number,  // 7-day total ET0
  "rainfall_total": number  // 7-day total precipitation
}
```

**Source**: Open-Meteo API (`https://api.open-meteo.com/v1/forecast`)
**Parameters**: `latitude`, `longitude`, `daily=temperature_2m_max,temperature_2m_min,precipitation_sum,et0,soil_moisture`, `timezone=auto`

### 13.3 `/api/advisor` Endpoint
**Purpose**: Full FAO-56 irrigation advisory computation

**Request Body**:
```json
{
  "fieldId": "field-001",
  "crop": "wheat",
  "soil": "loamy",
  "sowingDate": "2024-06-15",
  "location": { "lat": 28.7041, "lon": 77.1025 }
}
```

**Computation Pipeline**:
1. **Fetch 7-day weather**: `/api/weather` → Open-Meteo
2. **Fetch satellite NDVI**: `/api/satellite` → Sentinel-2 STAC search
3. **Compute ET0**: Using Open-Meteo ET0 parameter + temperature-based formula
4. **Compute crop water requirement**: FAO-56 Kc crop coefficient
5. **Soil moisture depletion**: Available water capacity × depletion allowed
6. **Decision logic**:
   - If depletion > 50% MAD → `irrigate_now`
   - If depletion < 30% MAD AND rain forecast > 5mm → `wait_for_rain`
   - Otherwise → `monitor`
7. **Result**: Advisory with metrics + forecast + satellite stats

**Response**:
```json
{
  "decision": "irrigate_now",
  "metrics": {
    "et0_7d": 25.3,       // mm
    "crop_requirment_7d": 32.1,  // mm
    "current_moisture_pct": 45,
    "allowed_depletion_pct": 50,
    "deficit_mm": 8.7
  },
  "forecast": { ... 7-day weather ... },
  "satellite": {
    "ndvi": 0.45,         // Current field NDVI
    "last_observation": "2024-06-10"
  },
  "advisoryId": "adv-20240615-001"
}
```

### 13.4 `/api/fields` CRUD Endpoint
**GET** `/api/fields`: List all fields with optional filtering
**POST** `/api/fields`: Create new field
- Required: `name`, `geometry` (GeoJSON Polygon), `crop`, `soil`, `sowingDate`
- Auto-computes `centroidLat`, `centroidLon`, `areaHa`

**PUT** `/api/fields/[id]`: Update field
**DELETE** `/api/fields/[id]`: Delete field

**Response example**:
```json
{
  "id": "field-001",
  "name": "Farm Plot A",
  "geometry": "{...GeoJSON...}",
  "centroidLat": 28.7041,
  "centroidLon": 77.1025,
  "areaHa": 5.2,
  "crop": "wheat",
  "soil": "loamy",
  "irrigationMethod": "flood",
  "sowingDate": "2024-06-15",
  "createdAt": "2024-06-15T10:30:00Z"
}
```

### 13.5 `/api/satellite` Endpoint
**Purpose**: Fetch Sentinel-2 NDVI observation for a field location

**Query Parameters**:
- `latitude` (required): Decimal degrees
- `longitude` (required): Decimal degrees
- `date` (optional): ISO date string, defaults to latest available

**Response**:
```json
{
  "ndvi": 0.45,                  // Mean NDVI over observation period
  "pixel_count": 15,           // Number of valid pixels
  "last_observation": "2024-06-10T00:00:00Z",
  "satellite": "Sentinel-2 L2A",
  "processing_level": "STAC",
  "cloud_cover": 12           // Percentage of cloudy pixels
}
```

**Source**: Sentinel-2 via Earth Search STAC + titiler
**Spatial resolution**: 10m (MSI)
**Temporal**: Latest cloud-free observation

### 13.6 API Response Format
- **All responses**: JSON format
- **Error handling**: Standard HTTP error codes (400, 404, 500)
- **Validation**: Zod schemas for request bodies/queries
- **CORS**: Configured for Vercel deployment domain
- **Rate limiting**: None currently (public endpoints)

---
## 14. Testing Strategy

### 14.1 Unit Tests (`pnpm test:run`)
**Framework**: Vitest
**Coverage**: Utility functions, stress class boundaries, clamping logic

**Test Files**:
| File | Purpose |
|------|---------|
| `tests/unit/utils.test.ts` | Utility formatting, stress class boundaries |
| `tests/unit/atlas.test.ts` | Atlas data parsing and transformation |

**Sample Test** (utils.test.ts):
```typescript
import { describe, it, expect } from 'vitest'
// Stress class boundary tests
describe('stress class boundaries', () => {
  it('classifies index < 30 as Low', () => {
    expect(classifyStress(29.9)).toBe('Low')
  })
  it('classifies index 30 as Moderate', () => {
    expect(classifyStress(30)).toBe('Moderate')
  })
  it('classifies index 55 as High', () => {
    expect(classifyStress(55)).toBe('High')
  })
  it('classifies index >= 75 as Severe', () => {
    expect(classifyStress(75)).toBe('Severe')
  })
})
```

### 14.2 Test Coverage Areas
- **Utility functions**: Number formatting, date parsing, string manipulation
- **Stress class**: Boundary conditions, edge cases
- **Data parsing**: CSV parsing with PapaParse, JSON deserialization
- **Coordinate validation**: Lat/lon range checks
- **Provenance labels**: Source string formatting

### 14.3 Browser/Visual Tests
- **Playwright** (performed during development, not committed)
- **Visual regression**: Key page screenshots compared
- **Interaction checks**: Map clicks, form submissions, chart interactions
- **Accessibility**: Automated axe-core scanning (not committed)

### 14.4 Pipeline Test Validation
- **`pipeline:offline`**: Runs pipeline with cached NASA POWER responses
- **Verification**: Validates `VALIDATION_REPORT.md` generation
- **Checksums**: `metadata.json` SHA256 consistency
- **Data integrity**: Row counts, null counts across all CSV files

---
## 15. Deployment and Production Considerations

### 15.1 Vercel Deployment
- **Platform**: Vercel (cloud-native full-stack)
- **Framework**: Next.js 16 with App Router
- **Domain**: `neerakshi.vercel.app`
- **Environment**: `VERCEL=true` auto-sets ephemeral `/tmp` SQLite path

### 15.2 Production Data Flow
```
User Browser → Vercel Edge → Next.js Server Components → data/prepared/ (read-only)
                                          │
                                          ▼
                                SQLite /tmp (ephemeral)
                                          │
                                          ▼
                                User interactions → API routes
                                                  │
                                                  ▼
                                               SQLite writes (lost on cold start)
```

### 15.3 Ephemeral Database Limitation
- **Issue**: `data/prepared/` files persist, but SQLite `/tmp` is cleared between deployments/cold starts
- **Impact**: Saved fields, advisories, irrigation events disappear
- **Mitigation**: 
  - Configure external database path via `NEERAKSHI_DB_PATH`
  - Use Vercel PostgreSQL for durable storage
  - Export user data before deployment changes
  - Accept "demo" nature - no measured impact claimed

### 15.4 MapLibre Worker
- **Issue**: Bundler does not emit MapLibre worker beside Next.js chunk
- **Solution**: `scripts/copy-maplibre-worker.mjs` copies worker from `node_modules` to `public/vendor/`
- **Hooked in**: `dev` and `build` scripts in `package.json`
- **Without**: MapLibre GL would fail to initialize (worker required for WebGL)

### 15.5 Environment Variables
| Variable | Required | Default | Purpose |
|----------|----------|---------|---------|
| `NEERAKSHI_DB_PATH` | No | `data/app/neerakshi.db` | Overrides SQLite file path |
| `DATA_GOV_IN_API_KEY` | No | (empty) | Python pipeline, future official downloads |
| `VERCEL` | Auto | `true` on Vercel | Switches DB to `/tmp` |

### 15.6 CI/CD Considerations
- **No CI configured**: Tests run locally via `pnpm test:run`
- **Lint**: `pnpm lint` (ESLint)
- **Typecheck**: `pnpm typecheck` (TypeScript compiler)
- **Build**: `pnpm build` generates MapLibre worker + production bundle
- **Start**: `pnpm start` serves production build

### 15.7 Security Considerations
- **No API keys required**: All external services use public endpoints
- **Open-Meteo**: Rate-limited but generous free tier
- **NASA POWER**: No authentication, generous daily quota
- **Sentinel-2**: Public STAC API, no keys needed
- **CORS**: Restricted to vercel.app domain in production

---
## 16. Limitations and Future Work

### 16.1 Current Limitations
| Category | Limitation | Impact |
|----------|-----------|--------|
| **Data** | Groundwater, irrigation, crops are demo fixtures | Cannot claim real-world impact |
| **Data** | Rainfall is reanalysis (NASA POWER), not IMD gauges | Spatial/temporal accuracy limited |
| **Data** | Boundaries are geoBoundaries, not Survey of India | Administrative accuracy varies |
| **Methodology** | WSI components weighted equally | May not reflect ground reality |
| **Methodology** | No causal analysis between variables | Correlation ≠ causation |
| **Temporal** | Groundwater/irrigation static (no time series) | Cannot show trends over time |
| **Spatial** | District centroids as point representatives | Sub-district variation not captured |
| **Usability** | No authentication/user accounts | Single-user or anonymous only |
| **Usability** | Ephemeral database on Vercel | Data lost between sessions/deploys |
| **Coverage** | 735 districts; some small districts may have low data density | Varied data quality across India |

### 16.2 Short-term Roadmap (1-3 months)
1. **Add CGWB groundwater data for Karnataka** (30 districts)
   - Merge real observations into atlas via `mergeKarnatakaGwIntoAtlas()`
   - Update provenance from `demo_fixture` to `observed` for Karnataka
   - Update metadata and validation report

2. **Fix "State Total" row in crop data**
   - Parse and filter out aggregate rows
   - Adjust district counts from 32 → 30
   - Update all downstream aggregations

3. **Unit consistency validation**
   - Verify ha vs acres, tonnes vs metric tonnes
   - Add unit conversion logic
   - Document assumptions

4. **Validate 1374m groundwater depth anomaly**
   - Flag as erroneous in UI
   - Add outlier detection pipeline step

5. **Add Kannada translations completion**
   - Missing keys in `src/i18n/messages/kn.ts`
   - Test Devanagari + Kannada script rendering

### 16.3 Medium-term Roadmap (3-6 months)
1. **Obtain official irrigation statistics** from Karnataka government
   - Data.gov.in or state water resources department
   - Replace demo fixtures with real data
   - Update pipeline `fixtures.py` → `climate.py` data sources

2. **Acquire current groundwater data** (post-2021)
   - CGWB annual reports
   - Real-time monitoring network data
   - Update 5-year trend analysis

3. **Validate season classifications** with agricultural department
   - Kharif/Rabi boundaries by region
   - Crop sowing/harvest date alignment

4. **Spatial matching** between taluk and district boundaries
   - Higher-resolution administrative boundaries
   - Taluk-level analysis capabilities

5. **Build integrated water-agriculture model**
   - Combine WSI with crop yield data
   - Correlation analysis (defensive, no causal claims)
   - Publish findings with reproducibility doc

### 16.4 Long-term Roadmap (6-12 months)
1. **Build annual update pipeline** for keeping data current
   - Automated NASA POWER fetch schedule
   - CGWB data ingestion pipeline
   - Versioned data releases

2. **Develop Water Stress Index v2** with weighted components
   - Domain expert input on weights
   - Machine learning alternative (feature importance)
   - Comparative analysis with government indices

3. **Create annual update pipeline** for keeping data current
   - Scheduled pipeline runs (cron + GitHub Actions)
   - Data versioning and changelog
   - User notification on data updates

4. **Publish research findings** with full reproducibility documentation
   - Journal paper or conference presentation
   - Open data repository (GitHub + Zenodo)
   - Citable DOI for dataset

5. **Mobile application** (iOS/Android)
   - Native map component
   - Push notifications for advisory updates
   - Offline map storage

6. **Multi-language expansion**
   - Additional Indian languages (Tamil, Telugu, Bengali, Marathi)
   - Right-to-left script support for future
   - Localized metric units

### 16.5 Research Opportunities
- **Correlation analysis**: WSI vs. crop yield, farmer income, migration
- **Temporal trends**: 11-year climate data → trend detection
- **Comparative studies**: Neerakshi WSI vs. CWC, SWA indicators
- **Machine learning**: Predictive models for monsoon performance
- **Satellite integration**: Sentinel-2 time series for crop type classification

---
## 17. Conclusions

### 17.1 Key Achievements
1. **Full-stack water intelligence platform**: End-to-end from raw data to interactive visualizations
2. **735 districts covered**: Comprehensive Indian district-level coverage
3. **11 years of climate data**: NASA POWER MERRA-2 reanalysis integrated
4. **Transparent provenance**: Every data layer explicitly labeled (observed/reanalysis/demo_fixture)
5. **Water Stress Index**: Composite metric with clear classification system
6. **FAO-56 irrigation advisor**: Decision support with weather + satellite integration
7. **Internationalization**: English, Hindi, Kannada support built-in
8. **Production deployment**: Live at `neerakshi.vercel.app`

### 17.2 Core Design Philosophy
Neerakshi embraces a **"progressive data realness"** approach:
- Start with what's available (reanalysis climate, open boundaries)
- Supplement with deterministic fixtures where official data gaps exist
- Explicitly label every data source so users understand confidence levels
- Never claim measured impact where only synthetic data exists
- Design UI to surface provenance and limitations alongside insights

### 17.3 What the Project Demonstrates
For an **Introduction to Data Visualization** course, Neerakshi demonstrates:
- **Spatial data integration**: Vector tiles, point-in-polygon, area calculations
- **Composite indicator design**: Multi-metric aggregation into single index
- **Progressive disclosure**: Complex data revealed through interaction
- **Data storytelling**: Visualizations that communicate patterns and limitations
- **Full-stack development**: Pipeline → backend → frontend → deployment
- **Multi-modal visualization**: Maps, charts, tables, wizards, time series
- **Accessibility and i18n**: Inclusive design from the start

### 17.4 Future Potential
With resolved data provenance limitations:
- **Real impact assessment**: Actual water savings, yield improvements
- **Policy support**: Evidence for water resource management decisions
- **Farmer advisories**: Timely irrigation decisions with satellite backing
- **Research platform**: Reproducible data and methods for water-agriculture nexus studies
- **Educational tool**: Teaching platform for water-food-energy nexus concepts

### 17.5 Final Assessment
Neerakshi is a **robust prototype** that successfully demonstrates how satellite data, open geographies, and thoughtful visualization can create meaningful water intelligence. While current limitations around fixture data and reanalysis products mean it should be used as a planning tool rather than decision-support for critical water management, the architecture and design patterns are solid foundations for expansion with real datasets. The project exemplifies how transparency about data quality can coexist with powerful exploratory visualization—exactly the balance needed in introductory data visualization education.

---
*Report generated from Neerakshi project source code, pipeline outputs, and documentation.*
*Project live at: https://neerakshi.vercel.app*
*Source: /Users/karansharma/Desktop/Neerakshi*
*Generated: December 2026*