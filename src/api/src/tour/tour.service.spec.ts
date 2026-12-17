import { BadRequestException, NotFoundException } from '@nestjs/common'
import { TourService } from './tour.service'

describe('TourService deleteTour & hardDeleteTour', () => {
  function makeMockPrisma(opts?: {
    tourExists?: boolean
    scheduleIds?: number[]
    bookingIds?: number[]
    itineraryIds?: number[]
  }) {
    const tx = {
      tourSchedule: {
        findMany: jest.fn().mockResolvedValue((opts?.scheduleIds ?? []).map((id) => ({ id }))),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      booking: {
        findMany: jest.fn().mockResolvedValue((opts?.bookingIds ?? []).map((id) => ({ id }))),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      payment: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      bookingPassenger: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      bookingStatusHistory: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      tourItinerary: {
        findMany: jest.fn().mockResolvedValue((opts?.itineraryIds ?? []).map((id) => ({ id }))),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      tourAccommodation: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      tourMeal: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      tourTransport: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      tourImage: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      tourVideo: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      tourTagMapping: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      review: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      wishlist: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      userBehavior: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      tourEmbedding: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      promoCode: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      tour: { delete: jest.fn().mockResolvedValue({ id: 60002 }) },
    }
    const prisma = {
      tour: {
        findUnique: jest.fn().mockResolvedValue(
          opts?.tourExists === false ? null : { id: 60002, name: 'Test' },
        ),
      },
      $transaction: jest.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)),
    }
    return { prisma, tx }
  }

  it('throws NotFoundException when tour does not exist', async () => {
    const { prisma } = makeMockPrisma({ tourExists: false })
    const svc = new TourService(prisma as any, {} as any)
    await expect(svc.hardDeleteTour(999)).rejects.toThrow(NotFoundException)
  })

  it('deleteTour blocks with BadRequestException when bookings exist', async () => {
    const { prisma, tx } = makeMockPrisma({
      scheduleIds: [10],
      bookingIds: [100],
    })
    const svc = new TourService(prisma as any, {} as any)
    await expect(svc.deleteTour(60002)).rejects.toThrow(BadRequestException)
    expect(tx.booking.deleteMany).not.toHaveBeenCalled()
    expect(tx.tour.delete).not.toHaveBeenCalled()
  })

  it('deleteTour cleans dependent records and deletes tour when no bookings exist', async () => {
    const { prisma, tx } = makeMockPrisma({
      scheduleIds: [10],
      bookingIds: [],
      itineraryIds: [20],
    })
    const svc = new TourService(prisma as any, {} as any)
    const res = await svc.deleteTour(60002)
    expect(res).toEqual({ message: 'Tour deleted' })
    expect(tx.tourAccommodation.deleteMany).toHaveBeenCalled()
    expect(tx.tourMeal.deleteMany).toHaveBeenCalled()
    expect(tx.tourSchedule.deleteMany).toHaveBeenCalled()
    expect(tx.tour.delete).toHaveBeenCalledWith({ where: { id: 60002 } })
  })

  it('hardDeleteTour deletes bookings, payments, schedules, itineraries, and tour', async () => {
    const { prisma, tx } = makeMockPrisma({
      scheduleIds: [10, 11],
      bookingIds: [100, 101],
      itineraryIds: [20],
    })
    const svc = new TourService(prisma as any, {} as any)
    const res = await svc.hardDeleteTour(60002)
    expect(res).toEqual({ message: 'Tour hard deleted' })
    expect(tx.payment.deleteMany).toHaveBeenCalled()
    expect(tx.bookingPassenger.deleteMany).toHaveBeenCalled()
    expect(tx.bookingStatusHistory.deleteMany).toHaveBeenCalled()
    expect(tx.booking.deleteMany).toHaveBeenCalled()
    expect(tx.tour.delete).toHaveBeenCalledWith({ where: { id: 60002 } })
  })
})
