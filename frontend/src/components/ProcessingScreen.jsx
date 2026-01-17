import React, { useEffect, useState, useRef } from 'react';
import './ProcessingScreen.css';
import api from '../services/api';

const ProcessingScreen = ({ capturedImage, selectedOutfit, selectedBackground, onComplete, onError }) => {
  const [status, setStatus] = useState('Uploading image...');
  const [progress, setProgress] = useState(0);
  const [detailedStatus, setDetailedStatus] = useState('');
  const [stage, setStage] = useState('initializing');
  const hasStartedRef = useRef(false);
  const pollIntervalRef = useRef(null);

  useEffect(() => {
    // Prevent duplicate submissions (React 18 StrictMode runs effects twice)
    if (hasStartedRef.current) {
      return;
    }
    hasStartedRef.current = true;

    const processImage = async () => {
      try {
        setStage('uploading');
        setStatus('Uploading image to Comfy Cloud...');
        setDetailedStatus('Preparing your image for processing...');
        setProgress(10);

        // Upload image and generate
        const data = await api.generateImage(
          capturedImage,
          selectedOutfit?.id,
          selectedBackground?.id
        );

        if (!data.success || !data.jobId) {
          throw new Error(data.error || 'Generation failed to start');
        }

        setStage('processing');
        setStatus('Generation started');
        setDetailedStatus(`Job ID: ${data.jobId.substring(0, 8)}...`);
        setProgress(20);

        // Poll for completion
        pollIntervalRef.current = setInterval(async () => {
          try {
            const statusData = await api.getGenerationStatus(data.jobId);

            if (statusData.status === 'completed') {
              if (pollIntervalRef.current) {
                clearInterval(pollIntervalRef.current);
                pollIntervalRef.current = null;
              }
              setStage('completed');
              setProgress(100);
              setStatus('Complete!');
              setDetailedStatus('Image generated successfully. Loading result...');
              setTimeout(() => {
                // Convert relative path to full URL if needed
                // Add cache-busting parameter to ensure fresh image load
                let imageUrl = statusData.resultImage.startsWith('http')
                  ? statusData.resultImage
                  : `${window.location.origin}${statusData.resultImage}`;
                
                // Add timestamp cache-buster to prevent cached images
                const separator = imageUrl.includes('?') ? '&' : '?';
                imageUrl = `${imageUrl}${separator}_t=${Date.now()}`;
                
                onComplete(imageUrl, data.jobId);
              }, 500);
            } else if (statusData.status === 'failed') {
              if (pollIntervalRef.current) {
                clearInterval(pollIntervalRef.current);
                pollIntervalRef.current = null;
              }
              setStage('failed');
              setStatus('Generation failed');
              setDetailedStatus(statusData.error || 'Unknown error occurred');
              setTimeout(() => onError(), 3000);
            } else {
              // Update progress and status
              const currentProgress = 20 + (statusData.progress || 0) * 0.75; // 20-95% range
              setProgress(Math.min(currentProgress, 95));
              
              // Update status messages
              const statusMessage = statusData.message || 'Processing...';
              setStatus(statusMessage);
              
              // Set detailed status based on progress
              if (statusData.progress < 20) {
                setStage('uploading');
                setDetailedStatus('Uploading to Comfy Cloud...');
              } else if (statusData.progress < 50) {
                setStage('processing');
                setDetailedStatus('Workflow is running...');
              } else if (statusData.progress < 80) {
                setStage('processing');
                setDetailedStatus('AI is generating your image...');
              } else {
                setStage('downloading');
                setDetailedStatus('Finalizing and downloading result...');
              }
              
              // If backend provides additional details, show them
              if (statusData.details) {
                setDetailedStatus(statusData.details);
              }
            }
          } catch (error) {
            console.error('Status check error:', error);
            // Continue polling on error (job might still be processing)
            setStatus('Processing...');
            setDetailedStatus(`Checking status... (${error.message || 'Connection issue'})`);
          }
        }, 2000);

        // Timeout after 5 minutes
        setTimeout(() => {
          if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
          }
          setStage('failed');
          setStatus('Timeout');
          setDetailedStatus('Generation took too long. Please try again.');
          setTimeout(() => onError(), 3000);
        }, 300000);

      } catch (error) {
        console.error('Processing error:', error);
        const errorMessage = error.message || 'Unknown error';
        setStage('failed');
        setStatus('Error occurred');
        setDetailedStatus(errorMessage);
        console.error('Full error details:', error);
        setTimeout(() => onError(), 3000);
      }
    };

    processImage();

    // Cleanup function
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [capturedImage, selectedOutfit, onComplete, onError]);

  const getStageIcon = () => {
    switch (stage) {
      case 'uploading':
        return '📤';
      case 'processing':
        return '⚙️';
      case 'downloading':
        return '⬇️';
      case 'completed':
        return '✅';
      case 'failed':
        return '❌';
      default:
        return '⏳';
    }
  };

  return (
    <div className="processing-screen">
      <div className="processing-content">
        <div className="processing-spinner"></div>
        <div className="processing-status-container">
          <h2 className="processing-status">
            <span className="status-icon">{getStageIcon()}</span>
            {status}
          </h2>
          {detailedStatus && (
            <p className="processing-detailed-status">{detailedStatus}</p>
          )}
        </div>
        <div className="processing-progress-container">
          <div className="processing-progress">
            <div className="processing-progress-bar" style={{ width: `${progress}%` }}></div>
          </div>
          <div className="processing-progress-text">{Math.round(progress)}%</div>
        </div>
        <p className="processing-message">Please wait while we create your amazing photo...</p>
      </div>
    </div>
  );
};

export default ProcessingScreen;
