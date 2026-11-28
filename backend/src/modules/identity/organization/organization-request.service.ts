import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type PaginateQuery, paginate } from 'nestjs-paginate';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { NotificationService } from 'src/modules/platform/notification/notification.service';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_SCOPES,
  NOTIFICATION_TEMPLATES_TYPES,
  type NotifyInput,
} from 'src/modules/platform/notification/types/notification.types';
import { DataSource, Repository } from 'typeorm';
import { OrganizationActivityService } from './activity/organization-activity.service';
import { ORGANIZATION_ACTIVITY_ACTION } from './activity/organization-activity.types';
import type {
  ApproveOrganizationRequestDto,
  CreateOrganizationRequestDto,
  RejectOrganizationRequestDto,
} from './dto/organization.dto';
import { OrganizationRequest } from './entities/organization-request.entity';
import { OrganizationService } from './organization.service';
import {
  adminOrganizationRequestPaginationConfig,
  myOrganizationRequestPaginationConfig,
} from './pagination/organization-request.pagination';
import { ORGANIZATION_REQUEST_STATUS } from './types/organization.types';

@Injectable()
export class OrganizationRequestService {
  private readonly logger = new Logger(OrganizationRequestService.name);

  constructor(
    @InjectRepository(OrganizationRequest)
    private readonly requestRepository: Repository<OrganizationRequest>,
    private readonly organizationService: OrganizationService,
    private readonly notificationService: NotificationService,
    private readonly dataSource: DataSource,
    private readonly activityService: OrganizationActivityService
  ) {}

  // ─── Requester ─────────────────────────────────────────────────────────

  async createRequest(requester: User, dto: CreateOrganizationRequestDto) {
    const pending = await this.requestRepository.exists({
      where: { requester_id: requester.id, status: ORGANIZATION_REQUEST_STATUS.PENDING },
    });
    if (pending) throw AppException.conflict(ERROR_CODE.ORGANIZATION_REQUEST_ALREADY_PENDING);

    await this.organizationService.assertNameAndSlugFree(dto);
    await this.assertSlugNotRequested(dto.slug);

    const request = await this.requestRepository.save(
      this.requestRepository.create({
        requester_id: requester.id,
        name: dto.name,
        slug: dto.slug,
        description: dto.description ?? null,
        language: dto.language ?? 'en',
        timezone: dto.timezone ?? 'UTC',
        details: dto.details ?? {},
        status: ORGANIZATION_REQUEST_STATUS.PENDING,
      })
    );

    await this.notify({
      channel: NOTIFICATION_CHANNELS.IN_APP,
      type: NOTIFICATION_TEMPLATES_TYPES.ORGANIZATION_REQUEST_SUBMITTED,
      scopes: [NOTIFICATION_SCOPES.BACKOFFICE],
      data: {
        request_id: request.id,
        organization_name: request.name,
        requester_name: requester.full_name || requester.email,
      },
    });

    return request;
  }

  getMyRequests(requester_id: number, query: PaginateQuery) {
    const qb = this.requestRepository
      .createQueryBuilder('request')
      .where('request.requester_id = :requester_id', { requester_id });
    return paginate(query, qb, myOrganizationRequestPaginationConfig);
  }

  async cancelRequest(requester_id: number, request_id: number) {
    const request = await this.requestRepository.findOne({
      where: { id: request_id, requester_id },
    });
    if (!request) throw new NotFoundException('Organization request not found');
    this.assertPending(request);

    request.status = ORGANIZATION_REQUEST_STATUS.CANCELLED;
    return this.requestRepository.save(request);
  }

  // ─── Backoffice ────────────────────────────────────────────────────────

  getRequests(query: PaginateQuery) {
    return paginate(query, this.requestRepository, adminOrganizationRequestPaginationConfig);
  }

  async getRequest(request_id: number) {
    const request = await this.requestRepository.findOne({
      where: { id: request_id },
      relations: ['requester', 'reviewed_by', 'organization'],
      select: {
        requester: { id: true, full_name: true, email: true },
        reviewed_by: { id: true, full_name: true },
      },
    });
    if (!request) throw new NotFoundException('Organization request not found');
    return request;
  }

  /** Creates the organization with the requester as owner. */
  async approveRequest(reviewer: User, request_id: number, dto: ApproveOrganizationRequestDto) {
    const request = await this.dataSource.transaction(async (manager) => {
      const request = await manager.findOne(OrganizationRequest, {
        where: { id: request_id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!request) throw new NotFoundException('Organization request not found');
      this.assertPending(request);

      // The reviewer's corrections win; checked again here because another
      // organization may have taken the name since the request was made.
      const name = dto.name ?? request.name;
      const slug = dto.slug ?? request.slug;
      await this.organizationService.assertNameAndSlugFree({ name, slug });

      const requester = await manager.findOne(User, { where: { id: request.requester_id } });
      if (!requester) throw new NotFoundException('Requester account no longer exists');

      const organization = await this.organizationService.insertOrganization(
        manager,
        {
          name,
          slug,
          description: request.description,
          language: request.language,
          timezone: request.timezone,
        },
        requester.id
      );

      Object.assign(request, {
        name,
        slug,
        status: ORGANIZATION_REQUEST_STATUS.APPROVED,
        review_note: dto.review_note ?? null,
        reviewed_by_id: reviewer.id,
        reviewed_at: new Date(),
        organization_id: organization.id,
      });
      return manager.save(request);
    });

    this.activityService.record({
      organization_id: request.organization_id as number,
      action: ORGANIZATION_ACTIVITY_ACTION.created,
      actor_id: reviewer.id,
      metadata: { request_id: request.id, requester_id: request.requester_id },
    });
    await this.notifyReviewed(request);
    return request;
  }

  async rejectRequest(reviewer: User, request_id: number, dto: RejectOrganizationRequestDto) {
    const request = await this.dataSource.transaction(async (manager) => {
      const request = await manager.findOne(OrganizationRequest, {
        where: { id: request_id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!request) throw new NotFoundException('Organization request not found');
      this.assertPending(request);

      Object.assign(request, {
        status: ORGANIZATION_REQUEST_STATUS.REJECTED,
        review_note: dto.review_note,
        reviewed_by_id: reviewer.id,
        reviewed_at: new Date(),
      });
      return manager.save(request);
    });

    await this.notifyReviewed(request);
    return request;
  }

  // ─── Internals ─────────────────────────────────────────────────────────

  private assertPending(request: OrganizationRequest) {
    if (request.status !== ORGANIZATION_REQUEST_STATUS.PENDING) {
      throw AppException.conflict(ERROR_CODE.ORGANIZATION_REQUEST_ALREADY_REVIEWED, {
        status: request.status,
      });
    }
  }

  private async assertSlugNotRequested(slug: string) {
    const taken = await this.requestRepository.exists({
      where: { slug, status: ORGANIZATION_REQUEST_STATUS.PENDING },
    });
    if (taken) throw AppException.conflict(ERROR_CODE.ORGANIZATION_SLUG_TAKEN, { slug });
  }

  private notifyReviewed(request: OrganizationRequest) {
    return this.notify({
      channel: NOTIFICATION_CHANNELS.IN_APP,
      type: NOTIFICATION_TEMPLATES_TYPES.ORGANIZATION_REQUEST_REVIEWED,
      recipient_user_ids: [request.requester_id],
      data: {
        request_id: request.id,
        organization_name: request.name,
        status: request.status as 'approved' | 'rejected',
        organization_id: request.organization_id,
        review_note: request.review_note,
      },
    });
  }

  /** A notification failing must never undo or fail the decision itself. */
  private async notify(input: NotifyInput) {
    try {
      await this.notificationService.notify(input);
    } catch (error) {
      this.logger.warn(
        `Notification ${input.type} not sent: ${error instanceof Error ? error.message : error}`
      );
    }
  }
}
