import { useEffect, useState } from 'react';
import {
  getStorageUsage,
  type PersistenceState,
  type StorageUsage,
} from '../storage/persistence.ts';
import { BackupPanel } from './BackupPanel.tsx';
import { CutoutSwitch } from './CutoutSwitch.tsx';
import { formatBytes } from './formatBytes.ts';
import { OccasionsEditor } from './OccasionsEditor.tsx';

const STORAGE_TEXT: Record<PersistenceState | 'pending', string> = {
  pending: 'Wird geprüft …',
  persistent: 'Dauerhaft gesichert. Das Gerät löscht deine Daten nicht von selbst.',
  'not-persistent':
    'Nicht gesichert. Bei Platzmangel könnte das Gerät die Daten löschen. Lege die App auf den Home-Bildschirm und sichere regelmäßig ein Backup.',
  unsupported: 'Dieser Browser kann den Speicher nicht dauerhaft sichern.',
};

export function SettingsPage({ persistence }: { persistence: PersistenceState | undefined }) {
  const [usage, setUsage] = useState<StorageUsage>();
  // Nach dem Einspielen eines Backups sollen die Anlässe neu geladen werden.
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    void getStorageUsage().then(setUsage);
  }, [generation]);

  return (
    <section className="page">
      <h1 className="page__title">Einstellungen</h1>

      <h2 className="page__heading">Anlässe</h2>
      <p className="note">
        Zu jedem Anlass gehört ein Bereich an Förmlichkeit. Nur Teile aus diesem Bereich kommen in
        die Vorschläge.
      </p>
      <OccasionsEditor key={generation} />

      <h2 className="page__heading">Fotos</h2>
      <CutoutSwitch />

      <h2 className="page__heading">Backup</h2>
      <BackupPanel
        onRestored={() => {
          setGeneration((current) => current + 1);
        }}
      />

      <h2 className="page__heading">Speicher</h2>
      <p className="note">{STORAGE_TEXT[persistence ?? 'pending']}</p>
      {usage && (
        <p className="note">
          Belegter Platz: {formatBytes(usage.usage)} von etwa {formatBytes(usage.quota)} (Schätzung
          des Browsers).
        </p>
      )}
    </section>
  );
}
