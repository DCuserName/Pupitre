// Emploi du temps. L'import d'un calendrier (étape 3) remplira ces mêmes objets.

export interface Subject {
  id: string;
  name: string;
  /** Couleur de repère de la matière. */
  color: string;
}

/** Une séance : un cours précis, à une date précise. */
export interface Session {
  id: string;
  subjectId: string;
  start: Date;
  end: Date;
  /** Vide si le lieu n'est pas connu. */
  room: string;
  cancelled: boolean;
}

export interface Schedule {
  subjects: Subject[];
  sessions: Session[];
}
