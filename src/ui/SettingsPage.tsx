import { OccasionsEditor } from './OccasionsEditor.tsx';
import type { PersistenceState } from '../storage/persistence.ts';

const STORAGE_TEXT: Record<PersistenceState | 'pending', string> = {
  pending: 'Wird geprüft …',
  persistent: 'Dauerhaft gesichert. Das Gerät löscht deine Daten nicht von selbst.',
  'not-persistent':
    'Nicht gesichert. Bei Platzmangel könnte das Gerät die Daten löschen. Lege die App auf den Home-Bildschirm und sichere regelmäßig ein Backup.',
  unsupported: 'Dieser Browser kann den Speicher nicht dauerhaft sichern.',
};

export function SettingsPage({ persistence }: { persistence: PersistenceState | undefined }) {
  return (
    <section className="page">
      <h1 className="page__title">Einstellungen</h1>
      <h2 className="page__heading">Anlässe</h2>
      <p className="note">
        Zu jedem Anlass gehört ein Bereich an Förmlichkeit. Nur Teile aus diesem Bereich kommen in
        die Vorschläge.
      </p>
      <OccasionsEditor />
      <h2 className="page__heading">Speicher</h2>
      <p className="page__hint">{STORAGE_TEXT[persistence ?? 'pending']}</p>
    </section>
  );
}
