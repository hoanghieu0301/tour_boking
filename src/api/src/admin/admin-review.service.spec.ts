import { NotFoundException } from '@nestjs/common'
import { AdminReviewService } from './admin-review.service'

describe('AdminReviewService moderation', () => {
  function makeMockPrisma(opts?: { review?: { id: number; tourId: number; isVisible: boolean } | null }) {
    const tx = {
      review: {
        update: jest.fn().mockResolvedValue({ id: 1 }),
        delete: jest.fn().mockResolvedValue({ id: 1 }),
        aggregate: jest.fn().mockResolvedValue({
          _avg: { rating: 4.75 },
          _count: { _all: 4 },
        }),
      },
      tour: {
        update: jest.fn().mockResolvedValue({ id: 10 }),
      },
    }
    const prisma = {
      review: {
        findUnique: jest.fn().mockResolvedValue(
          opts?.review === undefined
            ? { id: 1, tourId: 10, isVisible: true }
            : opts.review,
        ),
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([]),
      },
      $transaction: jest.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)),
    }
    return { prisma, tx }
  }

  it('throws NotFoundException when toggling missing review', async () => {
    const { prisma } = makeMockPrisma({ review: null })
    const svc = new AdminReviewService(prisma as any)
    await expect(svc.toggleVisibility(999)).rejects.toThrow(NotFoundException)
  })

  it('toggleVisibility hides visible review and recalculates only visible reviews', async () => {
    const { prisma, tx } = makeMockPrisma({
      review: { id: 1, tourId: 10, isVisible: true },
    })
    const svc = new AdminReviewService(prisma as any)
    const res = await svc.toggleVisibility(1)
    expect(res.isVisible).toBe(false)
    expect(tx.review.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { isVisible: false },
    })
    expect(tx.review.aggregate).toHaveBeenCalledWith({
      where: { tourId: 10, isVisible: true },
      _avg: { rating: true },
      _count: { _all: true },
    })
    expect(tx.tour.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { ratingAvg: 4.8, totalReviews: 4 },
    })
  })
})
