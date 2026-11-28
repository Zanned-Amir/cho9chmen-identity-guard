import { IsIP, IsOptional, IsString } from 'class-validator';

export class SessionDto {
  @IsOptional()
  @IsString()
  device_fingerprint: string | null;

  @IsIP()
  ip_address: string;

  @IsString()
  user_agent: string;

  /**
   * What the client says it is, from the `x-device-type` header.
   *
   * A native app has no browser User-Agent to parse: React Native sends
   * `okhttp/...` on Android and nothing useful on iOS, so UAParser
   * classifies every mobile sign-in as "unknown" and the sessions list
   * cannot tell a phone from a server. The app knows exactly what it is
   * running on, so it says so rather than leaving the server to guess
   * from a string the app also controls.
   *
   * Null for browsers, which keeps the existing UA parsing as the answer
   * for every web session.
   */
  @IsOptional()
  @IsString()
  device_type: string | null;

  /**
   * The handset's own name, from the `x-device-name` header.
   *
   * "iPhone de Amir", "Galaxy S21" — what the owner calls it, which is
   * how a staff member actually recognises their own device in the
   * signed-in list. Nothing in a browser User-Agent carries this, so it
   * is null for web sessions and set only by the staff app.
   */
  @IsOptional()
  @IsString()
  device_name: string | null;
}
