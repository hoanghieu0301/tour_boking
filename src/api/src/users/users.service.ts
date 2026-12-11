import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import * as bcrypt from 'bcrypt'
import { Prisma, Role, UserStatus } from '@prisma/client'
import { PrismaService } from '../prisma/prima.service'

const VALID_ROLES = new Set<Role>(['ADMIN', 'STAFF', 'USER'])

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  /** Danh sách user — hỗ trợ lọc role, roles (comma-separated), search, phân trang */
  async getUsers(query?: {
    page?: number
    pageSize?: number
    role?: Role
    roles?: string
    search?: string
  }) {
    const where: Prisma.UserWhereInput = {}

    if (query?.role && VALID_ROLES.has(query.role)) {
      where.role = query.role
    } else if (query?.roles?.trim()) {
      const parsed = query.roles
        .split(',')
        .map((r) => r.trim().toUpperCase() as Role)
        .filter((r) => VALID_ROLES.has(r))
      if (parsed.length > 0) {
        where.role = { in: parsed }
      }
    }

    if (query?.search?.trim()) {
      const q = query.search.trim()
      where.OR = [
        { email: { contains: q } },
        { firstName: { contains: q } },
        { lastName: { contains: q } },
        { phone: { contains: q } },
      ]
    }

    const paginate = query?.page != null || query?.pageSize != null
    if (paginate) {
      const page = query?.page ?? 1
      const pageSize = query?.pageSize ?? 10
      const [total, rows] = await Promise.all([
        this.prisma.user.count({ where }),
        this.prisma.user.findMany({
          where,
          orderBy: [{ createdAtUtc: 'desc' }, { id: 'desc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
      ])
      return { items: rows, total, page, pageSize }
    }
    return this.prisma.user.findMany({
      where,
      orderBy: [{ createdAtUtc: 'desc' }, { id: 'desc' }],
    })
  }

  /** ADMIN tạo tài khoản mới (USER / STAFF / ADMIN) — kích hoạt sẵn */
  async createUser(data: {
    email: string
    firstName: string
    lastName: string
    phone?: string
    password: string
    role?: Role
  }) {
    const email = data.email.trim().toLowerCase()
    const firstName = data.firstName.trim()
    const lastName = data.lastName.trim()
    const password = data.password.trim()
    const role: Role = data.role && VALID_ROLES.has(data.role) ? data.role : 'USER'

    let phone: string | undefined
    if (data.phone?.trim()) {
      let p = data.phone.trim().replace(/[\s.-]/g, '')
      if (p.startsWith('+84')) p = `0${p.slice(3)}`
      else if (p.startsWith('84') && p.length >= 10) p = `0${p.slice(2)}`
      if (!/^0[0-9]{9,10}$/.test(p)) {
        throw new BadRequestException(
          'Số điện thoại Việt Nam không hợp lệ (bắt đầu bằng 0, 10–11 số)',
        )
      }
      phone = p
    }

    const existingEmail = await this.prisma.user.findUnique({ where: { email } })
    if (existingEmail) {
      throw new ConflictException('Email đã được đăng ký')
    }
    if (phone) {
      const existingPhone = await this.prisma.user.findFirst({ where: { phone } })
      if (existingPhone) {
        throw new ConflictException('Số điện thoại đã được sử dụng')
      }
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const user = await this.prisma.user.create({
      data: {
        email,
        firstName,
        lastName,
        phone,
        passwordHash,
        role,
        status: 'ACTIVE',
        emailVerified: true,
        emailVerifiedAtUtc: new Date(),
        hasPassword: true,
      },
    })

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      emailVerified: user.emailVerified,
      role: user.role,
      status: user.status,
    }
  }

  async getUserById({ id }: { id: number }) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    })
    if (!user) {
      throw new NotFoundException('User not found')
    }
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      emailVerified: user.emailVerified,
      role: user.role,
      status: user.status,
    }
  }

  async updateUser(
    id: number,
    data: {
      firstName?: string
      lastName?: string
      role?: Role
      status?: UserStatus
    },
    isAdmin = false,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    })
    if (!user) {
      throw new NotFoundException('User not found')
    }

    const patch: Prisma.UserUpdateInput = {}
    if (data.firstName !== undefined) patch.firstName = data.firstName.trim()
    if (data.lastName !== undefined) patch.lastName = data.lastName.trim()
    if (isAdmin) {
      if (data.role !== undefined && VALID_ROLES.has(data.role)) {
        patch.role = data.role
      }
      if (data.status !== undefined) {
        patch.status = data.status
        if (data.status === 'ACTIVE' && !user.emailVerified) {
          patch.emailVerified = true
          patch.emailVerifiedAtUtc = new Date()
        }
      }
    }

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: patch,
    })

    return {
      id: updatedUser.id,
      email: updatedUser.email,
      firstName: updatedUser.firstName,
      lastName: updatedUser.lastName,
      emailVerified: updatedUser.emailVerified,
      role: updatedUser.role,
      status: updatedUser.status,
    }
  }

  async deleteUser(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    })
    if (!user) {
      throw new NotFoundException('User not found')
    }
    await this.prisma.user.update({
      where: { id },
      data: {
        status: 'INACTIVE',
      },
    })
    return true
  }
}
