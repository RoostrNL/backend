import config from '../config/config.ts';
import type { Lesson, Timetable, Provider, User } from '../models/models.ts';
import type {
  ZermeloResponseLiveSchedule,
  ZermeloResponseStudents,
  BaseAppointment,
  BaseStatus,
  AppointmentAction,
  Appointment,
} from './zermelo_types.ts';

/**
 * Parse an Appointment from the api to a Lesson object. Assumes it is given a valid appointment and might fail or produce unexpected output if it isnt. Use `parseAppointment` instead
 * @param appointment An Appointment object as returned by the zermelo api
 * @returns A lesson.
 */
function parseAsAppointment(appointment: BaseAppointment): Lesson {
  const start = new Date(appointment.start * 1000);
  const end = new Date(appointment.end * 1000);

  return {
    id: appointment.id,
    subjects: appointment.subjects,
    changeDescription: appointment.changeDescription,
    locationChanged: appointment.locationChanged,
    locations: appointment.locations,
    teacherChanged: appointment.teacherChanged,
    teachers: appointment.teachers,
    groupChanged: appointment.groupChanged,
    groups: appointment.groups,
    timeChanged: appointment.timeChanged,
    start: start,
    end: end,
    startTimeSlot: appointment.startTimeSlot,
    startTimeSlotName: appointment.startTimeSlotName,
    endTimeSlot: appointment.endTimeSlot,
    endTimeSlotName: appointment.endTimeSlotName,
    cancelled: appointment.cancelled,
  };
}

/**
 * or produce unexpected output if it isnt. Use `parseAppointment` instead
 * @param appointment An Appointment object as returned by the zermelo api with a status 4003
 * @returns an array contianing a single lesson or none if the appointment could not be parsed. An array is returned so it has the same return type as `parseAsAppointments`
 */
function parseAsMultipleAppointments(appointment: Appointment): Lesson[] {
  let lessons: Lesson[] = [];
  for (let action of appointment.actions) {
    const subappointment = action.appointment;
    if (subappointment == undefined) {
      continue;
    }
    lessons.push(parseAsAppointment(subappointment));
  }
  return lessons;
}

function hasStatus(
  statusContainer: { status: BaseStatus[] },
  ...expected_status: number[]
) {
  return statusContainer.status.some((stat) =>
    expected_status.some((ex_stat) => stat.code == ex_stat),
  );
}

export function parseAppointments(appointments: Appointment[]): Lesson[] {
  console.dir(appointments, { depth: 4 });
  let lessons: (Lesson[] | Lesson)[] = [];
  for (let appointment of appointments) {
    if (appointment.status == undefined || appointment.status[0] == undefined) {
      continue;
    }
    console.log(appointment.status.map((s) => s.code).join(' '));

    if (hasStatus(appointment, 4003)) {
      // Je wordt bij meerdere afspraken verwacht.
      console.log('Parsing dubbelzetting');
      lessons.push(parseAsMultipleAppointments(appointment));
    } else if (hasStatus(appointment, 2002, 4007)) {
      if (appointment.id == null) {
        continue;
      }
      // Inschrijving in orde.
      lessons.push(parseAsAppointment(appointment));
    }
  }
  return lessons.flat();
}
