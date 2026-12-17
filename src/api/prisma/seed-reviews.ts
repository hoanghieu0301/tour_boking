import { config } from 'dotenv'
import { resolve } from 'path'
import * as bcrypt from 'bcrypt'
import { PrismaClient } from '@prisma/client'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { getMariaDbPoolConfig } from '../src/prisma/normalize-database-url'

export type ReviewerProfile = {
  email: string
  firstName: string
  lastName: string
}

export const DEMO_REVIEWERS: ReviewerProfile[] = [
  { email: 'minhanh.nguyen@demo.tourdulich.io.vn', firstName: 'Nguyễn', lastName: 'Minh Anh' },
  { email: 'quocbao.tran@demo.tourdulich.io.vn', firstName: 'Trần', lastName: 'Quốc Bảo' },
  { email: 'thuha.le@demo.tourdulich.io.vn', firstName: 'Lê', lastName: 'Thu Hà' },
  { email: 'hoangnam.pham@demo.tourdulich.io.vn', firstName: 'Phạm', lastName: 'Hoàng Nam' },
  { email: 'khanhlinh.vu@demo.tourdulich.io.vn', firstName: 'Vũ', lastName: 'Khánh Linh' },
  { email: 'tuankiet.dang@demo.tourdulich.io.vn', firstName: 'Đặng', lastName: 'Tuấn Kiệt' },
  { email: 'ngocmai.hoang@demo.tourdulich.io.vn', firstName: 'Hoàng', lastName: 'Ngọc Mai' },
  { email: 'giahuy.bui@demo.tourdulich.io.vn', firstName: 'Bùi', lastName: 'Gia Huy' },
  { email: 'thaovy.do@demo.tourdulich.io.vn', firstName: 'Đỗ', lastName: 'Thảo Vy' },
  { email: 'ducthang.phan@demo.tourdulich.io.vn', firstName: 'Phan', lastName: 'Đức Thắng' },
]

export async function ensureReviewerUsers(prisma: PrismaClient): Promise<number[]> {
  const passwordHash = await bcrypt.hash('DemoReview@2026!', 10)
  const ids: number[] = []

  for (const profile of DEMO_REVIEWERS) {
    const existing = await prisma.user.findUnique({
      where: { email: profile.email },
      select: { id: true },
    })
    if (existing) {
      ids.push(existing.id)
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
        emailVerifiedAtUtc: new Date(Date.UTC(2026, 10, 1, 8, 0, 0)),
      },
      select: { id: true },
    })
    ids.push(created.id)
  }

  return ids
}

export type ReviewDraft = {
  userId: number
  rating: number
  comment: string
  createdAtUtc: Date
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

/** Tạo 5–8 đánh giá thật và đồng bộ chính xác ratingAvg + totalReviews cho 1 tour */
export function buildTourReviews(opts: {
  tourIndex: number
  destName: string
  hotelName: string
  restaurantName: string
  days: number
  reviewerIds: number[]
}): { reviews: ReviewDraft[]; ratingAvg: number; totalReviews: number } {
  const count = Math.min(opts.reviewerIds.length, 5 + (opts.tourIndex % 4)) // 5..8 reviews/tour
  const reviews: ReviewDraft[] = []
  let ratingSum = 0

  for (let r = 0; r < count; r++) {
    const reviewerIdx = (opts.tourIndex * 3 + r) % opts.reviewerIds.length
    const userId = opts.reviewerIds[reviewerIdx]

    // Phân bố điểm tự nhiên: chủ yếu 5★ và 4★, thỉnh thoảng có 3★ (~1/16 ca)
    const mod = (opts.tourIndex + r * 3) % 16
    const rating = mod === 15 ? 3 : mod % 4 === 0 ? 4 : 5
    ratingSum += rating

    // Ngày đánh giá rải đều từ 10/11/2026 đến 17/12/2026
    const daysAgo = (opts.tourIndex * 2 + r * 5) % 36
    const createdAtUtc = new Date(
      Date.UTC(2026, 11, 17 - daysAgo, 8 + (r % 10), (r * 13) % 60, 0),
    )

    reviews.push({
      userId,
      rating,
      comment: buildComment(
        rating,
        opts.tourIndex + r,
        opts.destName,
        opts.hotelName,
        opts.restaurantName,
        opts.days,
      ),
      createdAtUtc,
    })
  }

  const ratingAvg = Number((ratingSum / count).toFixed(1))
  return { reviews, ratingAvg, totalReviews: count }
}

/** Backfill trực tiếp các đánh giá thật cho danh sách tour đang có trong DB (không xóa tour/lịch/booking) */
export async function syncReviewsForExistingTours(prisma: PrismaClient) {
  const reviewerIds = await ensureReviewerUsers(prisma)
  const reviewerSet = new Set(reviewerIds)

  const tours = await prisma.tour.findMany({
    orderBy: { id: 'asc' },
    select: {
      id: true,
      name: true,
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

  // Xóa trước các review demo cũ (nếu chạy lại script nhiều lần) để tránh trùng khóa (userId, tourId)
  await prisma.review.deleteMany({
    where: { userId: { in: reviewerIds } },
  })

  const reviewRows: {
    userId: number
    tourId: number
    rating: number
    comment: string
    createdAtUtc: Date
  }[] = []

  for (const [index, tour] of tours.entries()) {
    const destName = tour.destinationLocation?.name ?? tour.name
    const hotelName =
      tour.itineraries[0]?.accommodations[0]?.hotelName ?? 'khách sạn trung tâm'
    const restaurantName =
      tour.itineraries[0]?.meals[0]?.restaurantName ?? 'nhà hàng đặc sản'
    const days = tour.durationDays ?? 3

    const { reviews } = buildTourReviews({
      tourIndex: index,
      destName,
      hotelName,
      restaurantName,
      days,
      reviewerIds,
    })

    for (const rv of reviews) {
      reviewRows.push({
        userId: rv.userId,
        tourId: tour.id,
        rating: rv.rating,
        comment: rv.comment,
        createdAtUtc: rv.createdAtUtc,
      })
    }
  }

  await prisma.review.createMany({
    data: reviewRows,
    skipDuplicates: true,
  })

  // Tính lại chính xác ratingAvg & totalReviews cho TỪNG tour từ bảng Review thực tế
  const grouped = await prisma.review.groupBy({
    by: ['tourId'],
    _avg: { rating: true },
    _count: { _all: true },
  })
  const aggMap = new Map(
    grouped.map((g) => [
      g.tourId,
      {
        ratingAvg:
          g._avg.rating != null ? Number(g._avg.rating.toFixed(1)) : null,
        totalReviews: g._count._all,
      },
    ]),
  )

  for (const tour of tours) {
    const agg = aggMap.get(tour.id)
    await prisma.tour.update({
      where: { id: tour.id },
      data: {
        ratingAvg: agg?.ratingAvg ?? null,
        totalReviews: agg?.totalReviews ?? 0,
      },
    })
  }

  return {
    reviewerCount: reviewerSet.size,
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
    const res = await syncReviewsForExistingTours(prisma)
    console.log(
      `Đã tạo ${res.reviewsCreated} đánh giá thật từ ${res.reviewerCount} tài khoản khách hàng cho ${res.toursUpdated} tour.`,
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
