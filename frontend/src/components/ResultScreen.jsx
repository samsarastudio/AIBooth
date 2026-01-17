import React, { useState, useEffect, useRef } from 'react';
import './ResultScreen.css';
import api from '../services/api';

const ResultScreen = ({ image, onPrint, onRestart }) => {
  const [printing, setPrinting] = useState(false);
  const [timeoutDelay, setTimeoutDelay] = useState(15000); // Default 15 seconds
  const [autoReturnEnabled, setAutoReturnEnabled] = useState(true); // Default enabled
  const [countdown, setCountdown] = useState(0);
  const timeoutRef = useRef(null);
  const countdownIntervalRef = useRef(null);

  // Fetch timeout and auto-return setting from backend on mount
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const config = await api.getConfig();
        if (config.resultTimeout) {
          setTimeoutDelay(config.resultTimeout);
          console.log(`Result timeout set to ${config.resultTimeout}ms from backend`);
        }
        if (config.autoReturnEnabled !== undefined) {
          setAutoReturnEnabled(config.autoReturnEnabled);
          console.log(`Auto-return enabled: ${config.autoReturnEnabled} from backend`);
        }
      } catch (error) {
        console.warn('Failed to fetch config from backend, using defaults:', error);
      }
    };
    fetchConfig();
  }, []);

  // Auto-return to attract screen after timeout (only if enabled)
  useEffect(() => {
    if (image && autoReturnEnabled) {
      // Clear any existing timeout and countdown
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
      }
      
      // Initialize countdown
      const secondsRemaining = Math.ceil(timeoutDelay / 1000);
      setCountdown(secondsRemaining);
      
      // Start countdown interval (update every second)
      countdownIntervalRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            if (countdownIntervalRef.current) {
              clearInterval(countdownIntervalRef.current);
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      
      // Set new timeout to return to attract screen (using backend-configured delay)
      timeoutRef.current = setTimeout(() => {
        console.log(`Auto-returning to attract screen after ${timeoutDelay}ms timeout`);
        if (countdownIntervalRef.current) {
          clearInterval(countdownIntervalRef.current);
        }
        onRestart();
      }, timeoutDelay);
      
      // Cleanup on unmount
      return () => {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }
        if (countdownIntervalRef.current) {
          clearInterval(countdownIntervalRef.current);
        }
      };
    } else if (image && !autoReturnEnabled) {
      // Auto-return is disabled, clear any existing timers
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
      setCountdown(0);
    }
  }, [image, onRestart, timeoutDelay, autoReturnEnabled]);

  // Clear timeout when user interacts (clicks any button)
  const clearAutoReturn = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    setCountdown(0);
  };

  const handlePrint = async () => {
    if (!image) return;
    
    // Clear auto-return timeout when user interacts
    clearAutoReturn();
    
    setPrinting(true);
    try {
      const result = await api.printImage(image);
      
      if (result.success) {
        setTimeout(() => {
          setPrinting(false);
          onPrint();
        }, 2000);
      } else {
        setPrinting(false);
        alert('Printing failed. Please try again.');
      }
    } catch (error) {
      console.error('Print error:', error);
      setPrinting(false);
      alert('Printing failed. Please try again.');
    }
  };

  const handleRestart = () => {
    // Clear auto-return timeout when user clicks restart
    clearAutoReturn();
    onRestart();
  };

  return (
    <div className="result-screen">
      <div className="result-content">
        <h1 className="result-title">Your Photo is Ready!</h1>
        
        {countdown > 0 && (
          <div className="result-countdown">
            Returning to start in {countdown} second{countdown !== 1 ? 's' : ''}...
          </div>
        )}
        
        <div className="result-image-container">
          {image && <img src={image} alt="Generated" className="result-image" />}
        </div>

        <div className="result-actions">
          <button
            className={`result-button print ${printing ? 'printing' : ''}`}
            onClick={handlePrint}
            disabled={printing}
          >
            {printing ? 'Printing...' : 'Confirm & Print'}
          </button>
          <button className="result-button restart" onClick={handleRestart}>
            Take Another Photo
          </button>
        </div>
      </div>
    </div>
  );
};

export default ResultScreen;
