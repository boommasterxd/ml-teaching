export const tasks = [
  [
    'Mein erster Versuch',
    <>
      Wenn ich den richtigen Weg noch nicht kenne, könnte ich zunächst verschiedene Richtungen
      ausprobieren. Lass mich zum Ausprobieren eine <strong>zufällige Richtung</strong> losen und
      einen Schritt in diese Richtung gehen.
    </>,
  ],
  [
    'Wie suche ich alleine weiter?',
    'Bisher bleibe ich nach einem Schritt stehen. Lass mich mit einer Schleife selbst weitersuchen. Vor jedem Schritt lose ich neu, bis ich den Schatz finde.',
  ],
  [
    'Was hat mein Zug gebracht?',
    'Bisher vergesse ich nach jedem Schritt, ob er gut war. Speichere die Punkte jedes Zugs als Q-Wert für die gewählte Richtung auf dem Ausgangsfeld.',
  ],
  [
    'Welcher Weg bringt mich schneller zum Schatz?',
    'Auch ein Schritt, der mich Punkte kostet, kann mich näher zum Schatz bringen. Addiere zu den Punkten des Zugs den besten Q-Wert auf dem neuen Feld. Speichere die Summe als neuen Q-Wert.',
  ],
  [
    'Wie wichtig ist die Zukunft?',
    'Je weiter der Schatz entfernt ist, desto weniger soll er für meinen nächsten Schritt zählen. Addiere deshalb nur 90 % des besten Q-Werts auf dem neuen Feld zu den Punkten meines Zugs.',
  ],
  [
    'Was ist mit meinen früheren Versuchen?',
    'Bisher ersetzt jede neue Rechnung meine alte Schätzung. Damit frühere Erfahrungen mitzählen, ändere den Q-Wert nur um die Hälfte des Unterschieds zum neuen Ergebnis.',
  ],
  [
    'Wie nutze ich mein Wissen?',
    'Ich merke mir schon, welche Züge sich lohnen, lose aber immer noch jede Richtung aus. Lass mich jetzt die Richtung mit dem höchsten Q-Wert wählen. Bei Gleichstand entscheidet der Zufall.',
  ],
  [
    'Gibt es einen besseren Weg?',
    'Wenn ich immer den besten bekannten Weg nehme, verpasse ich vielleicht eine Abkürzung. Lass mich in 20 % der Fälle eine Richtung auslosen. Sonst wähle ich die beste bekannte Richtung.',
  ],
  [
    'Klappt unsere Lernregel auch auf deiner Karte?',
    'Verändere die Karte und lass mich 100 Runden trainieren. Setze dafür das Training vor die Richtungswahl. Prüfe bei der Testfahrt, ob ich den Schatz jetzt ohne Zufall finde.',
  ],
];
export const hints = [
  'Zuerst die Richtung wählen, dann losgehen.',
  'Was muss der Roboter wiederholen, solange er noch nicht am Ziel ist?',
  'Setze „Schreibe Q-Wert“ aus „Lernen“ hinter den Zug. Die Punkte des Zugs findest du unter „Wahrnehmung“.',
  'Setze den Plusblock aus „Rechnen“ in „Schreibe Q-Wert“. In seine beiden Lücken gehören die Punkte des Zugs und der beste Folgewert.',
  'Multipliziere nur den besten Folgewert mit „Zukunft 90 %“. Von 10 zählen dann 9. Die Punkte des Zugs zählen ganz.',
  'Ziehe den alten Q-Wert vom bisherigen Ergebnis ab. Multipliziere die Differenz mit „Lernrate 50 %“ und addiere sie zum alten Q-Wert.',
  'Welcher Block ersetzt die zufällige Auswahl? Starte mehrere Versuche. Die Q-Werte bleiben erhalten.',
  'Ersetze die Richtungswahl durch eine Mischung aus Wissen und Zufall. 20 % bedeutet im Schnitt einmal bei fünf Entscheidungen.',
  'Pro Runde sind höchstens 40 Schritte möglich. Die Q-Werte bleiben über alle 100 Runden erhalten.',
];
export const missionInsights = [
  'Dein Programm hat den Roboter zum Schatz gebracht.',
  'Bei jedem Start wird neu gelost. Auch dieselbe Richtung kann mehrmals hintereinander vorkommen. Bis zum Schatz braucht der Roboter aber mehr als einen Schritt.',
  'Die Schleife hat den Roboter bis zum Schatz gebracht. Beim nächsten Versuch würde er wieder von vorn losen. Wie könnte er sich merken, welche Züge gut waren?',
  'Jetzt merkt sich der Roboter, wie viele Punkte ein Zug bringt. Zwei freie Felder kosten aber gleich viel, selbst wenn eines direkt neben dem Schatz liegt.',
  'Durch den Folgewert wandert die Belohnung des Schatzes Schritt für Schritt rückwärts durch die Q-Tabelle.',
  'Mit 90 % zählt eine spätere Belohnung bei jedem Schritt zurück etwas weniger. Die Punkte des aktuellen Zugs zählen weiterhin ganz.',
  'Mit der Lernrate überschreibt ein einzelner Versuch nicht sofort die gesamte bisherige Erfahrung.',
  'Der Roboter nutzt seine Q-Werte für die Richtungswahl. Ein Weg, den er noch nie ausprobiert hat, könnte aber noch besser sein.',
  'Der Roboter nutzt sein Wissen und probiert manchmal etwas Neues aus. Wie viel bringt das beim Training? Das kannst du im Rennen vergleichen.',
  'Beide Roboter nutzen im Rennen nur ihre Q-Werte. Der Unterschied liegt im Training. Roboter B konnte durch zufällige Schritte auch den größeren Schatz entdecken.',
  'In Mission 1 hast du jeden Schritt vorgegeben. Diesmal hast du dem Roboter eine Lernregel gegeben. Nach dem Training hat er den Weg zum Schatz selbst gefunden.',
];
