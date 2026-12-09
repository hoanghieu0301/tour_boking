import { BadRequestException, Injectable } from '@nestjs/common'
import { BookingStatus, PaymentStatus, Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prima.service'

function num(d: unknown): number {
  if (d == null) return 0
  return Number(d)
}

function pctChange(cur: number, prev: number): number | null {
  if (prev === 0 && cur === 0) return null
  if (prev === 0) return null
  return Math.round(((cur - prev) / prev) * 1000) / 10
}

function ymdUtc(y: number, m0: number, d: number): Date {
  return new Date(Date.UTC(y, m0, d, 0, 0, 0, 0))
}

function endOfDayUtc(y: number, m0: number, d: number): Date {
  return new Date(Date.UTC(y, m0, d, 23, 59, 59, 999))
}

function parseYmd(s: string): { y: number; m: number; d: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) throw new BadRequestException('Ngày không hợp lệ (YYYY-MM-DD)')
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const dt = ymdUtc(y, mo - 1, d)
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== mo - 1 ||
    dt.getUTCDate() !== d
  ) {
    throw new BadRequestException('Ngày không hợp lệ')
  }
  return { y, m: mo, d }
}

export type DashboardGranularity = 'day' | 'month' | 'year'

export type RevenueSeriesPoint = {
  label: string
  revenueVnd: number
  bookingCount: number
  paymentSuccessCount: number
  /** TT thành công / đơn tạo trong bucket (ước lượng, 0–100%) */
  conversionRatePercent: number
}

@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private async bucketStats(
    bucketStart: Date,
    bucketEnd: Date,
  ): Promise<{
    revenueVnd: number
    bookingCount: number
    paymentSuccessCount: number
    conversionRatePercent: number
  }> {
    const [revAgg, bookingCount, paymentSuccessCount] = await Promise.all([
      this.prisma.payment.aggregate({
        where: {
          status: PaymentStatus.SUCCESS,
          paidAtUtc: { gte: bucketStart, lte: bucketEnd },
        },
        _sum: { amount: true },
      }),
      this.prisma.booking.count({
        where: {
          bookingDateUtc: { gte: bucketStart, lte: bucketEnd },
        },
      }),
      this.prisma.payment.count({
        where: {
          status: PaymentStatus.SUCCESS,
          paidAtUtc: { gte: bucketStart, lte: bucketEnd },
        },
      }),
    ])
    const revenueVnd = num(revAgg._sum.amount)
    const conversionRatePercent =
      bookingCount > 0
        ? Math.min(
            100,
            Math.round((paymentSuccessCount / bookingCount) * 1000) / 10,
          )
        : 0
    return {
      revenueVnd,
      bookingCount,
      paymentSuccessCount,
      conversionRatePercent,
    }
  }

  private async resolveRangeAndSeries(q: {
    granularity: DashboardGranularity
    start?: string
    end?: string
    year?: string
    yearFrom?: string
    yearTo?: string
  }): Promise<{
    rangeStart: Date
    rangeEnd: Date
    revenueSeries: RevenueSeriesPoint[]
  }> {
    const g = q.granularity
    const now = new Date()

    let rangeStart: Date
    let rangeEnd: Date
    const buckets: Array<{ key: string; label: string }> = []

    if (g === 'day') {
      const startStr = q.start
      const endStr = q.end
      if (!startStr || !endStr) {
        throw new BadRequestException('Cần start và end (YYYY-MM-DD) khi granularity=day')
      }
      const a = parseYmd(startStr)
      const b = parseYmd(endStr)
      rangeStart = ymdUtc(a.y, a.m - 1, a.d)
      rangeEnd = endOfDayUtc(b.y, b.m - 1, b.d)
      if (rangeEnd < rangeStart) {
        throw new BadRequestException('end phải sau start')
      }
      const maxMs = 93 * 24 * 60 * 60 * 1000
      if (rangeEnd.getTime() - rangeStart.getTime() > maxMs) {
        throw new BadRequestException('Khoảng ngày tối đa 93 ngày')
      }

      let cur = new Date(rangeStart)
      while (cur <= rangeEnd) {
        const y = cur.getUTCFullYear()
        const m = cur.getUTCMonth()
        const d = cur.getUTCDate()
        buckets.push({
          key: `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
          label: `${String(d).padStart(2, '0')}/${String(m + 1).padStart(2, '0')}`,
        })
        cur = new Date(cur.getTime() + 24 * 60 * 60 * 1000)
      }
    } else if (g === 'month') {
      const year = q.year != null && q.year !== '' ? Number(q.year) : now.getUTCFullYear()
      if (!Number.isFinite(year) || year < 2000 || year > 2100) {
        throw new BadRequestException('year không hợp lệ')
      }
      rangeStart = ymdUtc(year, 0, 1)
      rangeEnd = endOfDayUtc(year, 11, 31)

      for (let m0 = 0; m0 < 12; m0++) {
        buckets.push({
          key: `${year}-${String(m0 + 1).padStart(2, '0')}`,
          label: `T${m0 + 1}`,
        })
      }
    } else {
      const yf = q.yearFrom != null && q.yearFrom !== '' ? Number(q.yearFrom) : now.getUTCFullYear() - 4
      const yt = q.yearTo != null && q.yearTo !== '' ? Number(q.yearTo) : now.getUTCFullYear()
      if (!Number.isFinite(yf) || !Number.isFinite(yt) || yf > yt || yt - yf > 20) {
        throw new BadRequestException('yearFrom/yearTo không hợp lệ (tối đa 20 năm)')
      }
      rangeStart = ymdUtc(yf, 0, 1)
      rangeEnd = endOfDayUtc(yt, 11, 31)

      for (let y = yf; y <= yt; y++) {
        buckets.push({
          key: String(y),
          label: String(y),
        })
      }
    }

    // 2 truy vấn song song thay vì N*3 truy vấn tuần tự trong vòng lặp
    const [paidPayments, createdBookings] = await Promise.all([
      this.prisma.payment.findMany({
        where: {
          status: PaymentStatus.SUCCESS,
          paidAtUtc: { gte: rangeStart, lte: rangeEnd },
        },
        select: { paidAtUtc: true, amount: true },
      }),
      this.prisma.booking.findMany({
        where: {
          bookingDateUtc: { gte: rangeStart, lte: rangeEnd },
        },
        select: { bookingDateUtc: true },
      }),
    ])

    const bucketKey = (dt: Date): string => {
      const y = dt.getUTCFullYear()
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0')
      const d = String(dt.getUTCDate()).padStart(2, '0')
      if (g === 'day') return `${y}-${m}-${d}`
      if (g === 'month') return `${y}-${m}`
      return String(y)
    }

    const agg = new Map<string, { revenueVnd: number; bookingCount: number; paymentSuccessCount: number }>()
    for (const b of buckets) {
      agg.set(b.key, { revenueVnd: 0, bookingCount: 0, paymentSuccessCount: 0 })
    }
    for (const p of paidPayments) {
      if (!p.paidAtUtc) continue
      const row = agg.get(bucketKey(p.paidAtUtc))
      if (row) {
        row.revenueVnd += num(p.amount)
        row.paymentSuccessCount += 1
      }
    }
    for (const bk of createdBookings) {
      if (!bk.bookingDateUtc) continue
      const row = agg.get(bucketKey(bk.bookingDateUtc))
      if (row) row.bookingCount += 1
    }

    const revenueSeries: RevenueSeriesPoint[] = buckets.map((b) => {
      const row = agg.get(b.key)!
      const conversionRatePercent =
        row.bookingCount > 0
          ? Math.min(100, Math.round((row.paymentSuccessCount / row.bookingCount) * 1000) / 10)
          : 0
      return {
        label: b.label,
        revenueVnd: row.revenueVnd,
        bookingCount: row.bookingCount,
        paymentSuccessCount: row.paymentSuccessCount,
        conversionRatePercent,
      }
    })

    return { rangeStart, rangeEnd, revenueSeries }
  }

  async getStats(q: {
    granularity: DashboardGranularity
    start?: string
    end?: string
    year?: string
    yearFrom?: string
    yearTo?: string
  }) {
    const g = q.granularity
    const { rangeStart, rangeEnd, revenueSeries } = await this.resolveRangeAndSeries(q)

    const payWhere: Prisma.PaymentWhereInput = {
      status: PaymentStatus.SUCCESS,
      paidAtUtc: { gte: rangeStart, lte: rangeEnd },
    }

    const durationMs = rangeEnd.getTime() - rangeStart.getTime()
    const prevRangeEnd = new Date(rangeStart.getTime() - 1)
    const prevRangeStart = new Date(prevRangeEnd.getTime() - durationMs)

    const payWherePrev: Prisma.PaymentWhereInput = {
      status: PaymentStatus.SUCCESS,
      paidAtUtc: { gte: prevRangeStart, lte: prevRangeEnd },
    }

    const [
      revAgg,
      bookingCount,
      newUsers,
      nonCancelled,
      completed,
      pendingSnap,
      revPrevAgg,
      bookingPrev,
      usersPrev,
      statusGroups,
      heatRows,
      supplierByType,
      regionRows,
    ] = await Promise.all([
      this.prisma.payment.aggregate({
        where: payWhere,
        _sum: { amount: true },
      }),
      this.prisma.booking.count({
        where: {
          bookingDateUtc: { gte: rangeStart, lte: rangeEnd },
        },
      }),
      this.prisma.user.count({
        where: {
          createdAtUtc: { gte: rangeStart, lte: rangeEnd },
        },
      }),
      this.prisma.booking.count({
        where: {
          bookingDateUtc: { gte: rangeStart, lte: rangeEnd },
          status: { not: BookingStatus.CANCELLED },
        },
      }),
      this.prisma.booking.count({
        where: {
          bookingDateUtc: { gte: rangeStart, lte: rangeEnd },
          status: BookingStatus.COMPLETED,
        },
      }),
      this.prisma.booking.count({
        where: { status: BookingStatus.PENDING },
      }),
      this.prisma.payment.aggregate({
        where: payWherePrev,
        _sum: { amount: true },
      }),
      this.prisma.booking.count({
        where: {
          bookingDateUtc: { gte: prevRangeStart, lte: prevRangeEnd },
        },
      }),
      this.prisma.user.count({
        where: {
          createdAtUtc: { gte: prevRangeStart, lte: prevRangeEnd },
        },
      }),
      this.prisma.booking.groupBy({
        by: ['status'],
        where: {
          bookingDateUtc: { gte: rangeStart, lte: rangeEnd },
        },
        _count: { id: true },
      }),
      this.prisma.$queryRaw<Array<{ dow: number; c: bigint }>>`
        SELECT DAYOFWEEK(bookingDateUtc) AS dow, COUNT(*) AS c
        FROM Booking
        WHERE bookingDateUtc >= ${rangeStart} AND bookingDateUtc <= ${rangeEnd}
        GROUP BY DAYOFWEEK(bookingDateUtc)
      `,
      this.prisma.supplier.groupBy({
        by: ['type'],
        _count: { id: true },
      }),
      this.prisma.booking.findMany({
        where: {
          bookingDateUtc: { gte: rangeStart, lte: rangeEnd },
        },
        select: {
          schedule: {
            select: {
              tour: {
                select: {
                  destinationLocation: {
                    select: {
                      province: {
                        select: {
                          region: { select: { name: true } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ])

    const totalRev = num(revAgg._sum.amount)
    const totalRevPrev = num(revPrevAgg._sum.amount)

    const bookingStatusBreakdown: Record<string, number> = {
      PENDING: 0,
      CONFIRMED: 0,
      CANCELLED: 0,
      COMPLETED: 0,
    }
    for (const row of statusGroups) {
      bookingStatusBreakdown[row.status] = row._count.id
    }

    const dowLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
    const heatmapCounts = [0, 0, 0, 0, 0, 0, 0]
    for (const row of heatRows) {
      const mysqlDow = Number(row.dow)
      const idx = mysqlDow === 1 ? 6 : mysqlDow - 2
      if (idx >= 0 && idx < 7) {
        heatmapCounts[idx] = Number(row.c)
      }
    }
    const heatmapWeekday = heatmapCounts.map((count, i) => ({
      label: dowLabels[i] ?? `D${i}`,
      count,
    }))

    const regionMap = new Map<string, number>()
    for (const b of regionRows) {
      const name =
        b.schedule?.tour?.destinationLocation?.province?.region?.name?.trim() ||
        'Khác'
      regionMap.set(name, (regionMap.get(name) ?? 0) + 1)
    }
    const toursByRegion = [...regionMap.entries()]
      .map(([regionName, bookingCount]) => ({ regionName, bookingCount }))
      .sort((a, b) => b.bookingCount - a.bookingCount)

    const supplierCountByType = supplierByType.map((s) => ({
      type: s.type,
      count: s._count.id,
    }))

    const completionRatePercent =
      nonCancelled > 0 ? Math.round((completed / nonCancelled) * 1000) / 10 : null

    const topRows = await this.prisma.booking.groupBy({
      by: ['tourScheduleId'],
      where: {
        bookingDateUtc: { gte: rangeStart, lte: rangeEnd },
      },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 5,
    })

    const scheduleIds = topRows.map((r) => r.tourScheduleId)
    const schedules =
      scheduleIds.length === 0
        ? []
        : await this.prisma.tourSchedule.findMany({
            where: { id: { in: scheduleIds } },
            select: {
              id: true,
              tour: { select: { id: true, name: true } },
            },
          })
    const schedMap = new Map(schedules.map((s) => [s.id, s]))

    const topTours = topRows.map((r) => {
      const s = schedMap.get(r.tourScheduleId)
      return {
        tourId: s?.tour.id ?? 0,
        tourName: s?.tour.name ?? `#${r.tourScheduleId}`,
        bookingCount: r._count.id,
      }
    })

    return {
      range: {
        startUtc: rangeStart.toISOString(),
        endUtc: rangeEnd.toISOString(),
      },
      granularity: g,
      summary: {
        totalRevenueVnd: totalRev,
        bookingCount,
        newUsersCount: newUsers,
        pendingBookingsCount: pendingSnap,
        completionRatePercent,
      },
      comparison: {
        prevRange: {
          startUtc: prevRangeStart.toISOString(),
          endUtc: prevRangeEnd.toISOString(),
        },
        revenueChangePercent: pctChange(totalRev, totalRevPrev),
        bookingChangePercent: pctChange(bookingCount, bookingPrev),
        usersChangePercent: pctChange(newUsers, usersPrev),
        totalRevenuePrevVnd: totalRevPrev,
        bookingCountPrev: bookingPrev,
        newUsersPrev: usersPrev,
      },
      revenueSeries,
      bookingStatusBreakdown,
      heatmapWeekday,
      toursByRegion,
      supplierCountByType,
      topTours,
    }
  }

  /** Báo cáo thống kê chuyên sâu cho trang /statistics */
  async getReport(q: {
    granularity: DashboardGranularity
    start?: string
    end?: string
    year?: string
    yearFrom?: string
    yearTo?: string
  }) {
    const { rangeStart, rangeEnd, revenueSeries } = await this.resolveRangeAndSeries(q)

    const [payments, bookings] = await Promise.all([
      this.prisma.payment.findMany({
        where: {
          status: PaymentStatus.SUCCESS,
          paidAtUtc: { gte: rangeStart, lte: rangeEnd },
        },
        select: {
          amount: true,
          paymentGateway: true,
          paymentMethod: true,
          bookingId: true,
          booking: {
            select: {
              schedule: {
                select: {
                  tour: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.booking.findMany({
        where: {
          bookingDateUtc: { gte: rangeStart, lte: rangeEnd },
        },
        select: {
          id: true,
          status: true,
          totalAmount: true,
          discountCode: true,
          discountAmount: true,
          numberOfPeople: true,
          passengers: {
            select: { ageCategory: true },
          },
          schedule: {
            select: {
              tour: { select: { id: true, name: true } },
            },
          },
        },
      }),
    ])

    const totalRevenueVnd = payments.reduce((s, p) => s + num(p.amount), 0)
    const totalBookings = bookings.length
    const cancelledCount = bookings.filter((b) => b.status === BookingStatus.CANCELLED).length
    const confirmedOrCompleted = bookings.filter(
      (b) => b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.COMPLETED,
    )
    const avgOrderValueVnd =
      payments.length > 0 ? Math.round(totalRevenueVnd / payments.length) : 0
    const cancellationRatePercent =
      totalBookings > 0
        ? Math.round((cancelledCount / totalBookings) * 1000) / 10
        : 0

    // Doanh thu theo phương thức thanh toán
    const gatewayMap = new Map<string, { count: number; revenueVnd: number }>()
    for (const p of payments) {
      const key = p.paymentGateway || p.paymentMethod || 'OTHER'
      const cur = gatewayMap.get(key) ?? { count: 0, revenueVnd: 0 }
      cur.count += 1
      cur.revenueVnd += num(p.amount)
      gatewayMap.set(key, cur)
    }
    const revenueByGateway = Array.from(gatewayMap.entries())
      .map(([gateway, v]) => ({ gateway, ...v }))
      .sort((a, b) => b.revenueVnd - a.revenueVnd)

    // Cơ cấu hành khách theo độ tuổi (tính trên đơn không bị hủy)
    const passengerCounts = { ADULT: 0, CHILD: 0, INFANT: 0 }
    let totalPassengers = 0
    for (const b of bookings) {
      if (b.status === BookingStatus.CANCELLED) continue
      if (b.passengers.length > 0) {
        for (const pax of b.passengers) {
          if (pax.ageCategory === 'CHILD') passengerCounts.CHILD += 1
          else if (pax.ageCategory === 'INFANT') passengerCounts.INFANT += 1
          else passengerCounts.ADULT += 1
          totalPassengers += 1
        }
      } else {
        const n = b.numberOfPeople ?? 0
        passengerCounts.ADULT += n
        totalPassengers += n
      }
    }

    // Top 10 tour theo doanh thu thực thu (từ Payment SUCCESS) + số đơn/khách
    const tourMap = new Map<
      number,
      { tourId: number; tourName: string; bookingCount: number; passengerCount: number; revenueVnd: number }
    >()
    for (const b of confirmedOrCompleted) {
      const t = b.schedule?.tour
      if (!t) continue
      const cur = tourMap.get(t.id) ?? {
        tourId: t.id,
        tourName: t.name,
        bookingCount: 0,
        passengerCount: 0,
        revenueVnd: 0,
      }
      cur.bookingCount += 1
      cur.passengerCount += b.numberOfPeople ?? 0
      tourMap.set(t.id, cur)
    }
    for (const p of payments) {
      const t = p.booking?.schedule?.tour
      if (!t) continue
      const cur = tourMap.get(t.id) ?? {
        tourId: t.id,
        tourName: t.name,
        bookingCount: 0,
        passengerCount: 0,
        revenueVnd: 0,
      }
      cur.revenueVnd += num(p.amount)
      tourMap.set(t.id, cur)
    }
    const topToursByRevenue = Array.from(tourMap.values())
      .map((t) => ({
        ...t,
        avgOrderValueVnd: t.bookingCount > 0 ? Math.round(t.revenueVnd / t.bookingCount) : 0,
      }))
      .sort((a, b) => b.revenueVnd - a.revenueVnd || b.bookingCount - a.bookingCount)
      .slice(0, 10)

    // Hiệu quả mã giảm giá
    const voucherMap = new Map<
      string,
      { code: string; usedCount: number; totalDiscountVnd: number; revenueAfterDiscountVnd: number }
    >()
    let totalDiscountGrantedVnd = 0
    for (const b of bookings) {
      if (b.status === BookingStatus.CANCELLED || !b.discountCode) continue
      const disc = num(b.discountAmount)
      totalDiscountGrantedVnd += disc
      const cur = voucherMap.get(b.discountCode) ?? {
        code: b.discountCode,
        usedCount: 0,
        totalDiscountVnd: 0,
        revenueAfterDiscountVnd: 0,
      }
      cur.usedCount += 1
      cur.totalDiscountVnd += disc
      cur.revenueAfterDiscountVnd += num(b.totalAmount)
      voucherMap.set(b.discountCode, cur)
    }
    const voucherPerformance = Array.from(voucherMap.values()).sort(
      (a, b) => b.usedCount - a.usedCount || b.totalDiscountVnd - a.totalDiscountVnd,
    )

    // Trạng thái booking
    const statusMap = new Map<string, number>()
    for (const b of bookings) {
      statusMap.set(b.status, (statusMap.get(b.status) ?? 0) + 1)
    }
    const bookingStatusBreakdown = Array.from(statusMap.entries()).map(([status, count]) => ({
      status,
      count,
    }))

    return {
      range: {
        startUtc: rangeStart.toISOString(),
        endUtc: rangeEnd.toISOString(),
      },
      granularity: q.granularity,
      kpi: {
        totalRevenueVnd,
        totalBookings,
        paidTransactionsCount: payments.length,
        avgOrderValueVnd,
        totalPassengers,
        cancelledCount,
        cancellationRatePercent,
        totalDiscountGrantedVnd,
      },
      revenueSeries,
      revenueByGateway,
      passengerBreakdown: [
        { ageType: 'ADULT', label: 'Người lớn', count: passengerCounts.ADULT },
        { ageType: 'CHILD', label: 'Trẻ em', count: passengerCounts.CHILD },
        { ageType: 'INFANT', label: 'Em bé', count: passengerCounts.INFANT },
      ],
      bookingStatusBreakdown,
      topToursByRevenue,
      voucherPerformance,
    }
  }
}
