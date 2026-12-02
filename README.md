AgriTwin 3D: Virtual Greenhouse, Agrobiodiversity & IoT Digital Twin

AgriTwin 3D is an interdisciplinary Controlled Environment Agriculture (CEA) research, educational, and precision farming platform. It bridges biophysical plant growth modeling (in-silico simulation) with real-time IoT greenhouse monitoring and automated remote actuation (Digital Twin).

Developed on the research and educational base of the Armenian National Agrarian University (ANAU), Vanadzor Branch.

Core Capabilities

1. In-Silico Physiological & Epidemiological Simulator

Liebig’s Law of the Minimum ($G_m$): Dynamically calculates daily biomass accumulation ($\Delta B$) based on limiting microclimatic and soil factors.

Cardinal Temperatures $f(T)$: Uses asymmetric Gaussian response curves ($\sigma_2 < \sigma_1$) to model enzymatic activity, optimal growth zones, and heat shock denaturation.

Daily Light Integral $f(\text{DLI})$: Integrates Photosynthetically Active Radiation ($\text{PAR}$, $400\text{--}700\text{ nm}$) into $\text{mol}\cdot\text{m}^{-2}\cdot\text{day}^{-1}$, accounting for light saturation and photoinhibition.

$\text{CO}_2$ Enrichment Kinetics: Implements Michaelis-Menten kinetics with compensation points ($\Gamma$) and high-concentration stomatal closure thresholds ($>1500\text{ ppm}$).

Abiotic Stress & Pathogen Prediction: Tracks soil moisture deficits ($<25\%$), root hypoxia ($>85\%$), NPK nutrient depletion, and early fungal infection risks (Botrytis cinerea / Phytophthora when $T > 28^\circ\text{C}$ and $\text{RH} > 85\%$).

2. Agrobiodiversity & Polyculture Modeling

Stratified Canopy Shading: Simulates multi-layer $\text{C}_3$ and $\text{C}_4$ polycultures (e.g., maize, tomato, broccoli, basil) using Beer-Lambert light attenuation ($I = I_0 e^{-k \cdot \text{LAI}}$).

Shannon-Wiener Diversity Index ($H'$): Quantifies species diversity ($H' = -\sum p_i \ln p_i$) and models epidemiological buffering against pathogen spread.

3. Live IoT Digital Twin & Edge Fail-Safe Control

Real-Time 3D Visualization: Built with Three.js / WebGL, rendering procedural plant growth, leaf health coloration, and live greenhouse telemetry.

ESP32-S3 + MQTT Telemetry: Streams air temperature, humidity, capacitive soil moisture, PAR, and NDIR $\text{CO}_2$ data every 5 seconds.

Remote & Autonomous Actuation: Controls drip irrigation solenoid valves, ventilation fans, grow lights, and misting systems via web dashboard or onboard FreeRTOS edge fail-safe rules.

System Architecture

The platform follows a modular 3-tier architecture:

Frontend (3D & UI): TypeScript, React, Three.js / React Three Fiber, Tailwind CSS, Recharts.

Backend & Simulation Core: Python 3.11+, FastAPI, NumPy/SciPy, PostgreSQL, TimescaleDB.

IoT & Hardware Layer: ESP32-S3, SHT31-D, MH-Z19B ($\text{CO}_2$), AS7341 (PAR), Capacitive Soil Sensors, Eclipse Mosquitto (MQTTS).

MQTT Telemetry Payload Example

Topic: greenhouse/zone_1/telemetry

{
  "device_id": "esp32_vanadzor_01",
  "timestamp": "2026-11-30T15:10:05Z",
  "sensors": {
    "air_temp_c": 24.6,
    "air_humidity_pct": 64.2,
    "soil_moisture_pct": 61.5,
    "par_umol": 485.0,
    "co2_ppm": 910
  },
  "actuators_state": {
    "irrigation": false,
    "fan": true,
    "grow_light": true,
    "misting": false
  }
}


Experimental Results

+41% faster vegetative maturation under optimized $\text{DLI}$ ($24\text{ mol}\cdot\text{m}^{-2}\cdot\text{day}^{-1}$) and $\text{CO}_2$ ($950\text{ ppm}$) synergy.

3× reduction in fungal pathogen spread through polyculture diversification ($H' \approx 1.61$).

34% savings in water and energy consumption via precision IoT-driven actuation.

+46% increase in total yield per unit area with Ecosystem Stability Index ($\text{ESI}$) reaching 0.95.

Getting Started

Prerequisites

Node.js 18+ and npm/yarn

Python 3.11+

PostgreSQL / TimescaleDB

Eclipse Mosquitto MQTT Broker

1. Backend Setup

cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload


2. Frontend Setup

cd frontend
npm install
npm run dev


3. IoT Firmware

Open the firmware/ directory in PlatformIO or Arduino IDE, configure your Wi-Fi and MQTT broker credentials in config.h, and flash to an ESP32-S3 board.

License

This project is released for academic, educational, and research purposes.
