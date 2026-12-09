import { z } from 'zod'

function normalizeVnPhoneInput(s: string): string {
  let p = s.replace(/[\s.-]/g, '')
  if (p.startsWith('+84')) p = `0${p.slice(3)}`
  else if (p.startsWith('84') && p.length >= 10) p = `0${p.slice(2)}`
  return p
}

export const vnPhoneSchema = z
  .string()
  .trim()
  .min(9, 'Số điện thoại phải có ít nhất 9 chữ số')
  .max(20, 'Số điện thoại quá dài')
  .transform((s) => normalizeVnPhoneInput(s))
  .refine((phone) => /^0[0-9]{9,10}$/.test(phone), {
    message: 'Số điện thoại Việt Nam không hợp lệ (bắt đầu bằng 0, gồm 10–11 số)',
  })

/** Đăng ký công khai — luôn tạo USER (không cho client chọn ADMIN). */
export const RegisterPublicSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Email không hợp lệ'),
    firstName: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập họ')
      .max(100, 'Họ tối đa 100 ký tự'),
    lastName: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập tên')
      .max(100, 'Tên tối đa 100 ký tự'),
    phone: vnPhoneSchema,
    password: z
      .string()
      .trim()
      .min(8, 'Mật khẩu phải có ít nhất 8 ký tự'),
    passwordConfirm: z
      .string()
      .trim()
      .min(8, 'Mật khẩu xác nhận phải có ít nhất 8 ký tự'),
  })
  .refine((d) => d.password === d.passwordConfirm, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['passwordConfirm'],
  })

export type RegisterPublicRequest = z.infer<typeof RegisterPublicSchema>

export const RegisterSuccessSchema = z.object({
  message: z.string(),
  email: z.string().email(),
})

export type RegisterSuccessResponse = z.infer<typeof RegisterSuccessSchema>

export const VerifyEmailSchema = z.object({
  token: z.string().trim().min(1),
})

/** @deprecated dùng RegisterPublicSchema cho API register */
export const CreateUserSchema = RegisterPublicSchema

export type CreateUserRequest = z.infer<typeof CreateUserSchema>

export const RoleSchema = z.enum(['ADMIN', 'STAFF', 'USER'])

export const UpdateUserSchema = z.object({
  name: z.string().trim().optional(),
  role: RoleSchema.optional(),
})

export type UpdateUserRequest = z.infer<typeof UpdateUserSchema>

export const UserResponseSchema = z.object({
  id: z.number(),
  email: z.string(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'BANNED']),
  role: RoleSchema,
  hasPassword: z.boolean(),
})

export type UserResponse = z.infer<typeof UserResponseSchema>

// auth
export const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Vui lòng nhập email'),
  password: z.string().trim().min(1, 'Vui lòng nhập mật khẩu'),
  rememberMe: z.boolean().optional(),
})

export type LoginRequest = z.infer<typeof LoginSchema>

export const ForgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email không hợp lệ'),
})

export const ResetPasswordSchema = z.object({
  token: z.string().trim().min(1),
  password: z.string().trim().min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự'),
})

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().trim().min(1).optional(),
  newPassword: z.string().trim().min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự'),
})

export const OAuthGoogleSchema = z.object({
  idToken: z.string().min(1),
})

export const OAuthFacebookSchema = z.object({
  accessToken: z.string().min(1),
})
