// Registriert den Service Worker (Offline-Betrieb). Eigene Datei, damit kein Inline-Skript nötig ist.
import { registerSW } from 'virtual:pwa-register';

registerSW({ immediate: true });
