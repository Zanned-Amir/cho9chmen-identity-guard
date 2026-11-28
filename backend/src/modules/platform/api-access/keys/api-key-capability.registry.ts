import { Injectable, type OnModuleInit } from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { PATH_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import {
  API_KEY_AUTH_METADATA,
  API_KEY_PERMISSIONS_METADATA,
  type ApiKeyPermissionRequirement,
} from '../decorators/api-key-permissions.decorator';
import {
  API_KEY_CAPABILITIES,
  API_KEY_CAPABILITY_DESCRIPTIONS,
  type ApiKeyResource,
} from '../types/api-key.types';

export interface ApiKeyEndpoint {
  method: string;
  path: string;
  permissions: ApiKeyPermissionRequirement[];
}

export interface ApiKeyCapability {
  resource: ApiKeyResource;
  actions: string[];
  /** The routes this grant actually unlocks, so the admin screen can say
   * what a checkbox does rather than just naming it. */
  endpoints: ApiKeyEndpoint[];
}

/**
 * The list of grants the admin UI offers, derived from the decorators on
 * the real controllers at boot.
 *
 * Deliberately not a hand-written catalogue. Two hand-maintained lists in
 * this codebase have already drifted from the code they described — nav
 * items missing from the sidebar's own array, notification types declared
 * with no payload entry — and a permission list that drifts is worse than
 * either: it either offers grants that do nothing, or hides endpoints
 * that are live. Adding a partner route with its decorator is all it
 * takes for the capability to appear here, in the admin matrix, and in
 * the generated partner documentation.
 */
@Injectable()
export class ApiKeyCapabilityRegistry implements OnModuleInit {
  private endpoints: ApiKeyEndpoint[] = [];

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
    private readonly reflector: Reflector,
  ) {}

  onModuleInit(): void {
    this.endpoints = this.scanApiKeyEndpoints();
  }

  /** Every API-key route, with what it requires. Doubles as the source
   * for partner-facing documentation. */
  listApiKeyEndpoints(): ApiKeyEndpoint[] {
    return this.endpoints;
  }

  /**
   * The grant matrix: every resource/action a key may be given, each
   * carrying the endpoints it unlocks.
   *
   * Built from API_KEY_CAPABILITIES (what is grantable) rather than from
   * the scan (what happens to be implemented), so a resource stays
   * offerable before its endpoints exist — and an endpoint requiring
   * something ungrantable shows up as an empty capability rather than
   * silently working.
   */
  listApiKeyCapabilities(): ApiKeyCapability[] {
    return (
      Object.entries(API_KEY_CAPABILITIES) as [ApiKeyResource, string[]][]
    ).map(([resource, actions]) => ({
      resource,
      actions,
      endpoints: this.endpoints.filter((endpoint) =>
        endpoint.permissions.some((p) => p.resource === resource),
      ),
    }));
  }

  private scanApiKeyEndpoints(): ApiKeyEndpoint[] {
    const found: ApiKeyEndpoint[] = [];

    for (const wrapper of this.discovery.getControllers()) {
      const { instance } = wrapper;
      if (!instance) continue;

      const controllerClass = wrapper.metatype;
      if (!controllerClass) continue;

      const usesApiKey = this.reflector.get<boolean>(
        API_KEY_AUTH_METADATA,
        controllerClass,
      );

      const controllerPath =
        Reflect.getMetadata(PATH_METADATA, controllerClass) ?? '';

      const prototype = Object.getPrototypeOf(instance);

      this.scanner.scanFromPrototype(instance, prototype, (name: string) => {
        const handler = prototype[name];
        if (typeof handler !== 'function') return;

        // A route counts as partner-facing if either it or its controller
        // says so, matching how the guards resolve the same metadata.
        const handlerUsesApiKey =
          this.reflector.get<boolean>(API_KEY_AUTH_METADATA, handler) ?? false;
        if (!usesApiKey && !handlerUsesApiKey) return;

        const permissions =
          this.reflector.get<ApiKeyPermissionRequirement[]>(
            API_KEY_PERMISSIONS_METADATA,
            handler,
          ) ??
          this.reflector.get<ApiKeyPermissionRequirement[]>(
            API_KEY_PERMISSIONS_METADATA,
            controllerClass,
          ) ??
          [];

        const methodIndex = Reflect.getMetadata(METHOD_METADATA, handler);
        const routePath = Reflect.getMetadata(PATH_METADATA, handler) ?? '';

        found.push({
          method: RequestMethod[methodIndex ?? RequestMethod.GET] ?? 'GET',
          path: this.joinPath(controllerPath, routePath),
          permissions,
        });
      });
    }

    return found.sort((a, b) => a.path.localeCompare(b.path));
  }

  private joinPath(controllerPath: string, routePath: string): string {
    const segments = [controllerPath, routePath]
      .map((segment) => String(segment).replace(/^\/+|\/+$/g, ''))
      .filter(Boolean);
    return `/${segments.join('/')}`;
  }
}
