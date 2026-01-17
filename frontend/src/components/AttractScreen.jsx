import React, { useEffect, useRef } from 'react';
import './AttractScreen.css';

const AttractScreen = ({ onNext }) => {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const particlesRef = useRef([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Create organic particles
    const particleCount = 50;
    particlesRef.current = [];

    for (let i = 0; i < particleCount; i++) {
      particlesRef.current.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        radius: Math.random() * 30 + 20,
        hue: Math.random() * 60 + 200, // Purple/blue range
        saturation: Math.random() * 30 + 50,
        lightness: Math.random() * 20 + 40,
        opacity: Math.random() * 0.3 + 0.2,
        pulse: Math.random() * Math.PI * 2,
        pulseSpeed: Math.random() * 0.02 + 0.01,
      });
    }

    const animate = () => {
      ctx.fillStyle = 'rgba(10, 5, 20, 0.1)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      particlesRef.current.forEach((particle, i) => {
        // Update position
        particle.x += particle.vx;
        particle.y += particle.vy;

        // Boundary wrapping
        if (particle.x < 0) particle.x = canvas.width;
        if (particle.x > canvas.width) particle.x = 0;
        if (particle.y < 0) particle.y = canvas.height;
        if (particle.y > canvas.height) particle.y = 0;

        // Pulsing effect
        particle.pulse += particle.pulseSpeed;
        const pulseRadius = particle.radius + Math.sin(particle.pulse) * 10;

        // Organic blob shape using multiple overlapping circles
        const gradient = ctx.createRadialGradient(
          particle.x,
          particle.y,
          0,
          particle.x,
          particle.y,
          pulseRadius * 2
        );
        gradient.addColorStop(0, `hsla(${particle.hue}, ${particle.saturation}%, ${particle.lightness}%, ${particle.opacity})`);
        gradient.addColorStop(0.5, `hsla(${particle.hue + 20}, ${particle.saturation}%, ${particle.lightness}%, ${particle.opacity * 0.5})`);
        gradient.addColorStop(1, `hsla(${particle.hue + 40}, ${particle.saturation}%, ${particle.lightness}%, 0)`);

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, pulseRadius, 0, Math.PI * 2);
        ctx.fill();

        // Add smaller organic shapes
        for (let j = 0; j < 3; j++) {
          const offsetX = Math.cos(particle.pulse + j * 2) * pulseRadius * 0.5;
          const offsetY = Math.sin(particle.pulse + j * 2) * pulseRadius * 0.5;
          const smallGradient = ctx.createRadialGradient(
            particle.x + offsetX,
            particle.y + offsetY,
            0,
            particle.x + offsetX,
            particle.y + offsetY,
            pulseRadius * 0.4
          );
          smallGradient.addColorStop(0, `hsla(${particle.hue + 30}, ${particle.saturation + 20}%, ${particle.lightness + 10}%, ${particle.opacity * 0.6})`);
          smallGradient.addColorStop(1, `hsla(${particle.hue + 50}, ${particle.saturation}%, ${particle.lightness}%, 0)`);
          ctx.fillStyle = smallGradient;
          ctx.beginPath();
          ctx.arc(particle.x + offsetX, particle.y + offsetY, pulseRadius * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Connect nearby particles with organic lines
      particlesRef.current.forEach((particle, i) => {
        particlesRef.current.slice(i + 1).forEach((otherParticle) => {
          const dx = particle.x - otherParticle.x;
          const dy = particle.y - otherParticle.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance < 200) {
            const opacity = (1 - distance / 200) * 0.1;
            ctx.strokeStyle = `hsla(${(particle.hue + otherParticle.hue) / 2}, 70%, 60%, ${opacity})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(particle.x, particle.y);
            ctx.lineTo(otherParticle.x, otherParticle.y);
            ctx.stroke();
          }
        });
      });

      animationRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      cancelAnimationFrame(animationRef.current);
    };
  }, [onNext]);

  return (
    <div className="attract-screen" onClick={onNext}>
      <canvas ref={canvasRef} className="attract-canvas" />
      <div className="attract-content">
        <h1 className="attract-title">AI Photo Studio</h1>
        <p className="attract-subtitle">Touch to Begin</p>
      </div>
    </div>
  );
};

export default AttractScreen;
