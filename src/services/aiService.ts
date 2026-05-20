import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const analyzeSystemData = async (data: any) => {
  // Summarize data to keep prompt size reasonable
  const summary = {
    vehicleCount: data.vehicles?.length || 0,
    activeVehicles: data.activeVehicles || 0,
    userCount: data.userCount || 0,
    simulatedVehicles: data.simulatedVehicles?.length || 0,
    routes: data.routes?.map((r: any) => ({
      id: r.id,
      name: r.name,
      stopCount: r.stops?.length || 0
    })) || [],
    stopCount: data.stops?.length || 0,
    averagePassengers: data.vehicles?.length > 0 
      ? (data.vehicles.reduce((sum: number, v: any) => sum + (v.passengerCount || 0), 0) / data.vehicles.length).toFixed(1)
      : 0,
    timestamp: new Date().toLocaleString('tr-TR')
  };

  const prompt = `
    Sen Karabük Dolmuş Takip Sistemi (DTS) için bir veri analistisin. 
    Aşağıdaki sistem özetini analiz et ve yöneticiye kısa, öz ve aksiyon alınabilir bir rapor sun.
    
    Sistem Özeti:
    - Toplam Araç (Sürücü): ${summary.vehicleCount}
    - Aktif Araç (Sürücü): ${summary.activeVehicles}
    - Simülasyon Araçları: ${summary.simulatedVehicles}
    - Toplam Kayıtlı Kullanıcı: ${summary.userCount}
    - Toplam Durak Sayısı: ${summary.stopCount}
    - Hatlar: ${summary.routes.map((r: any) => `${r.id} (${r.name})`).join(', ')}
    - Araç Başı Ortalama Yolcu: ${summary.averagePassengers}
    - Analiz Zamanı: ${summary.timestamp}
    
    Lütfen şunlara odaklan:
    1. Sistemin genel verimliliği ve hat kapsamı.
    2. Araç dağılımı, durak yoğunluğu ve doluluk durumu.
    3. Simülasyon verileri ile gerçek sürücü verilerinin karşılaştırılması.
    4. Varsa iyileştirme önerileri (örneğin: "Daha fazla araç sefere çıkmalı", "Durak yerleşimi optimize edilmeli" veya "Doluluk oranları ideal").
    
    Yanıtını profesyonel bir dille Türkçe olarak ver.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });
    return response.text || "Analiz sonucu alınamadı.";
  } catch (error) {
    console.error("AI Analysis Error:", error);
    return "Analiz sırasında bir hata oluştu. Lütfen daha sonra tekrar deneyin.";
  }
};
