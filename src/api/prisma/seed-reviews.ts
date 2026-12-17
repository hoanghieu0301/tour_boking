import { config } from 'dotenv'
import { resolve } from 'path'
import * as bcrypt from 'bcrypt'
import {
  BookingPassengerAgeCategory,
  BookingStatus,
  PaymentStatus,
  PrismaClient,
} from '@prisma/client'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { getMariaDbPoolConfig } from '../src/prisma/normalize-database-url'

export type ReviewerProfile = {
  email: string
  firstName: string
  lastName: string
  phoneSuffix: string
}

export const DEMO_REVIEWERS: ReviewerProfile[] = [
  { email: 'minhanh.nguyen@demo.tourdulich.io.vn', firstName: 'Nguyễn', lastName: 'Minh Anh', phoneSuffix: '01' },
  { email: 'quocbao.tran@demo.tourdulich.io.vn', firstName: 'Trần', lastName: 'Quốc Bảo', phoneSuffix: '02' },
  { email: 'thuha.le@demo.tourdulich.io.vn', firstName: 'Lê', lastName: 'Thu Hà', phoneSuffix: '03' },
  { email: 'hoangnam.pham@demo.tourdulich.io.vn', firstName: 'Phạm', lastName: 'Hoàng Nam', phoneSuffix: '04' },
  { email: 'khanhlinh.vu@demo.tourdulich.io.vn', firstName: 'Vũ', lastName: 'Khánh Linh', phoneSuffix: '05' },
  { email: 'tuankiet.dang@demo.tourdulich.io.vn', firstName: 'Đặng', lastName: 'Tuấn Kiệt', phoneSuffix: '06' },
  { email: 'ngocmai.hoang@demo.tourdulich.io.vn', firstName: 'Hoàng', lastName: 'Ngọc Mai', phoneSuffix: '07' },
  { email: 'giahuy.bui@demo.tourdulich.io.vn', firstName: 'Bùi', lastName: 'Gia Huy', phoneSuffix: '08' },
  { email: 'thaovy.do@demo.tourdulich.io.vn', firstName: 'Đỗ', lastName: 'Thảo Vy', phoneSuffix: '09' },
  { email: 'ducthang.phan@demo.tourdulich.io.vn', firstName: 'Phan', lastName: 'Đức Thắng', phoneSuffix: '10' },
]

export type ReviewerAccount = {
  id: number
  email: string
  fullName: string
  phone: string
}

function addUtcDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 24 * 60 * 60 * 1000)
}

export async function ensureReviewerUsers(
  prisma: PrismaClient,
): Promise<ReviewerAccount[]> {
  const passwordHash = await bcrypt.hash('DemoReview@2026!', 10)
  const accounts: ReviewerAccount[] = []

  for (const profile of DEMO_REVIEWERS) {
    const fullName = `${profile.firstName} ${profile.lastName}`
    const phone = `09012345${profile.phoneSuffix}`
    const existing = await prisma.user.findUnique({
      where: { email: profile.email },
      select: { id: true, email: true, firstName: true, lastName: true, phone: true },
    })
    if (existing) {
      accounts.push({
        id: existing.id,
        email: existing.email,
        fullName: `${existing.firstName ?? ''} ${existing.lastName ?? ''}`.trim() || fullName,
        phone: existing.phone ?? phone,
      })
      continue
    }

    const created = await prisma.user.create({
      data: {
        email: profile.email,
        passwordHash,
        firstName: profile.firstName,
        lastName: profile.lastName,
        status: 'ACTIVE',
        role: 'USER',
        emailVerified: true,
        emailVerifiedAtUtc: new Date(Date.UTC(2026, 9, 15, 8, 0, 0)),
      },
      select: { id: true, email: true },
    })
    accounts.push({ id: created.id, email: created.email, fullName, phone })
  }

  return accounts
}

function buildComment(
  rating: number,
  variant: number,
  destName: string,
  hotelName: string,
  restaurantName: string,
  days: number,
): string {
  const fiveStarPool = [
    `Chuyến đi ${destName} rất đáng nhớ! HDV nhiệt tình, lịch trình ${days} ngày hợp lý, cả gia đình đều hài lòng.`,
    `Dịch vụ chỉn chu từ khâu đón tiễn đến ăn uống tại ${restaurantName}. Cảnh ${destName} thực tế rất đẹp.`,
    `Khởi hành đúng giờ, xe chạy êm. Phòng ở ${hotelName} sạch sẽ, gọn gàng. Sẽ tiếp tục ủng hộ công ty.`,
    `Lần đầu đi tour ${destName} cùng gia đình mà trải nghiệm vượt mong đợi. HDV thuyết minh hay và hỗ trợ rất nhiệt tình.`,
    `Lưu trú tại ${hotelName} thoải mái, vị trí thuận tiện. Giá tour minh bạch, không hề phát sinh chi phí ẩn.`,
    `Lịch trình ${destName} bố trí khoa học, có thời gian tự do check-in và mua đặc sản cho người lớn tuổi.`,
    `Bữa ăn tại ${restaurantName} ngon miệng, đậm hương vị địa phương. Cả đoàn đều rất vui vẻ suốt chuyến đi.`,
    `Đặt tour online nhanh chóng, thanh toán VNPay tiện lợi. Rất hài lòng với chất lượng tour ${destName} lần này.`,
  ]
  const fourStarPool = [
    `Tour ${destName} vui và đúng lịch. Hơi tiếc ngày đầu di chuyển hơi đông nhưng các điểm tham quan rất xứng đáng.`,
    `Khách sạn và bữa ăn ổn trong tầm giá. HDV chu đáo hỗ trợ đoàn rất tốt trong suốt ${days} ngày.`,
    `Cảnh quan ${destName} đẹp xuất sắc, ẩm thực hợp khẩu vị. Điểm trừ nhỏ là thời gian tự do buổi tối hơi ngắn.`,
    `Xe du lịch mới, sạch sẽ. Bữa trưa tại ${restaurantName} lên món nhanh, khẩu phần đầy đặn.`,
  ]
  const threeStarPool = [
    `Trải nghiệm ở ${destName} tương đối ổn, HDV nhiệt tình. Thời tiết hôm đi hơi nhiều sương nên chưa ngắm hết cảnh đẹp.`,
    `Chuyến đi đúng lịch trình, tuy nhiên khâu nhận phòng tại ${hotelName} cuối tuần hơi chờ lâu một chút.`,
  ]

  const raw =
    rating === 5
      ? fiveStarPool[variant % fiveStarPool.length]
      : rating === 4
        ? fourStarPool[variant % fourStarPool.length]
        : threeStarPool[variant % threeStarPool.length]

  return raw.length > 188 ? `${raw.slice(0, 185)}...` : raw
}

/**
 * Seed đồng bộ: Lịch quá khứ đã kết thúc (CLOSED) -> Booking COMPLETED + Passenger + StatusHistory + Payment SUCCESS -> Review thật.
 * Đảm bảo 100% review đều có booking đã hoàn tất tương ứng (không xóa booking của user thật hoặc 44 lịch OPEN tương lai).
 */
export async function syncReviewsAndBookingsForTours(prisma: PrismaClient) {
  const reviewers = await ensureReviewerUsers(prisma)
  const reviewerIds = reviewers.map((r) => r.id)

  // 1. Dọn dữ liệu demo cũ của riêng nhóm tài khoản reviewer để chạy lại nhiều lần không trùng
  const existingDemoBookings = await prisma.booking.findMany({
    where: { userId: { in: reviewerIds } },
    select: { id: true, tourScheduleId: true },
  })
  const existingBookingIds = existingDemoBookings.map((b) => b.id)

  if (existingBookingIds.length > 0) {
    await prisma.payment.deleteMany({ where: { bookingId: { in: existingBookingIds } } })
    await prisma.bookingStatusHistory.deleteMany({
      where: { bookingId: { in: existingBookingIds } },
    })
    await prisma.bookingPassenger.deleteMany({
      where: { bookingId: { in: existingBookingIds } },
    })
    await prisma.booking.deleteMany({ where: { id: { in: existingBookingIds } } })
  }

  await prisma.review.deleteMany({ where: { userId: { in: reviewerIds } } })

  // Dọn các lịch quá khứ CLOSED không còn booking nào tham chiếu (do demo tạo trước đó)
  await prisma.tourSchedule.deleteMany({
    where: {
      status: 'CLOSED',
      startDate: { lt: new Date(Date.UTC(2026, 11, 18, 0, 0, 0)) },
      bookings: { none: {} },
    },
  })

  // 2. Lấy toàn bộ tour hiện tại
  const tours = await prisma.tour.findMany({
    orderBy: { id: 'asc' },
    select: {
      id: true,
      name: true,
      basePrice: true,
      maxPeople: true,
      durationDays: true,
      destinationLocation: { select: { name: true } },
      itineraries: {
        orderBy: { dayNumber: 'asc' },
        take: 1,
        select: {
          accommodations: { take: 1, select: { hotelName: true } },
          meals: { take: 1, select: { restaurantName: true } },
        },
      },
    },
  })

  // 3. Tạo 1 lịch quá khứ đã kết thúc (tháng 11 - đầu tháng 12/2026, CLOSED) cho mỗi tour
  const pastScheduleInputs = tours.map((tour, index) => {
    const days = tour.durationDays ?? 3
    const startDate = new Date(Date.UTC(2026, 10, 5 + (index % 24), 7, 0, 0)) // 05/11 .. 28/11/2026
    const endDate = addUtcDays(startDate, days - 1) // luôn <= 02/12/2026 (< 18/12/2026)
    const count = 4 + (index % 3) // 4..6 đơn/tour => ~200 booking COMPLETED & ~200 reviews
    let totalSeatsForSched = 0
    for (let r = 0; r < count; r++) {
      totalSeatsForSched += (index + r) % 2 === 0 ? 2 : 1
    }

    return {
      tourId: tour.id,
      startDate,
      endDate,
      availableSeats: Math.max(tour.maxPeople ?? 28, totalSeatsForSched),
      bookedSeats: totalSeatsForSched,
      priceOverride: Number(tour.basePrice ?? 2500000),
      status: 'CLOSED',
    }
  })

  await prisma.tourSchedule.createMany({ data: pastScheduleInputs })

  const createdPastSchedules = await prisma.tourSchedule.findMany({
    where: {
      status: 'CLOSED',
      startDate: { lt: new Date(Date.UTC(2026, 11, 15, 0, 0, 0)) },
      tourId: { in: tours.map((t) => t.id) },
    },
    orderBy: { id: 'desc' },
    select: { id: true, tourId: true, startDate: true, endDate: true, priceOverride: true },
  })

  const pastSchedByTourId = new Map<
    number,
    { id: number; startDate: Date; endDate: Date; price: number }
  >()
  for (const s of createdPastSchedules) {
    if (!pastSchedByTourId.has(s.tourId)) {
      pastSchedByTourId.set(s.tourId, {
        id: s.id,
        startDate: s.startDate,
        endDate: s.endDate,
        price: Number(s.priceOverride ?? 2500000),
      })
    }
  }

  // 4. Chuẩn bị Booking COMPLETED + Review ứng với mỗi booking
  type DraftItem = {
    tourIndex: number
    rIndex: number
    tourId: number
    scheduleId: number
    reviewer: ReviewerAccount
    peopleCount: number
    unitPrice: number
    totalAmount: number
    bookingDateUtc: Date
    paidAtUtc: Date
    completedAtUtc: Date
    reviewDateUtc: Date
    rating: number
    comment: string
  }

  const drafts: DraftItem[] = []

  for (const [index, tour] of tours.entries()) {
    const sched = pastSchedByTourId.get(tour.id)
    if (!sched) continue

    const destName = tour.destinationLocation?.name ?? tour.name
    const hotelName =
      tour.itineraries[0]?.accommodations[0]?.hotelName ?? 'khách sạn trung tâm'
    const restaurantName =
      tour.itineraries[0]?.meals[0]?.restaurantName ?? 'nhà hàng đặc sản'
    const days = tour.durationDays ?? 3
    const count = 4 + (index % 3)

    for (let r = 0; r < count; r++) {
      const reviewer = reviewers[(index * 3 + r) % reviewers.length]
      const peopleCount = (index + r) % 2 === 0 ? 2 : 1
      const totalAmount = sched.price * peopleCount

      const bookingDateUtc = addUtcDays(sched.startDate, -(5 + (r % 5)))
      const paidAtUtc = new Date(bookingDateUtc.getTime() + 5 * 60 * 1000)
      const completedAtUtc = new Date(sched.endDate.getTime() + 4 * 60 * 60 * 1000)
      const reviewDateUtc = new Date(
        addUtcDays(sched.endDate, 1 + (r % 4)).getTime() + ((index + r) % 10) * 3600000,
      )

      const mod = (index + r * 3) % 16
      const rating = mod === 15 ? 3 : mod % 4 === 0 ? 4 : 5

      drafts.push({
        tourIndex: index,
        rIndex: r,
        tourId: tour.id,
        scheduleId: sched.id,
        reviewer,
        peopleCount,
        unitPrice: sched.price,
        totalAmount,
        bookingDateUtc,
        paidAtUtc,
        completedAtUtc,
        reviewDateUtc,
        rating,
        comment: buildComment(
          rating,
          index + r,
          destName,
          hotelName,
          restaurantName,
          days,
        ),
      })
    }
  }

  // Batch insert Booking trước
  await prisma.booking.createMany({
    data: drafts.map((d) => ({
      userId: d.reviewer.id,
      tourScheduleId: d.scheduleId,
      numberOfPeople: d.peopleCount,
      bookingDateUtc: d.bookingDateUtc,
      totalAmount: d.totalAmount,
      contactFullName: d.reviewer.fullName,
      contactEmail: d.reviewer.email,
      contactPhone: d.reviewer.phone,
      contactAddress: 'Việt Nam',
      discountAmount: 0,
      singleRoomCount: 0,
      singleRoomSupplementAmount: 0,
      status: BookingStatus.COMPLETED,
    })),
  })

  // Lấy lại ID các booking vừa tạo theo cặp (userId, tourScheduleId)
  const insertedBookings = await prisma.booking.findMany({
    where: {
      userId: { in: reviewerIds },
      tourScheduleId: { in: createdPastSchedules.map((s) => s.id) },
    },
    select: { id: true, userId: true, tourScheduleId: true },
  })
  const bookingIdByKey = new Map<string, number>()
  for (const b of insertedBookings) {
    bookingIdByKey.set(`${b.userId}:${b.tourScheduleId}`, b.id)
  }

  const passengerRows: {
    bookingId: number
    ageCategory: BookingPassengerAgeCategory
    fullName: string
    gender: string
  }[] = []
  const historyRows: {
    bookingId: number
    oldStatus: BookingStatus
    newStatus: BookingStatus
    changedAtUtc: Date
  }[] = []
  const paymentRows: {
    bookingId: number
    paymentGateway: string
    paymentMethod: string
    transactionCode: string
    amount: number
    status: PaymentStatus
    paidAtUtc: Date
  }[] = []
  const reviewRows: {
    userId: number
    tourId: number
    rating: number
    comment: string
    isVisible: boolean
    createdAtUtc: Date
  }[] = []

  for (const d of drafts) {
    const bookingId = bookingIdByKey.get(`${d.reviewer.id}:${d.scheduleId}`)
    if (!bookingId) continue

    passengerRows.push({
      bookingId,
      ageCategory: BookingPassengerAgeCategory.ADULT,
      fullName: d.reviewer.fullName,
      gender: d.rIndex % 2 === 0 ? 'Nam' : 'Nữ',
    })
    if (d.peopleCount === 2) {
      passengerRows.push({
        bookingId,
        ageCategory: BookingPassengerAgeCategory.ADULT,
        fullName: `${d.reviewer.fullName} (Người đi cùng)`,
        gender: d.rIndex % 2 === 0 ? 'Nữ' : 'Nam',
      })
    }

    historyRows.push(
      {
        bookingId,
        oldStatus: BookingStatus.PENDING,
        newStatus: BookingStatus.CONFIRMED,
        changedAtUtc: d.paidAtUtc,
      },
      {
        bookingId,
        oldStatus: BookingStatus.CONFIRMED,
        newStatus: BookingStatus.COMPLETED,
        changedAtUtc: d.completedAtUtc,
      },
    )

    paymentRows.push({
      bookingId,
      paymentGateway: 'VNPAY',
      paymentMethod: 'VNPAY',
      transactionCode: `VNP2026${String(bookingId).padStart(6, '0')}`,
      amount: d.totalAmount,
      status: PaymentStatus.SUCCESS,
      paidAtUtc: d.paidAtUtc,
    })

    reviewRows.push({
      userId: d.reviewer.id,
      tourId: d.tourId,
      rating: d.rating,
      comment: d.comment,
      isVisible: true,
      createdAtUtc: d.reviewDateUtc,
    })
  }

  await Promise.all([
    prisma.bookingPassenger.createMany({ data: passengerRows }),
    prisma.bookingStatusHistory.createMany({ data: historyRows }),
    prisma.payment.createMany({ data: paymentRows }),
    prisma.review.createMany({ data: reviewRows, skipDuplicates: true }),
  ])

  // 5. Đồng bộ ratingAvg & totalReviews chính xác từ Review (chỉ tính isVisible = true)
  const grouped = await prisma.review.groupBy({
    by: ['tourId'],
    where: { isVisible: true },
    _avg: { rating: true },
    _count: { _all: true },
  })
  const aggMap = new Map(
    grouped.map((g) => [
      g.tourId,
      {
        ratingAvg:
          g._avg.rating != null ? Number(g._avg.rating.toFixed(1)) : null,
        totalReviews: g._count._all || null,
      },
    ]),
  )

  for (let i = 0; i < tours.length; i += 10) {
    const batch = tours.slice(i, i + 10)
    await Promise.all(
      batch.map((t) => {
        const agg = aggMap.get(t.id)
        return prisma.tour.update({
          where: { id: t.id },
          data: {
            ratingAvg: agg?.ratingAvg ?? null,
            totalReviews: agg?.totalReviews ?? null,
          },
        })
      }),
    )
  }

  return {
    reviewerCount: reviewers.length,
    bookingsCreated: drafts.length,
    paymentsCreated: paymentRows.length,
    reviewsCreated: reviewRows.length,
    toursUpdated: tours.length,
  }
}

async function runCli() {
  config({ path: resolve(process.cwd(), 'src/api/.env') })
  const raw = process.env.DATABASE_URL
  if (!raw) throw new Error('Missing DATABASE_URL')

  const prisma = new PrismaClient({
    adapter: new PrismaMariaDb(getMariaDbPoolConfig(raw)),
  })
  try {
    const res = await syncReviewsAndBookingsForTours(prisma)
    console.log(
      `Đã tạo ${res.bookingsCreated} booking COMPLETED, ${res.paymentsCreated} thanh toán VNPAY SUCCESS và ${res.reviewsCreated} đánh giá thật cho ${res.toursUpdated} tour.`,
    )
  } finally {
    await prisma.$disconnect()
  }
}

if (process.argv.includes('--apply')) {
  runCli().catch((e) => {
    console.error(e)
    process.exit(1)
  })
}
