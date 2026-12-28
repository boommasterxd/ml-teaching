export const tasks = [
  [
    'Wohin soll ich gehen?',
    'Lass mich eine Richtung auslosen und genau einen Schritt dorthin gehen.',
  ],
  [
    'Ein Schritt reicht mir nicht!',
    'Lass mich vor jedem Schritt neu losen und weitergehen, bis ich den Schatz finde.',
  ],
  [
    'Was hat mein Zug gebracht?',
    'Damit ich aus meinen Zügen lernen kann, möchte ich mir merken, wie gut sie waren. Hilf mir, nach jedem Zug die erhaltenen Punkte als Q-Wert zu speichern.',
  ],
  [
    'Welcher Weg bringt mich schneller zum Schatz?',
    'Hilf mir, vorauszudenken. Addiere zu den Punkten meines Zugs den besten Q-Wert auf dem neuen Feld. Er zählt zu 100 %. Speichere das Ergebnis als neuen Q-Wert.',
  ],
  [
    'Wie wichtig ist die Zukunft?',
    'Jetzt sollen spätere Belohnungen etwas weniger zählen. Ändere mein Programm so, dass ich nur 90 % des besten Q-Werts auf dem neuen Feld zu den Punkten meines Zugs addiere.',
  ],
  [
    'Hilf mir, aus Erfahrung zu lernen!',
    'Ändere meinen alten Q-Wert nur um die Hälfte des Unterschieds zum neuen Ergebnis.',
  ],
  [
    'Wie nutze ich mein Wissen?',
    'Lass mich auf jedem Feld die Richtung mit dem höchsten Q-Wert wählen. Bei Gleichstand entscheidet der Zufall.',
  ],
  [
    'Gibt es einen besseren Weg?',
    'Lass mich in 20 % der Fälle eine Richtung auslosen. Sonst soll ich die beste bekannte Richtung wählen.',
  ],
  [
    'Teste mich auf deiner Karte!',
    'Verändere die Karte. Setze das Training vor die Richtungswahl und starte es. Schaffe ich danach die Testfahrt ohne Zufall?',
  ],
];
export const hints = [
  'Zuerst die Richtung wählen, dann losgehen.',
  'Was muss der Roboter wiederholen, solange er noch nicht am Ziel ist?',
  'Stoße ich rechts gegen eine Mauer, bekomme ich −2 Punkte. Auf diesem Feld speichere ich dann für „rechts“ den Q-Wert −2.',
  'Der beste Q-Wert auf dem neuen Feld heißt Folgewert. Du kannst ihn direkt zu den Punkten des Zugs addieren. Am Schatz ist er 0, denn dort endet die Runde.',
  'Bei 90 % zählen von +10 noch +9 mit. So wiegt ein naher Schatz stärker als ein ferner. Am Schatz selbst ist der Folgewert 0, weil die Runde endet.',
  'Bestimme zuerst den Unterschied zum alten Q-Wert und nutze dann einen Teil davon. Aus 2 wird bei einem Zielwert von 6 also 4.',
  'Welcher Block ersetzt die zufällige Auswahl? Starte mehrere Versuche. Die Q-Werte bleiben erhalten.',
  'Ersetze die Richtungswahl durch eine Mischung aus Wissen und Zufall. 20 % bedeutet im Schnitt einmal bei fünf Entscheidungen.',
  'Pro Runde sind höchstens 40 Schritte möglich. Die Q-Werte bleiben über alle 100 Runden erhalten.',
];
export const missionInsights = [
  'Du hast jeden Schritt von Hand vorgegeben. Für eine neue Karte müsstest du das Programm neu schreiben. Ab der nächsten Mission baust du einen Lern-Algorithmus, mit dem der Roboter den Weg auf jeder Karte selbst trainieren kann.',
  'Ohne Wissen probiert der Roboter einfach eine Richtung aus.',
  'Durch die Wiederholung sucht der Roboter selbstständig weiter, bis er das Ziel erreicht.',
  'Jetzt merkt sich der Roboter sofortige Punkte und erkennt Mauern. Wohin ein freier Weg führt, weiß er noch nicht.',
  'Durch den Folgewert wandert die Belohnung des Schatzes Schritt für Schritt rückwärts durch die Q-Tabelle.',
  'Mit 90 % zählt eine spätere Belohnung bei jedem Schritt zurück etwas weniger. Die Punkte des aktuellen Zugs zählen weiterhin ganz.',
  'Mit der Lernrate überschreibt ein einzelner Versuch nicht sofort die gesamte bisherige Erfahrung.',
  'Jetzt nutzt der Roboter seine Q-Tabelle gezielt. Ohne Zufall bleibt er aber beim ersten gefundenen Weg.',
  'Durch gelegentliche Zufallsschritte entdeckt der Roboter auch bessere Wege, ohne sein Wissen zu verlieren.',
  'Nur bekanntes Wissen zu nutzen reicht nicht immer. Durch gelegentliche Zufallsschritte beim Training entdeckt der Roboter auch größere Schätze.',
  'Derselbe Lern-Algorithmus findet auch auf deiner eigenen Karte den Weg zum Schatz.',
];
