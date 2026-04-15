import { GoogleGenAI } from "@google/genai";
import { RoadData } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function analyzeRoadHealth(data: RoadData[]) {
  if (data.length === 0) return "No data available for analysis.";

  const summary = data.map(p => ({
    roughness: p.roughness,
    accel: p.accel,
    lat: p.lat,
    lng: p.lng
  })).slice(0, 20); // Analyze recent 20 points

  const prompt = `
    Analyze the following road roughness data collected from sensors. 
    Provide a concise summary of the road health and any specific areas that need attention.
    Data: ${JSON.stringify(summary)}
    Format the response as a short paragraph (max 3 sentences).
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: prompt,
    });
    return response.text || "Unable to generate road health insights.";
  } catch (error) {
    console.error("AI Analysis Error:", error);
    return "AI analysis currently unavailable.";
  }
}
