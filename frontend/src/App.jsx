import React, { useState, useEffect } from 'react';
import AttractScreen from './components/AttractScreen';
import InstructionsScreen from './components/InstructionsScreen';
import StyleSelection from './components/StyleSelection';
import CameraCapture from './components/CameraCapture';
import ProcessingScreen from './components/ProcessingScreen';
import ResultScreen from './components/ResultScreen';
import AdminPanel from './components/AdminPanel';
import './App.css';

function App() {
  // Check if admin route
  const [currentScreen, setCurrentScreen] = useState(() => {
    // Check URL for admin route
    if (window.location.pathname === '/admin' || window.location.hash === '#admin' || window.location.hash === '#/admin') {
      return 'admin';
    }
    return 'attract';
  });
  const [selectedTheme, setSelectedTheme] = useState(null);
  const [capturedImage, setCapturedImage] = useState(null);
  const [generatedImage, setGeneratedImage] = useState(null);
  const [jobId, setJobId] = useState(null);

  // Listen for hash changes to show admin panel
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash === '#admin' || hash === '#/admin') {
        setCurrentScreen('admin');
      } else if (currentScreen === 'admin' && !hash.includes('admin')) {
        setCurrentScreen('attract');
      }
    };
    
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [currentScreen]);

  const handleScreenChange = (screen) => {
    setCurrentScreen(screen);
  };

  const handleRestart = () => {
    // Force page refresh to clear cache and avoid any cached data issues
    console.log('Refreshing page to clear cache after conversion...');
    window.location.reload();
  };

  const renderScreen = () => {
    switch (currentScreen) {
      case 'admin':
        return <AdminPanel />;
      case 'attract':
        return <AttractScreen onNext={() => handleScreenChange('instructions')} />;
      case 'instructions':
        return <InstructionsScreen onNext={() => handleScreenChange('style')} />;
      case 'style':
        return (
          <StyleSelection
            selectedTheme={selectedTheme}
            onThemeSelect={setSelectedTheme}
            onNext={() => handleScreenChange('camera')}
          />
        );
      case 'camera':
        return (
          <CameraCapture
            onCapture={(image) => {
              setCapturedImage(image);
              handleScreenChange('processing');
            }}
            onBack={() => handleScreenChange('style')}
          />
        );
      case 'processing':
        return (
          <ProcessingScreen
            capturedImage={capturedImage}
            selectedOutfit={selectedTheme}
            selectedBackground={null}
            onComplete={(image, id) => {
              setGeneratedImage(image);
              setJobId(id);
              handleScreenChange('result');
            }}
            onError={() => handleScreenChange('camera')}
          />
        );
      case 'result':
        return (
          <ResultScreen
            image={generatedImage}
            onPrint={() => {
              // Print handled in component
              setTimeout(() => handleRestart(), 2000);
            }}
            onRestart={handleRestart}
          />
        );
      default:
        return <AttractScreen onNext={() => handleScreenChange('instructions')} />;
    }
  };

  return <div className={`app ${currentScreen === 'admin' ? 'admin-mode' : ''}`}>{renderScreen()}</div>;
}

export default App;
