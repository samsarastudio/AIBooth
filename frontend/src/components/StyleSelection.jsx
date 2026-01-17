import React, { useState, useEffect } from 'react';
import './StyleSelection.css';
import api from '../services/api';

const API_BASE = process.env.NODE_ENV === 'production' ? '/api' : 'http://localhost:3000/api';

const StyleSelection = ({ selectedTheme, onThemeSelect, onNext }) => {
  const [themes, setThemes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const themesData = await api.getOutfits(); // Using outfits API for themes
        setThemes(themesData);
      } catch (error) {
        console.error('Error fetching themes:', error);
        setThemes([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const canProceed = selectedTheme;

  if (loading) {
    return (
      <div className="style-selection-screen">
        <div className="style-selection-content">
          <h1 className="style-selection-title">Loading Styles...</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="style-selection-screen">
      <div className="style-selection-content">
        <h1 className="style-selection-title">Choose Your Theme</h1>
        
        <div className="style-section">
          <div className="style-grid">
            {themes.length === 0 ? (
              <p style={{ color: '#ffffff', gridColumn: '1 / -1', textAlign: 'center' }}>
                No themes available. Please add themes via admin panel.
              </p>
            ) : (
              themes.map((theme) => (
              <button
                key={theme.id}
                className={`style-card ${selectedTheme?.id === theme.id ? 'selected' : ''}`}
                onClick={() => onThemeSelect(theme)}
              >
                {theme.image_url && (
                  <img 
                    src={
                      theme.image_url.startsWith('http') 
                        ? theme.image_url 
                        : theme.image_url.startsWith('/')
                        ? `${window.location.origin}${theme.image_url}`
                        : `${API_BASE}${theme.image_url.startsWith('/') ? theme.image_url : '/' + theme.image_url}`
                    }
                    alt={theme.name}
                    className="style-card-thumbnail"
                    onError={(e) => {
                      console.error('Failed to load theme thumbnail:', theme.image_url);
                      e.target.style.display = 'none';
                    }}
                  />
                )}
                <div className="style-card-name">{theme.name}</div>
                {theme.description && (
                  <div className="style-card-description">{theme.description}</div>
                )}
              </button>
              ))
            )}
          </div>
        </div>

        <button
          className={`style-next-button ${canProceed ? 'enabled' : 'disabled'}`}
          onClick={canProceed ? onNext : undefined}
          disabled={!canProceed}
        >
          Continue
        </button>
      </div>
    </div>
  );
};

export default StyleSelection;
