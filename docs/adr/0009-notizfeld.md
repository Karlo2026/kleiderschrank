# ADR 0009: Notizfeld

**Status:** angenommen (Erweiterung nach Phase 7, auf Wunsch)

## Entscheidungen

- **Formular:** Unter „Name“ steht ein mehrzeiliges Feld „Notiz (freiwillig)“ (höchstens 500 Zeichen,
  `MAX_NOTES_LENGTH`, Schriftgröße 16 px gegen das Hineinzoomen in Safari). Leere oder nur aus
  Leerzeichen bestehende Notizen werden nicht gespeichert; wer den Text löscht, entfernt die Notiz.
- **Detailansicht:** Eine vorhandene Notiz steht unter den Angaben, mit Zeilenumbrüchen
  (`white-space: pre-wrap`). React zeigt sie nur als Text an; eingegebenes HTML wird nicht
  ausgeführt.
- **Daten:** Das Feld `notes` gab es schon im Modell, in der Prüfung (Phase 2) und im Backup
  (Phase 6); dort ändert sich nichts. Das Raster, die Statistik und die Vorschläge zeigen keine
  Notizen.

## Abhängigkeiten und ihre Begründung

Keine neuen.

## Geprüft

- `npm run check` grün.
- Im Browser (375 × 812): Notiz mit Zeilenumbruch und `<b>`-Text anlegen → in der Detailansicht
  erscheint der Text samt Umbruch, das `<b>` bleibt sichtbarer Text und wird nicht zu fettem Text;
  beim Ändern ist das Feld vorbelegt; Leerzeichen eintragen und speichern entfernt die Notiz.

**Nicht geprüft:** Tastatur und Eingabe auf dem echten iPhone.

## Bekannte Punkte

- Die Notiz ist nur in der Detailansicht sichtbar, nicht durchsuchbar und nicht im Raster.
