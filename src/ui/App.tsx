import { useEffect, useState, type ReactNode } from 'react';
import { requestPersistentStorage, type PersistenceState } from '../storage/persistence.ts';
import { SettingsIcon, StatsIcon, TodayIcon, WardrobeIcon } from './icons.tsx';
import { EmptyPage } from './EmptyPage.tsx';
import { SettingsPage } from './SettingsPage.tsx';
import { TodayPage } from './TodayPage.tsx';
import { WardrobePage } from './WardrobePage.tsx';

interface Section {
  id: string;
  label: string;
  title: string;
  hint: string;
  icon: ReactNode;
}

const SECTIONS = [
  {
    id: 'today',
    label: 'Heute',
    title: 'Heute',
    hint: 'Hier erscheinen bald Outfit-Vorschläge für den Tag.',
    icon: <TodayIcon />,
  },
  {
    id: 'wardrobe',
    label: 'Schrank',
    title: 'Mein Schrank',
    hint: 'Hier siehst du bald alle deine Kleidungsstücke.',
    icon: <WardrobeIcon />,
  },
  {
    id: 'stats',
    label: 'Statistik',
    title: 'Statistik',
    hint: 'Hier siehst du bald, was du lange nicht getragen hast.',
    icon: <StatsIcon />,
  },
  {
    id: 'settings',
    label: 'Einstellungen',
    title: 'Einstellungen',
    hint: 'Hier stellst du bald Anlässe und Backup ein.',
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
        {active.id === 'today' && <TodayPage />}
        {active.id === 'stats' && <EmptyPage title={active.title} hint={active.hint} />}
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
