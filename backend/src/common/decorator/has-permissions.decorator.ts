import { SetMetadata } from '@nestjs/common';
import { Action, Resource } from 'src/modules/identity/auth/types/auth.types';
import { PermissionRequirement } from './permissions.decorator';

// is used just to check what permissions are required for a route,
// without actually enforcing them or trigger authorization checks.
// This is useful for routes that may have optional permissions

export const HAS_PERMISSIONS_KEY = 'has_permissions';

export const HasPermissions = (permissions: PermissionRequirement[]) =>
  SetMetadata(HAS_PERMISSIONS_KEY, permissions);

export const HasPermission = (resource: Resource, ...actions: Action[]) =>
  HasPermissions([{ resource, actions }]);
