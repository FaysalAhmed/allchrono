import { Test } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

describe('AuthController', () => {
  let controller: AuthController;
  const service = {
    register: jest.fn(),
    login: jest.fn(),
    findById: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: service }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(AuthController);
  });

  it('delegates registration to the service', async () => {
    const dto = { email: 'a@b.dev', password: 'password123' } as RegisterDto;
    service.register.mockResolvedValue({ id: 'user-1' });

    await controller.register(dto);

    expect(service.register).toHaveBeenCalledWith(dto);
  });

  it('delegates login to the service', async () => {
    const dto = { email: 'a@b.dev', password: 'password123' } as LoginDto;
    service.login.mockResolvedValue({ token: 'jwt' });

    await controller.login(dto);

    expect(service.login).toHaveBeenCalledWith(dto);
  });

  it('delegates profile lookup to the service using the JWT subject', async () => {
    service.findById.mockResolvedValue({ id: 'user-1' });

    await controller.me({ sub: 'user-1' });

    expect(service.findById).toHaveBeenCalledWith('user-1');
  });
});
