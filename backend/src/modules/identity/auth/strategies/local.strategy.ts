import { BadRequestException, Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Request } from 'express';
import { Strategy } from 'passport-local';
import { AuthService } from '../auth.service';
import { LoginDto } from '../dto/login.dto';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(private authService: AuthService) {
    super({
      usernameField: 'email',
      passReqToCallback: true,
    });
  }

  async validate(req: Request, email: string, password: string): Promise<any> {
    const dto = plainToInstance(LoginDto, {
      email,
      password,
      login_scope: req.body?.login_scope,
    });

    const errors = await validate(dto);
    if (errors.length > 0) {
      const messages = errors
        .map((error) => Object.values(error.constraints || {}).join(', '))
        .join('; ');

      throw new BadRequestException(`Validation failed: ${messages}`);
    }

    req.body.login_scope = dto.login_scope;
    // dto.email, not the raw `email` param — @NormalizedEmail on LoginDto
    // is what actually lowercases/trims it; the untouched param would
    // otherwise defeat that entirely for the one lookup that matters most.
    return await this.authService.validateUser(dto.email, password, dto.login_scope ?? 'customer');
  }
}
