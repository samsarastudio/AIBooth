import React, { useState, useEffect } from 'react';
import './CameraCapture.css';
import api from '../services/api';

const CameraCapture = ({ onCapture, onBack }) => {
  const [captured, setCaptured] = useState(null);
  const [streamUrl, setStreamUrl] = useState(null);
  const fileInputRef = React.useRef(null);

  useEffect(() => {
    // Set up camera stream URL
    const streamUrl = `${window.location.origin}/api/camera/stream`;
    setStreamUrl(streamUrl);

    // Refresh stream periodically for live preview
    const interval = setInterval(() => {
      setStreamUrl(`${streamUrl}?t=${Date.now()}`);
    }, 100); // Update every 100ms for smooth preview

    // Dev option: Listen for spacebar to open file upload
    const handleKeyPress = (e) => {
      // Only trigger when not showing captured image and spacebar is pressed
      if (!captured && e.code === 'Space' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
        e.preventDefault();
        if (fileInputRef.current) {
          fileInputRef.current.click();
        }
      }
    };

    window.addEventListener('keydown', handleKeyPress);

    return () => {
      clearInterval(interval);
      window.removeEventListener('keydown', handleKeyPress);
    };
  }, [captured]);

  const handleCapture = async () => {
    try {
      const data = await api.capturePhoto();
      if (data.success && data.image) {
        // Convert relative path to full URL if needed
        const imageUrl = data.image.startsWith('http') 
          ? data.image 
          : `${window.location.origin}${data.image}`;
        setCaptured(imageUrl);
      }
    } catch (error) {
      console.error('Capture error:', error);
      alert('Failed to capture photo. Please try again.');
    }
  };

  const handleConfirm = () => {
    if (captured) {
      onCapture(captured);
    }
  };

  const handleRetake = () => {
    setCaptured(null);
  };

  // Dev option: Handle file upload for testing
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const imageUrl = event.target.result;
        setCaptured(imageUrl);
      };
      reader.readAsDataURL(file);
    }
    // Reset input so same file can be selected again
    e.target.value = '';
  };

  return (
    <div className="camera-capture-screen">
      {/* Hidden file input for dev testing */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        style={{ display: 'none' }}
      />
      
      <div className="camera-header">
        <button className="camera-back-button" onClick={onBack}>
          ← Back
        </button>
        <h1 className="camera-title">Position Yourself</h1>
      </div>
      
      <div className="camera-preview-container">
        {captured ? (
          <div className="camera-preview">
            <img src={captured} alt="Captured" className="captured-image" />
            <div className="camera-actions">
              <button className="camera-button retake" onClick={handleRetake}>
                Retake
              </button>
              <button className="camera-button confirm" onClick={handleConfirm}>
                Use This Photo
              </button>
            </div>
          </div>
        ) : (
          <div className="camera-preview">
            {streamUrl && (
              <img 
                src={streamUrl} 
                alt="Camera Preview" 
                className="camera-preview-image"
                onError={(e) => {
                  e.target.style.display = 'none';
                  e.target.nextSibling.style.display = 'flex';
                }}
              />
            )}
            <div className="camera-placeholder" style={{ display: streamUrl ? 'none' : 'flex' }}>
              <p>Camera Preview</p>
              <p className="camera-placeholder-sub">Live camera feed will appear here</p>
            </div>
            <button className="camera-capture-button" onClick={handleCapture}>
              📷 Capture
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default CameraCapture;
