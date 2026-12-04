import { useEffect, useState, type ReactNode } from 'react';
import { requestPersistentStorage, type PersistenceState } from '../storage/persistence.ts';
import { SettingsIcon, StatsIcon, TodayIcon, WardrobeIcon } from './icons.tsx';
import { SettingsPage } from './SettingsPage.tsx';
import { StatsPage } from './StatsPage.tsx';
import { TodayPage } from './TodayPage.tsx';
import { WardrobePage } from './WardrobePage.tsx';

interface Section {
  id: string;
  label: string;
  icon: ReactNode;
}

const SECTIONS = [
  {
    id: 'today',
    label: 'Heute',
    icon: <TodayIcon />,
  },
  {
    id: 'wardrobe',
    label: 'Schrank',
    icon: <WardrobeIcon />,
  },
  {
    id: 'stats',
    label: 'Statistik',
    icon: <StatsIcon />,
  },
  {
    id: 'settings',
    label: 'Einstellungen',
    icon: <SettingsIcon />,
  },
] as const satisfies readonly Section[];

export function App() {
  const [activeId, setActiveId] = useState<string>(SECTIONS[0].id);
  const active = SECTIONS.find((section) => section.id === activeId) ?? SECTIONS[0];
  const [persistence, setPersistence] = useState<PersistenceState>();

  // Beim Start um dauerhaften Speicher bitten; das Ergebnis zeigen die Einstellungen.
  useEffect(() => {
    void requestPersistentStorage().then(setPersistence);
  }, []);

  return (
    <div className="app">
      <main className="app__main">
        {active.id === 'wardrobe' && <WardrobePage />}
        {active.id === 'settings' && <SettingsPage persistence={persistence} />}
        {active.id === 'today' && (
          <TodayPage
            onOpenSettings={() => {
              setActiveId('settings');
            }}
          />
        )}
        {active.id === 'stats' && <StatsPage />}
      </main>
      <nav className="tabbar" aria-label="Bereiche">
        {SECTIONS.map((section) => (
          <button
            key={section.id}
            type="button"
            className="tabbar__item"
            aria-current={section.id === activeId ? 'page' : undefined}
            onClick={() => {
              setActiveId(section.id);
            }}
          >
            {section.icon}
            <span>{section.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
