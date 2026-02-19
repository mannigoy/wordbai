import React, { useState, useEffect, useCallback } from 'react';
import './App.css';
import wordList from './words.json';

// --- Game Logic Helpers ---
const evaluateGuess = (guess, solution) => {
  const result = Array(5).fill('dark-gray');
  const solutionChars = solution.split('');
  const guessChars = guess.split('');

  guessChars.forEach((char, i) => {
    if (char === solutionChars[i]) {
      result[i] = 'green';
      solutionChars[i] = null;
      guessChars[i] = null;
    }
  });

  guessChars.forEach((char, i) => {
    if (char !== null && solutionChars.includes(char)) {
      result[i] = 'yellow';
      solutionChars[solutionChars.indexOf(char)] = null;
    }
  });

  return result;
};

const getLetterStatuses = (guesses, solution) => {
  const statuses = {};
  guesses.forEach(guess => {
    const evaluation = evaluateGuess(guess, solution);
    guess.split('').forEach((char, i) => {
      const currentStatus = statuses[char];
      const newStatus = evaluation[i];
      if (newStatus === 'green') {
        statuses[char] = 'green';
      } else if (newStatus === 'yellow' && currentStatus !== 'green') {
        statuses[char] = 'yellow';
      } else if (newStatus === 'dark-gray' && currentStatus !== 'green' && currentStatus !== 'yellow') {
        statuses[char] = 'dark-gray';
      }
    });
  });
  return statuses;
};

// --- Components ---
const Row = ({ guess, evaluation, isCurrent, isShaking }) => {
  const boxes = [];
  for (let i = 0; i < 5; i++) {
    const char = guess[i] || '';
    let className = 'box';
    if (evaluation) className += ` ${evaluation[i]}`;
    else if (char) className += ' filled';
    boxes.push(<div key={i} className={className}>{char}</div>);
  }
  
  let rowClassName = "row";
  if (isCurrent && isShaking) {
    rowClassName += " shake";
  }

  return <div className={rowClassName}>{boxes}</div>;
};

const Keyboard = ({ onKeyPress, letterStatuses }) => {
  const rows = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['Enter', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'Backspace']
  ];

  return (
    <div className="keyboard">
      {rows.map((row, i) => (
        <div key={i} className="keyboard-row">
          {row.map(key => {
            const status = letterStatuses[key] || '';
            const isActionKey = key === 'Enter' || key === 'Backspace';
            return (
              <button
                key={key}
                className={`key ${status} ${isActionKey ? 'action-key' : ''}`}
                onClick={() => onKeyPress(key)}
              >
                {key === 'Backspace' ? '⌫' : key}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
};

// --- Main App ---
export default function App() {
  const [solution, setSolution] = useState(() => {
    const randomIndex = Math.floor(Math.random() * wordList.length);
    return wordList[randomIndex].toLowerCase();
  });

  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem('reactdle-theme');
    return savedTheme || 'light';
  });

  const [isChecking, setIsChecking] = useState(false); 
  const [isShaking, setIsShaking] = useState(false);
  const [guesses, setGuesses] = useState([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [gameOver, setGameOver] = useState(false);
  const [message, setMessage] = useState('');

  // Save theme to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('reactdle-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prevTheme) => (prevTheme === 'light' ? 'dark' : 'light'));
  };

  const handleKeyPress = useCallback(async (key) => {
    if (gameOver || isChecking) return;

    const triggerError = (msg) => {
      setMessage(msg);
      setIsShaking(true);
      setTimeout(() => {
        setMessage('');
        setIsShaking(false);
      }, 2000);
    };

    if (key === 'Enter') {
      if (currentGuess.length !== 5) {
        triggerError('Not enough letters');
        return;
      }

      let isValidWord = wordList.includes(currentGuess);

      if (!isValidWord) {
        setIsChecking(true);
        try {
          const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${currentGuess}`);
          if (res.ok) {
            isValidWord = true; 
          }
        } catch (err) {
          console.error("Dictionary API error", err);
        }
        setIsChecking(false);
      }

      if (!isValidWord) {
        triggerError('Not in word list');
        return;
      }

      const newGuesses = [...guesses, currentGuess];
      setGuesses(newGuesses);
      setCurrentGuess('');

      if (currentGuess === solution) {
        setGameOver(true);
        setMessage('You Won! 🎉');
      } else if (newGuesses.length === 6) {
        setGameOver(true);
        setMessage(`Game Over! The word was ${solution.toUpperCase()}`);
      }
    } else if (key === 'Backspace') {
      setCurrentGuess((prev) => prev.slice(0, -1));
    } else if (/^[A-Za-z]$/.test(key)) {
      if (currentGuess.length < 5) {
        setCurrentGuess((prev) => prev + key.toLowerCase());
      }
    }
  }, [currentGuess, gameOver, guesses, solution, isChecking]);

  useEffect(() => {
    const handlePhysicalKeyUp = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      handleKeyPress(e.key);
    };
    window.addEventListener('keyup', handlePhysicalKeyUp);
    return () => window.removeEventListener('keyup', handlePhysicalKeyUp);
  }, [handleKeyPress]);

  const letterStatuses = getLetterStatuses(guesses, solution);

  return (
    <div className="app-wrapper" data-theme={theme}>
      <div className="wordle-container">
        <div className="header">
          {/* <h1>Reactdle</h1> */}
          {/* <span style={{ color: 'red', fontSize: '0.8rem', fontWeight: 'bold' }}>
            Answer: {solution}
          </span>  */}
          {/* <button className="theme-toggle" onClick={toggleTheme}>
            {theme === 'light' ? '🌙 Dark' : '☀️ Light'}
          </button> */}
        </div>

        <div className="grid">
          {Array.from({ length: 6 }).map((_, i) => {
            if (i < guesses.length) {
              const guess = guesses[i];
              const evaluation = evaluateGuess(guess, solution);
              return <Row key={i} guess={guess} evaluation={evaluation} />;
            } else if (i === guesses.length) {
              return <Row key={i} guess={currentGuess} isCurrent={true} isShaking={isShaking} />;
            } else {
              return <Row key={i} guess="" />;
            }
          })}
        </div>
        
        <Keyboard onKeyPress={handleKeyPress} letterStatuses={letterStatuses} />
        
        {message && <div className="message">{message}</div>}
      </div>
    </div>
  );
}