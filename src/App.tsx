import { useState } from 'react';
import type { DoctorConfig } from '@/types';
import SplashScreen from '@/SplashScreen';
import LoginScreen from '@/LoginScreen';
import CharacterCreation from '@/CharacterCreation';
import GameShell from '@/GameShell';
import { getSession, logout } from '@/state/auth';

type Screen = 'splash' | 'login' | 'creation' | 'game';

export default function App() {
  const [screen, setScreen] = useState<Screen>('splash');
  const [userKey, setUserKey] = useState<string | null>(null);
  const [doctor, setDoctor] = useState<DoctorConfig | null>(null);
  const [gameKey, setGameKey] = useState(0);

  const exitToLogin = () => {
    logout(); // limpa a sessão; o estado em memória morre junto com o GameShell (key único)
    setDoctor(null);
    setUserKey(null);
    setScreen('login');
  };

  if (screen === 'splash') {
    return (
      <SplashScreen
        onPlay={() => setScreen(getSession() ? 'game' : 'login')}
      />
    );
  }

  if (screen === 'login') {
    return (
      <LoginScreen
        onAuthed={(key) => {
          setUserKey(key);
          setScreen('creation');
        }}
      />
    );
  }

  if (screen === 'creation' || !doctor) {
    return (
      <CharacterCreation
        onStart={(cfg) => {
          setDoctor(cfg);
          setGameKey((k) => k + 1);
          setScreen('game');
        }}
      />
    );
  }

  return (
    <GameShell
      key={gameKey}
      doctor={doctor}
      onExit={exitToLogin}
      userKey={userKey ?? getSession() ?? ''}
    />
  );
}
