import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsHexColor,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  TICKET_CATEGORY,
  TICKET_CHANNEL,
  TICKET_PRIORITY,
  TICKET_STATUS,
  type TicketCategory,
  type TicketChannel,
  type TicketPriority,
  type TicketStatus,
} from '../helpdesk.types';

/**
 * Multipart sends "true"/"false". Read the raw value from `obj`: the
 * ValidationPipe's implicit conversion has already turned "false" into
 * true by the time `value` arrives.
 */
const toBoolean = ({ obj, key }: { obj: Record<string, unknown>; key: string }) => {
  const raw = obj[key];
  if (raw === true || raw === 'true') return true;
  if (raw === false || raw === 'false') return false;
  return raw;
};

// ─── Customer ───────────────────────────────────────────────────────────

export class CreateTicketDto {
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  subject: string;

  @IsString()
  @MinLength(1)
  @MaxLength(10_000)
  description: string;

  @IsIn(Object.values(TICKET_CATEGORY))
  category: TicketCategory;

  /** What it's about, e.g. reference_type=invoice, reference_id=42. */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  reference_type?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference_id?: string;
}

export class ReplyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(10_000)
  body: string;
}

export class ReopenDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

// ─── Agent ──────────────────────────────────────────────────────────────

export class CreateTicketForCustomerDto extends CreateTicketDto {
  @Type(() => Number)
  @IsInt()
  customer_id: number;

  @IsOptional()
  @IsIn(Object.values(TICKET_CHANNEL))
  channel?: TicketChannel;

  /** Open it for one of the customer's organizations. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  organization_id?: number;
}

export class AgentReplyDto extends ReplyDto {
  /** Agent-only note, never shown to the customer. */
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  is_internal?: boolean;

  /** Move the ticket along with the reply, e.g. pending_customer or resolved. */
  @IsOptional()
  @IsIn(Object.values(TICKET_STATUS))
  status?: TicketStatus;
}

export class ChangeStatusDto {
  @IsIn(Object.values(TICKET_STATUS))
  status: TicketStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class AgentUpdateTicketDto {
  @IsOptional()
  @IsIn(Object.values(TICKET_PRIORITY))
  priority?: TicketPriority;

  @IsOptional()
  @IsIn(Object.values(TICKET_CATEGORY))
  category?: TicketCategory;

  /** Replaces the ticket's tags. */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(20)
  @IsInt({ each: true })
  tag_ids?: number[];
}

export class EscalateTicketDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason: string;

  /** Team slug, e.g. technical-support. */
  @IsOptional()
  @IsString()
  team?: string;

  /** A member of the (new) team; null leaves it in the team's queue. */
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  assignee_id?: number | null;

  @IsOptional()
  @IsIn(Object.values(TICKET_PRIORITY))
  priority?: TicketPriority;
}

export class AssignTicketDto {
  /** null unassigns. */
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  assignee_id?: number | null;

  /** Managers only: move it to another team (by slug). */
  @IsOptional()
  @IsString()
  team?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

// ─── Managers ───────────────────────────────────────────────────────────

export class MergeTicketsDto {
  @IsInt()
  target_ticket_id: number;

  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(20)
  @IsInt({ each: true })
  source_ticket_ids: number[];
}

export class TagDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  name: string;

  @IsOptional()
  @IsHexColor()
  color?: string;
}

export class SlaPolicyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @IsIn(Object.values(TICKET_PRIORITY))
  priority: TicketPriority;

  /** Team slug; omitted = the global policy for this priority. */
  @IsOptional()
  @IsString()
  team?: string;

  @IsInt()
  @Min(1)
  @Max(60 * 24 * 90)
  first_response_minutes: number;

  @IsInt()
  @Min(1)
  @Max(60 * 24 * 365)
  resolution_minutes: number;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class UpdateSlaPolicyDto extends PartialType(SlaPolicyDto) {}
