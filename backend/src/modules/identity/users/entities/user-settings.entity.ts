import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';
import {
  type LanguageType,
  SETTINGS_LANGUAGE,
  SETTINGS_THEME,
  type ThemeType,
  type UserPreferences,
  type OnboardingState,
} from '../types/users.types';
import { User } from './user.entity';
@Entity({
  name: 'user_settings',
})
export class UserSettings extends NumericTimestampedEntity {
  @Column({ type: 'bigint', unique: true, transformer: bigint_transformer })
  user_id: number;

  @Column({ type: 'varchar', default: SETTINGS_THEME.light })
  theme: ThemeType;

  @Column({ type: 'varchar', default: SETTINGS_LANGUAGE.fr })
  language: LanguageType;

  @Column({ type: 'boolean', default: true })
  notifications_enabled: boolean;

  // Declared shapes, not free-form bags — see UserPreferences /
  // OnboardingState for the contract, and the DTOs for
  // what actually lets these keys survive a request (UserPreferencesDto).
  //
  // Marketing consent only. Onboarding deliberately does NOT live in here:
  // it is lifecycle state with its own timestamps, and mixing the two made
  // "has this customer opted into the newsletter" and "has this customer
  // finished onboarding" share a blob with no distinct shape.
  @Column({ type: 'jsonb', default: {} })
  preferences: UserPreferences;

  // Null until the flow is first shown to this customer — which is itself
  // the signal that they have never been offered it.
  @Column({ type: 'jsonb', nullable: true })
  onboarding: OnboardingState | null;

  @OneToOne(() => User, (user) => user.settings, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
