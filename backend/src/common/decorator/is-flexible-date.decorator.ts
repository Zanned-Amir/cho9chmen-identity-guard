import {
  registerDecorator,
  ValidationOptions,
  IsOptional,
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { applyDecorators } from '@nestjs/common';

function IsValidDate(validationOptions?: ValidationOptions): PropertyDecorator {
  return (object: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isValidDate',
      target: (object as any).constructor,
      propertyName: propertyName as string,
      options: {
        message: `${String(propertyName)} must be a valid date`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown) {
          if (value === undefined || value === null) return true;
          return value instanceof Date && !isNaN(value.getTime());
        },
      },
    });
  };
}

export function IsFlexibleDate(validationOptions?: ValidationOptions) {
  return applyDecorators(
    Transform(({ value }) => {
      if (!value || value === '') return undefined;
      const date = new Date(value);
      return isNaN(date.getTime()) ? value : date;
    }),
    IsValidDate(validationOptions),
  );
}
