import React, { useEffect, useState } from 'react';
import { LetterEnvelope } from './LetterEnvelope';
import { LetterModal } from './LetterModal';

interface Letter {
  id: number;
  title: string;
  content: string;
  from: string;
  color: string;
}

interface LetterPosition {
  x: number;
  y: number;
  angle: number;
}

interface LettersOverlayProps {
  letterCount?: number;
  isGiftBoxOpen: boolean;
  onLetterOpenSound?: () => void;
}

export const LettersOverlay: React.FC<LettersOverlayProps> = ({
  letterCount,
  isGiftBoxOpen,
  onLetterOpenSound,
}) => {
  const [letters, setLetters] = useState<Letter[]>([]);
  const [positions, setPositions] = useState<LetterPosition[]>([]);
  const [selectedLetter, setSelectedLetter] = useState<Letter | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [animationState, setAnimationState] = useState<'flying-out' | 'flying-in' | 'orbiting'>('orbiting');
  const [showLetters, setShowLetters] = useState(false);

  const generatePositionAroundTree = (index: number, total: number): LetterPosition => {
    const centerX = 50;
    const centerY = 48;
    const radiusX = 18 + (index % 2) * 7;
    const radiusY = 14 + (index % 3) * 4;
    const baseAngle = (index / total) * 360 - 30;
    const angleRad = (baseAngle * Math.PI) / 180;

    return {
      x: centerX + radiusX * Math.cos(angleRad),
      y: centerY + radiusY * Math.sin(angleRad),
      angle: baseAngle,
    };
  };

  useEffect(() => {
    const loadLetters = async () => {
      try {
        const response = await fetch(`/letter/letters.json?t=${Date.now()}`);
        if (!response.ok) throw new Error('Failed to load letters');
        const data: Letter[] = await response.json();

        const targetCount = letterCount ?? data.length;
        const selectedLetters: Letter[] = [];
        for (let i = 0; i < targetCount; i++) {
          selectedLetters.push(data[i % data.length]);
        }
        setLetters(selectedLetters);
        setPositions(selectedLetters.map((_, idx) => generatePositionAroundTree(idx, targetCount)));
      } catch (error) {
        console.error('Error loading letters:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadLetters();
  }, [letterCount]);

  useEffect(() => {
    if (isLoading) return;

    if (isGiftBoxOpen) {
      setAnimationState('flying-out');
      setShowLetters(true);
      const timer = setTimeout(() => {
        setAnimationState('orbiting');
      }, 1800);
      return () => clearTimeout(timer);
    } else if (showLetters) {
      setAnimationState('flying-in');
      const timer = setTimeout(() => {
        setShowLetters(false);
      }, 1450);
      return () => clearTimeout(timer);
    }
  }, [isGiftBoxOpen, isLoading, showLetters]);

  if (isLoading || !showLetters) return null;

  return (
    <>
      {!selectedLetter && (
        <div className="fixed inset-0 z-40 pointer-events-none">
          <div className="relative w-full h-full pointer-events-none">
            {letters.map((letter, index) => (
              <LetterEnvelope
                key={`letter-${index}`}
                color={letter.color}
                position={positions[index]}
                onClick={() => {
                  onLetterOpenSound?.();
                  setSelectedLetter(letter);
                }}
                index={index}
                angle={positions[index].angle}
                animationState={animationState}
              />
            ))}
          </div>
        </div>
      )}

      {selectedLetter && (
        <LetterModal letter={selectedLetter} onClose={() => setSelectedLetter(null)} />
      )}
    </>
  );
};
