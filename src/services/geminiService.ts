import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export async function getDolmusInfo() {
  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: "Karabük dolmuş hatları (100. Yıl, Üniversite, Merkez), durak listeleri, güncel ücret tarifesi ve hareket saatleri hakkında detaylı bilgi ver. Özellikle 100. Yıl - Üniversite ve 100. Yıl - Merkez hatlarına odaklan.",
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  return response.text;
}
