import config from '../config/config.ts';
import type { Lesson, Timetable, Provider, User } from '../models/models.ts';
import { parseAppointments } from './zermelo_parsers.ts';
import type {
  ZermeloResponseLiveSchedule,
  ZermeloResponseStudents,
  Appointment,
  SchoolYear,
} from './zermelo_types.ts';

/**
 * Get the ISO 8601 week for a given date as 'yyyyww'.
 * @param date Date to get the ISO week for. Defaults to today.
 * @returns Current ISO week as 'yyyyww'
 */
function getISOWeek(date?: Date): string {
  const d: Date = new Date();
  if (date) {
    d.setTime(date.getTime());
  }
  // Set to nearest Thursday: current date + 4 - current day number
  // Make Sunday's day number 7
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  // Get first day of year
  const yearStart: Date = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  // Calculate full weeks to nearest Thursday
  const weekNo = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );
  // Return array of year and week number
  return d.getUTCFullYear().toString() + weekNo.toString().padStart(2, '0');
}
function log(...data: any[]) {
  console.log('[ZermeloProvider]', ...data);
}

function parseLessonAppointment(appointment: any[]) {}

export class ZermeloProvider implements Provider {
  protected token: string;
  protected baseURL: string;
  protected initialised: boolean = false;
  protected schoolYearId: number | undefined;
  private availableSchoolYears: SchoolYear[] = [];

  protected studentsLastUpdated: number = 0;
  protected students: User[] = [];

  static provider = 'zermelo';

  public get isInitialised() {
    return this.initialised;
  }

  readonly requiredPermissions: any[] = [
    {
      endpoint: 'students',
      filterFields: ['fields', 'schoolInSchoolYear', 'userCode'],
      writeFields: [],
      readFields: ['firstName', 'email', 'userCode'],
    },
    {
      endpoint: 'liveschedule',
      filterFields: ['week', 'student', 'fields', 'schoolInSchoolYear'],
      writeFields: [],
      readFields: ['appointments', 'week', 'replacements', 'user', 'status'],
    },
  ];

  constructor(secret: string) {
    if (secret == null || secret == undefined) {
      throw Error(
        ".env SECRET is required for PROVIDER 'zermelo'. Use format 'baseURL|apiToken'",
      );
    }
    const match = secret.match(/^([^|]+)\|(.+)$/);
    if (match == null || match[1] == undefined || match[2] == undefined) {
      throw Error(
        ".env SECRET must follow format 'baseURL|apiToken' | " + secret,
      );
    }
    this.baseURL = match[1];
    this.token = match[2];
    log(`Created with baseURL '${this.baseURL}'`);
  }
  async init() {
    log('Initialising');

    // Verify all required permisions are available
    const res = await this.getApi('partners/~me');
    if (res.status != 200) {
      throw Error(
        `Received non-200 response from partners/~me endpoint: HTTP ${res.status}: ${res.message}`,
      );
    }
    const data = res.data[0];
    log(`Using token '${data.name}' expiring at ${data.token.expirationDate}`);
    const endpointsLookup: Record<
      string,
      Record<string, string | string[]>
    > = {};
    for (let endpoint of data.endpoints as Record<
      string,
      string | string[]
    >[]) {
      endpointsLookup[endpoint.endpoint as string] = endpoint;
    }
    for (let permission of this.requiredPermissions) {
      if (endpointsLookup[permission.endpoint] == undefined) {
        throw Error(`Token requires permissions to endpoint '${permission.endpoint}'. Required:
                    filterFields: ${permission.filterFields.join(',')}
                    writeFields: ${permission.writeFields.join(',')}
                    readFields: ${permission.readFields.join(',')}`);
      }
      const granted: Record<string, string | string[]> =
        endpointsLookup[permission.endpoint]!;
      if (!(
        permission.filterFields.every((perm: string) =>
          granted.filterFields?.includes(perm),
        ) &&
        permission.writeFields.every((perm: string) =>
          granted.writeFields?.includes(perm),
        ) &&
        permission.readFields.every((perm: string) =>
          granted.readFields?.includes(perm),
        )
      )) {
        throw Error(`Token requires permissions to endpoint '${permission.endpoint}'. Required:
                    filterFields: ${permission.filterFields.join(',')}
                    writeFields: ${permission.writeFields.join(',')}
                    readFields: ${permission.readFields.join(',')}`);
      }
    }
    log('All required permissions granted');

    // Get the schoolYear for the schoolInSchoolYears query param
    // The current school year as in 2026/2027->2026. This switch occurs during summer vacation, we use 1 August.
    //  212 days between 1 Jan and 1 Aug
    this.availableSchoolYears = data.schoolInSchoolYears;

    const schoolYear = this.getSchoolYear(new Date());
    if (schoolYear instanceof Error) {
      throw schoolYear;
    }

    log(
      `Using school year '${schoolYear.schoolYear}' (id:${schoolYear.id}) for school '${schoolYear.school.name}' (id:${schoolYear.school.id})`,
    );
    this.schoolYearId = schoolYear.id;

    this.initialised = true;
  }
  protected getSchoolYear(
    date: Date,
    opts?: { all?: false },
  ): SchoolYear | Error;
  protected getSchoolYear(
    date: Date,
    opts: { all: true },
  ): SchoolYear[] | Error;
  protected getSchoolYear(
    date: Date,
    opts?: { all?: boolean; ignore_filters?: boolean },
  ): SchoolYear | SchoolYear[] | Error {
    opts = opts ?? {};
    opts = {
      all: opts.all ?? false,
      ignore_filters: opts.ignore_filters ?? false,
    };
    // The current school year as in 2026/2027->2026. This switch occurs during summer vacation, we use 1 August.
    //  212 days between 1 Jan and 1 Aug
    const augustOffset = 212 * 24 * 60 * 60 * 1000;
    const currentSchoolYear = new Date(
      (date ? date.getTime() : Date.now()) - augustOffset,
    ).getFullYear();

    let schoolYears = this.availableSchoolYears;
    if (!opts.ignore_filters && config.school_id) {
      schoolYears = schoolYears.filter(
        (it) => it.school.id == config.school_id,
      );
      if (schoolYears.length == 0) {
        return Error(
          `No access to a school with id '${config.school_id}' or it does not exist`,
        );
      }
    }
    if (!opts.ignore_filters && config.school_year_id) {
      schoolYears = schoolYears.filter((it) => it.id == config.school_year_id);
      if (schoolYears.length == 0) {
        return Error(
          `No access to a school year with id '${config.school_year_id}' or it does not exist`,
        );
      }
    }
    if (schoolYears.length > 1) {
      schoolYears = schoolYears.filter(
        (it) => it.schoolYear == currentSchoolYear,
      );
      log(
        `School year ambiguous, filtering by current school year (${currentSchoolYear}, 1 Aug Y1 - 31 Jul Y2) to resolve ambiguity`,
      );
    }
    if (schoolYears.length > 1) {
      return Error(
        `Access to multiple (${schoolYears.length}) school years with this years date. Add SCHOOl_ID or SCHOOL_YEAR_ID to resolve this ambiguity`,
      );
    }
    if (schoolYears.length == 0) {
      return Error('No school year available to use.');
    }
    if (opts.all) {
      return schoolYears;
    } else {
      return schoolYears[0] as SchoolYear;
    }
  }

  protected async getApi(endpoint: string) {
    const url = `${this.baseURL}/api/${endpoint}`;
    log(`GET ${url}`);
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });
    const json = await res.json();
    return json.response;
  }

  async getTimetable(
    user_id: string,
    date?: Date,
  ): Promise<Timetable | undefined> {
    if (!this.initialised) {
      throw Error('ZermeloProvider not initialised');
    }
    let schoolYearId = this.schoolYearId;
    if (date != undefined) {
      const schoolYear = this.getSchoolYear(date);
      if (schoolYear instanceof Error) {
        return;
      }
      schoolYearId = schoolYear.id;
    }
    date = date ?? new Date();

    const res = await this.getApi(
      `liveschedule?fields=appointments,replacements,status,user,week&week=${getISOWeek(date)}&student=${user_id}&schoolInSchoolYear=${schoolYearId}`,
    );
    if (res.status == 404) {
      return;
    }
    if (res.status != 200) {
      throw Error(
        `Received non-200 response when getting liveschedule for user ${user_id}: HTTP ${res.status}: ${res.message}`,
      );
    }
    const data = res.data[0] as ZermeloResponseLiveSchedule;
    let appointments: Appointment[] = [];
    for (let appointment of data.appointments) {
      const start = new Date(appointment.start * 1000);
      const end = new Date(appointment.end * 1000);

      if (
        date.toDateString() != start.toDateString() ||
        date.toDateString() != end.toDateString()
      ) {
        continue;
      }

      appointments.push(appointment);
    }

    const lessons = parseAppointments(appointments);

    let timetable: Timetable = {
      provider: 'zermelo',
      user_id: data.user,
      lessons: lessons,
    };
    return timetable;
  }
  async getUser(user_id: string): Promise<User | undefined> {
    if (!this.initialised) {
      throw Error('ZermeloProvider not initialised');
    }

    if (Date.now() - this.studentsLastUpdated >= config.student_cache_time) {
      const res = await this.getApi(
        `students?fields=email,firstName,userCode&schoolInSchoolYear=${this.schoolYearId}`,
      );
      if (res.status != 200) {
        throw Error(
          `Received non-200 response when getting liveschedule for user ${user_id}: HTTP ${res.status}: ${res.message}`,
        );
      }
      let users: User[] = (res.data as ZermeloResponseStudents[]).map(
        (data) => {
          return {
            user_id: data.userCode,
            provider: 'zermelo',
            email: data.email,
            first_name: data.firstName,
          };
        },
      );
      this.students = users;
      this.studentsLastUpdated = Date.now();
    }

    const students = this.students.filter((s) => s.user_id == user_id);
    if (students.length > 1) {
      throw Error('Multiple users with the same user id');
    }
    return students[0];
  }
}
