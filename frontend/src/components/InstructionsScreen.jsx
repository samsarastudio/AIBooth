import React from 'react';
import './InstructionsScreen.css';

const InstructionsScreen = ({ onNext }) => {
  return (
    <div className="instructions-screen">
      <div className="instructions-content">
        <h1 className="instructions-title">Instructions</h1>
        <div className="instructions-steps">
          <div className="instruction-step">
            <div className="step-number">1</div>
            <div className="step-text">Choose your theme</div>
          </div>
          <div className="instruction-step">
            <div className="step-number">2</div>
            <div className="step-text">Position yourself in front of the camera</div>
          </div>
          <div className="instruction-step">
            <div className="step-number">3</div>
            <div className="step-text">Smile and capture your photo</div>
          </div>
        </div>
        <button className="instructions-button" onClick={onNext}>
          Continue
        </button>
      </div>
    </div>
  );
};

export default InstructionsScreen;
