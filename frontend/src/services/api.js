const API_BASE_URL = process.env.NODE_ENV === 'production' ? '/api' : 'http://localhost:3000/api';

export const api = {
  // Outfits
  getOutfits: async () => {
    const response = await fetch(`${API_BASE_URL}/outfits`);
    return response.json();
  },

  // Backgrounds
  getBackgrounds: async () => {
    const response = await fetch(`${API_BASE_URL}/backgrounds`);
    return response.json();
  },

  // Camera
  capturePhoto: async () => {
    const response = await fetch(`${API_BASE_URL}/camera/capture`, {
      method: 'POST',
    });
    return response.json();
  },

  // Generation
  generateImage: async (image, outfitId, backgroundId = null) => {
    const response = await fetch(`${API_BASE_URL}/generation/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ image, outfitId, backgroundId }),
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || `HTTP ${response.status}: ${data.message || 'Unknown error'}`);
    }
    
    return data;
  },

  getGenerationStatus: async (jobId) => {
    const response = await fetch(`${API_BASE_URL}/generation/status/${jobId}`);
    return response.json();
  },

  // Print
  printImage: async (image) => {
    const response = await fetch(`${API_BASE_URL}/print`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ image }),
    });
    return response.json();
  },

  // Config
  getConfig: async () => {
    const response = await fetch(`${API_BASE_URL}/admin/config`);
    return response.json();
  },
};

export default api;
