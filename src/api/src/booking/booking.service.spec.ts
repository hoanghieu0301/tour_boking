import { BadRequestException } from '@nestjs/common'
import { BookingService } from './booking.service'

describe('BookingService (Business Rules)', () => {
  const mockTx: any = {
    tourSchedule: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    booking: {
      create: jest.fn(),
    },
    bookingStatusHistory: {
      create: jest.fn(),
    },
    promoCode: {
      findFirst: jest.fn(),
    },
  }

  const mockPrisma: any = {
    user: { findUnique: jest.fn() },
    tourSchedule: { findUnique: jest.fn() },
    booking: { findFirst: jest.fn(), findUnique: jest.fn() },
    promoCode: { findFirst: jest.fn() },
    $transaction: jest.fn((fn: (tx: any) => Promise<any>) => fn(mockTx)),
  }

  const mockNotification: any = {
    create: jest.fn().mockResolvedValue({}),
  }

  let service: BookingService

  beforeEach(() => {
    jest.clearAllMocks()
    service = new BookingService(mockPrisma, mockNotification)
  })

  const futureStart = new Date('2027-01-15T07:00:00.000Z')
  const futureEnd = new Date('2027-01-17T18:00:00.000Z')

  function makeSchedule(overrides: Record<string, any> = {}) {
    return {
      id: 10,
      tourId: 1,
      startDate: futureStart,
      endDate: futureEnd,
      availableSeats: 30,
      bookedSeats: 2,
      priceOverride: null,
      tour: {
        id: 1,
        name: 'Tour Sa Pa 3N2Đ',
        basePrice: 3000000,
        childPrice: null,
        infantPrice: null,
        singleRoomSupplement: 500000,
        isActive: true,
        ...overrides,
      },
    }
  }

  it('tính tiền đúng theo giá tùy chỉnh (childPrice, infantPrice) và phụ thu phòng đơn', async () => {
    const sched = makeSchedule({ childPrice: 1800000, infantPrice: 200000 })
    mockPrisma.user.findUnique.mockResolvedValue(null)
    mockPrisma.tourSchedule.findUnique.mockResolvedValue(sched)
    mockPrisma.booking.findFirst.mockResolvedValue(null)
    mockTx.tourSchedule.findUnique.mockResolvedValue(sched)
    mockTx.tourSchedule.updateMany.mockResolvedValue({ count: 1 })
    mockTx.booking.create.mockImplementation(async ({ data }: any) => ({
      id: 99,
      ...data,
    }))
    mockPrisma.booking.findUnique.mockResolvedValue({
      id: 99,
      userId: null,
      tourScheduleId: 10,
      numberOfPeople: 3,
      bookingDateUtc: new Date(),
      totalAmount: 5500000,
      status: 'PENDING',
      discountCode: null,
      discountAmount: 0,
      singleRoomCount: 1,
      singleRoomSupplementAmount: 500000,
      cancellationRequestState: 'NONE',
      cancellationRequestedAtUtc: null,
      cancellationRejectedAtUtc: null,
      cancellationApprovedAtUtc: null,
      contactFullName: 'Nguyen Van A',
      contactEmail: 'guest@example.com',
      contactPhone: '0901234567',
      contactAddress: 'Hà Nội',
      notes: null,
      schedule: sched,
      passengers: [],
    })

    const res = await service.createBooking(null, {
      tourScheduleId: 10,
      contact: {
        fullName: 'Nguyen Van A',
        email: 'guest@example.com',
        phone: '0901234567',
        address: 'Hà Nội',
      },
      passengerCounts: { adults: 1, children: 1, infants: 1 },
      singleRoomCount: 1,
      passengers: [
        { ageCategory: 'ADULT', fullName: 'Người lớn', dateOfBirth: '1995-05-01', gender: 'Nam' },
        { ageCategory: 'CHILD', fullName: 'Trẻ em', dateOfBirth: '2019-06-01', gender: 'Nữ' },
        { ageCategory: 'INFANT', fullName: 'Em bé', dateOfBirth: '2026-03-01', gender: 'Nam' },
      ],
    })

    // 3.000.000 + 1.800.000 + 200.000 + 500.000 = 5.500.000
    expect(mockTx.booking.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          totalAmount: 5500000,
          singleRoomSupplementAmount: 500000,
        }),
      }),
    )
    expect(res.linkedExistingAccount).toBe(false)
  })

  it('liên kết đơn và trả linkedExistingAccount=true khi khách vãng lai dùng email đã có tài khoản', async () => {
    const sched = makeSchedule()
    mockPrisma.user.findUnique.mockResolvedValue({ id: 55, status: 'ACTIVE' })
    mockPrisma.tourSchedule.findUnique.mockResolvedValue(sched)
    mockPrisma.booking.findFirst.mockResolvedValue(null)
    mockTx.tourSchedule.findUnique.mockResolvedValue(sched)
    mockTx.tourSchedule.updateMany.mockResolvedValue({ count: 1 })
    mockTx.booking.create.mockResolvedValue({ id: 101 })
    mockPrisma.booking.findUnique.mockResolvedValue({
      id: 101,
      userId: 55,
      tourScheduleId: 10,
      numberOfPeople: 1,
      bookingDateUtc: new Date(),
      totalAmount: 3000000,
      status: 'PENDING',
      discountCode: null,
      discountAmount: 0,
      singleRoomCount: 0,
      singleRoomSupplementAmount: null,
      cancellationRequestState: 'NONE',
      cancellationRequestedAtUtc: null,
      cancellationRejectedAtUtc: null,
      cancellationApprovedAtUtc: null,
      contactFullName: 'User Cu',
      contactEmail: 'user@example.com',
      contactPhone: '0901234567',
      contactAddress: '',
      notes: null,
      schedule: sched,
      passengers: [],
    })

    const res = await service.createBooking(null, {
      tourScheduleId: 10,
      contact: {
        fullName: 'User Cu',
        email: 'user@example.com',
        phone: '0901234567',
      },
      passengerCounts: { adults: 1, children: 0, infants: 0 },
      singleRoomCount: 0,
      passengers: [
        { ageCategory: 'ADULT', fullName: 'User Cu', dateOfBirth: '1995-01-01', gender: 'Nam' },
      ],
    })

    expect(res.userId).toBe(55)
    expect(res.linkedExistingAccount).toBe(true)
  })

  it('chấp nhận trẻ 3 tuổi vào nhóm CHILD (2–11 tuổi) và từ chối trẻ 15 tuổi', async () => {
    const sched = makeSchedule()
    mockPrisma.user.findUnique.mockResolvedValue(null)
    mockPrisma.tourSchedule.findUnique.mockResolvedValue(sched)
    mockPrisma.booking.findFirst.mockResolvedValue(null)
    mockTx.tourSchedule.findUnique.mockResolvedValue(sched)
    mockTx.tourSchedule.updateMany.mockResolvedValue({ count: 1 })
    mockTx.booking.create.mockResolvedValue({ id: 102 })
    mockPrisma.booking.findUnique.mockResolvedValue({
      id: 102,
      userId: null,
      tourScheduleId: 10,
      numberOfPeople: 1,
      bookingDateUtc: new Date(),
      totalAmount: 1500000,
      status: 'PENDING',
      discountCode: null,
      discountAmount: 0,
      singleRoomCount: 0,
      singleRoomSupplementAmount: 0,
      cancellationRequestState: 'NONE',
      cancellationRequestedAtUtc: null,
      cancellationRejectedAtUtc: null,
      cancellationApprovedAtUtc: null,
      contactFullName: 'Phu huynh',
      contactEmail: 'ph@example.com',
      contactPhone: '0901234567',
      contactAddress: '',
      notes: null,
      schedule: sched,
      passengers: [],
    })

    const child3Res = await service.createBooking(null, {
      tourScheduleId: 10,
      contact: {
        fullName: 'Phu huynh',
        email: 'ph@example.com',
        phone: '0901234567',
      },
      passengerCounts: { adults: 0, children: 1, infants: 0 },
      singleRoomCount: 0,
      passengers: [
        { ageCategory: 'CHILD', fullName: 'Bé 3 tuổi', dateOfBirth: '2023-06-01', gender: 'Nam' },
      ],
    })
    expect(child3Res.totalAmount).toBe(1500000)

    await expect(
      service.createBooking(null, {
        tourScheduleId: 10,
        contact: {
          fullName: 'Test',
          email: 't@example.com',
          phone: '0901234567',
        },
        passengerCounts: { adults: 0, children: 1, infants: 0 },
        singleRoomCount: 0,
        passengers: [
          { ageCategory: 'CHILD', fullName: 'Bé 15 tuổi', dateOfBirth: '2011-01-01', gender: 'Nam' },
        ],
      }),
    ).rejects.toThrow(BadRequestException)
  })
})
