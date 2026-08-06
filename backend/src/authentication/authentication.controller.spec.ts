import { Test } from '@nestjs/testing';
import { AuthenticationController } from './authentication.controller';
import { TradingService } from '../trading/trading.service';
import { RecordVerdictDto } from '../trading/dto/record-verdict.dto';
import {
  AuthenticatedRequest,
  AuthenticatedUser,
} from '../identity/types/auth-user';
import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard';
import { RolesGuard } from '../identity/guards/roles.guard';

describe('AuthenticationController', () => {
  let controller: AuthenticationController;
  const service = { recordAuthVerdict: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthenticationController],
      providers: [{ provide: TradingService, useValue: service }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(AuthenticationController);
  });

  it('delegates an authentication verdict to the trading service', async () => {
    const dto = {
      verdict: 'PASS',
      notes: 'genuine',
      photoHashes: ['sha256:abc'],
    } as RecordVerdictDto;
    const user = {
      sub: 'auth-1',
      roles: ['AUTHENTICATOR'],
    } as AuthenticatedUser;
    service.recordAuthVerdict.mockResolvedValue({ id: 'trade-1' });

    await controller.recordAuthVerdict('trade-1', dto, {
      user,
    } as AuthenticatedRequest);

    expect(service.recordAuthVerdict).toHaveBeenCalledWith(
      'trade-1',
      dto,
      user,
    );
  });

  it('forwards an INCONCLUSIVE verdict as-is', async () => {
    const dto = { verdict: 'INCONCLUSIVE' } as RecordVerdictDto;
    const user = {
      sub: 'admin-1',
      roles: ['ADMIN'],
    } as AuthenticatedUser;

    await controller.recordAuthVerdict('trade-1', dto, {
      user,
    } as AuthenticatedRequest);

    expect(service.recordAuthVerdict).toHaveBeenCalledWith(
      'trade-1',
      { verdict: 'INCONCLUSIVE' },
      user,
    );
  });
});
