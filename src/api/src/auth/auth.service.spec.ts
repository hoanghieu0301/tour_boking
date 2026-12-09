import { BadRequestException, UnauthorizedException } from '@nestjs/common'
import * as bcrypt from 'bcrypt'
import { AuthService } from './auth.service'

describe('AuthService', () => {
  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
    },
    refreshToken: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    blacklistedAccessToken: {
      create: jest.fn(),
    },
    emailVerificationToken: {
      deleteMany: jest.fn(),
      create: jest.fn(),
    },
  } as any

  const mockJwt = {
    signAsync: jest.fn().mockResolvedValue('jwt-token'),
  } as any

  const mockMail = {
    sendEmailVerificationEmail: jest.fn().mockResolvedValue(undefined),
  } as any

  let service: AuthService

  beforeEach(() => {
    jest.clearAllMocks()
    service = new AuthService(mockPrisma, mockJwt, mockMail)
  })

  it('rejects refresh token for non-active users', async () => {
    mockPrisma.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-1',
      userId: 100,
      accessTokenJti: 'old-jti',
      expiredDateTimeUtc: new Date(Date.now() + 60_000),
    })
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 100,
      email: 'demo@test.dev',
      status: 'BANNED',
    })

    await expect(service.refreshToken('refresh-token')).rejects.toThrow(
      UnauthorizedException,
    )
    expect(mockJwt.signAsync).not.toHaveBeenCalled()
  })

  it('blacklists access token for about one day on logout', async () => {
    mockPrisma.refreshToken.deleteMany.mockResolvedValue({ count: 1 })
    mockPrisma.blacklistedAccessToken.create.mockResolvedValue({ id: 1 })

    const before = Date.now()
    await service.logout(7, 'jti-123')

    expect(mockPrisma.blacklistedAccessToken.create).toHaveBeenCalledTimes(1)
    const arg = mockPrisma.blacklistedAccessToken.create.mock.calls[0][0]
    const expiry = new Date(arg.data.expiredDateTimeUtc).getTime()
    const diffMs = expiry - before

    expect(diffMs).toBeGreaterThan(23 * 60 * 60 * 1000)
    expect(diffMs).toBeLessThan(25 * 60 * 60 * 1000)
  })

  it('trims email and password on Login', async () => {
    const hash = await bcrypt.hash('Secret123!', 10)
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 1,
      email: 'demo@test.dev',
      passwordHash: hash,
      status: 'ACTIVE',
      emailVerified: true,
      hasPassword: true,
    })

    const res = await service.Login({
      email: '  DEMO@Test.dev  ',
      password: '  Secret123!  ',
    })

    expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'demo@test.dev' },
    })
    expect(res.accessToken).toBe('jwt-token')
  })

  it('resends verification email for unverified users and rejects active users', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 2,
      email: 'new@test.dev',
      status: 'INACTIVE',
      emailVerified: false,
    })

    const ok = await service.resendVerificationEmail('  new@test.dev ')
    expect(mockMail.sendEmailVerificationEmail).toHaveBeenCalledTimes(1)
    expect(ok.message).toContain('Đã gửi lại email xác nhận')

    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 3,
      email: 'active@test.dev',
      status: 'ACTIVE',
      emailVerified: true,
    })

    await expect(
      service.resendVerificationEmail('active@test.dev'),
    ).rejects.toThrow(BadRequestException)
  })
})
