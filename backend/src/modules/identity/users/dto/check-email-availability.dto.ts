import { NormalizedEmail } from 'src/common/decorator/normalized-email.decorator';

/**
 * "Is this address already taken?", asked by every form that opens an
 * account: the client picker on a manually-created order, the Nouveau
 * client drawer, and the member invitation.
 *
 * Normalized exactly like the e-mail on the create/invite DTOs, so the
 * answer is about the same string those endpoints would go on to store.
 */
export class CheckEmailAvailabilityDto {
  @NormalizedEmail()
  email: string;
}
