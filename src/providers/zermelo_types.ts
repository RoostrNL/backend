export type ZermeloResponse = {
  response: {
    status: number;
    message: string;
    details: string;
    eventId: number;
    startRow: number;
    endRow: number;
    totalRows: number;
    data: Record<string, any>[];
  };
};

export type BaseStatus = {
  code: number;
  en: string;
  nl: string;
};
export type WeekStatus = BaseStatus & { code: 4004 | 4005 | 1001 | 2002 };
export type AppointmentStatus = BaseStatus & {
  code:
    | 4007 // De les/afspraak is uitgevallen.   // The lesson/appointment has been cancelled.
    | 1005
    | 1006 // Inschrijven is mogelijk. // Enrollment is possible.
    | 4009 // Dit is door iemand anders bepaald. // This has been decided by someone else.
    | 4001 // Inschrijven niet mogelijk. // Enrollment not possible.
    | 4003 // Je kunt niet kiezen om alleen naar deze afspraak te gaan. // This choice does not resolve the conflict in the schedule.
    | 2002; // Inschrijving in orde. // Enrollment OK.
};
export type ActionStatus = BaseStatus & {
  code:
    | 2001
    | 3003
    | 2003
    | 1003
    | 1004
    | 2004
    | 2005
    | 4003 // Je wordt bij meerdere afspraken verwacht. // You are expected to attend multiple appointments.
    | 4006
    | 4007
    | 4009
    | 4012
    | 4011
    | 4010;
};

export type BaseAppointment = {
  appointmentInstance: number; //long: Afspraak
  appointmentType: string; // Roosterintervaltype
  cancelled: boolean; // Uitval
  capacity: number; //integer: Capaciteit
  changeDescription: string; // Wijzigingen
  content: string; // Onderwerp
  creator: string; // Docent die de afspraak heeft ingepland
  end: number; //timestamp: Eindtijd
  endTimeSlot: number; //integer: Laatste lesuur
  endTimeSlotName: string; // Laatste lesuur
  expectedStudentCount: number; //integer: Verwacht aantal leerlingen
  expectedStudentCountOnline: number; //integer: Verwacht aantal leerlingen online
  groupChanged: boolean; // Lesgroep gewijzigd
  groups: string[]; // Lesgroepen
  id: number; //long: ID
  locationChanged: boolean; // Lokaal gewijzigd
  locations: string[]; // Lokalen
  online: boolean; // Online
  onlineLocationUrl: string; // Online locatie
  onlineTeachers: string[]; // Docenten online
  optional: boolean; // Optioneel
  schedulerRemark: string; // Opmerking roostermaker
  start: number; //timestamp: Starttijd
  startTimeSlot: number; //integer: Eerste lesuur
  startTimeSlotName: string; // Eerste lesuur
  subjects: string[]; // Vakken
  teacherChanged: boolean; // Docent gewijzigd
  teachers: string[]; // Docenten
  timeChanged: boolean; // Tijd gewijzigd
};

export type AppointmentAction = {
  allowed: boolean; // Toegestaan
  appointment: BaseAppointment & {}; // Afspraak
  post: string; // Actie-URL
  status: ActionStatus; // Actiestatus
};

export type Appointment = {
  actions: AppointmentAction[]; // Acties
  appointmentInstance: number; //long: Afspraak
  appointmentType: string; // Roosterintervaltype
  cancelled: boolean; // Uitval
  capacity: number; //integer: Capaciteit
  changeDescription: string; // Wijzigingen
  content: string; // Onderwerp
  creator: string; // Docent die de afspraak heeft ingepland
  end: number; //timestamp: Eindtijd
  endTimeSlot: number; //integer: Laatste lesuur
  endTimeSlotName: string; // Laatste lesuur
  expectedStudentCount: number; //integer: Verwacht aantal leerlingen
  expectedStudentCountOnline: number; //integer: Verwacht aantal leerlingen online
  groupChanged: boolean; // Lesgroep gewijzigd
  groups: string[]; // Lesgroepen
  id: number; //long: ID
  locationChanged: boolean; // Lokaal gewijzigd
  locations: string[]; // Lokalen
  online: boolean; // Online
  onlineLocationUrl: string; // Online locatie
  onlineTeachers: string[]; // Docenten online
  optional: boolean; // Optioneel
  schedulerRemark: string; // Opmerking roostermaker
  start: number; //timestamp: Starttijd
  startTimeSlot: number; //integer: Eerste lesuur
  startTimeSlotName: string; // Eerste lesuur
  status: AppointmentStatus[]; // Intervalstatussen
  subjects: string[]; // Vakken
  teacherChanged: boolean; // Docent gewijzigd
  teachers: string[]; // Docenten
  timeChanged: boolean; // Tijd gewijzigd
};

export type ZermeloResponseLiveSchedule = {
  appointments: Appointment[];
  replacements: Record<string, any>[];
  status: WeekStatus[];
  user: string;
  week: string; // ISO-week `jjjjww`
};

export type ZermeloResponseStudents = {
  email: string; // Email
  // familyMembers: string[]; // Ouders
  firstName: string; // Voornaam
  // lastName: string; // Achternaam
  // prefix: string; // Tussenvoegsel
  userCode: string; // Leerlingcode
};

export type SchoolYear = {
  id: number;
  schoolYear: number;
  school: { name: string; id: number };
};
