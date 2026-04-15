/*
  RoadRoughness ESP32 Integration Guide
  
  Hardware: 
  - ESP32 DevKit V1
  - MPU6050 (Accelerometer + Gyro)
  - NEO-6M GPS Module
  
  Connections:
  - MPU6050: VCC->3.3V, GND->GND, SCL->D22, SDA->D21
  - NEO-6M: VCC->3.3V, GND->GND, TX->D16 (RX2), RX->D17 (TX2)
*/

#include <WiFi.h>
#include <HTTPClient.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_Sensor.h>
#include <Wire.h>
#include <TinyGPS++.h>

// Configuration
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";
const char* serverUrl = "https://YOUR_APP_URL/api/sensor-data";
const char* apiKey = "YOUR_GEMINI_API_KEY"; // Used as a simple auth token

Adafruit_MPU6050 mpu;
TinyGPSPlus gps;
HardwareSerial ss(2); // GPS on Serial2

void setup() {
  Serial.begin(115200);
  ss.begin(9600, SERIAL_8N1, 16, 17);
  
  // Initialize MPU6050
  if (!mpu.begin()) {
    Serial.println("Failed to find MPU6050 chip");
    while (1) { delay(10); }
  }
  
  // Connect to WiFi
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("WiFi connected");
}

void loop() {
  // Read GPS
  while (ss.available() > 0) {
    gps.encode(ss.read());
  }

  // Read Accelerometer
  sensors_event_t a, g, temp;
  mpu.getEvent(&a, &g, &temp);

  // Simple roughness calculation (Z-axis variance)
  float roughness = abs(a.acceleration.z - 9.8); 
  
  if (gps.location.isValid() && WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverUrl);
    http.addHeader("Content-Type", "application/json");

    String json = "{\"lat\":" + String(gps.location.lat(), 6) + 
                  ",\"lng\":" + String(gps.location.lng(), 6) + 
                  ",\"roughness\":" + String(roughness) + 
                  ",\"accel\":{\"x\":" + String(a.acceleration.x) + 
                  ",\"y\":" + String(a.acceleration.y) + 
                  ",\"z\":" + String(a.acceleration.z) + "}" +
                  ",\"source\":\"esp32\"" + 
                  ",\"apiKey\":\"" + String(apiKey) + "\"}";

    int httpResponseCode = http.POST(json);
    Serial.print("HTTP Response code: ");
    Serial.println(httpResponseCode);
    http.end();
  }

  delay(5000); // Send data every 5 seconds
}
