import { BadRequestException, NotFoundException } from '@nestjs/common'
import { TourService } from './tour.service'

describe('TourService delete & guard protections', () => {
  function makeMockPrisma(opts?: {
    tourExists?: boolean
    scheduleIds?: number[]
    bookingCount?: number
    itineraryIds?: number[]
    scheduleRow?: { id: number; bookedSeats: number } | null
    itineraryRow?: { id: number } | null
    accomCount?: number
    mealCount?: number
  }) {
    const tx = {
      tourSchedule: {
        findMany: jest.fn().mockResolvedValue((opts?.scheduleIds ?? []).map((id) => ({ id }))),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      booking: {
        count: jest.fn().mockResolvedValue(opts?.bookingCount ?? 0),
      },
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
      tourSchedule: {
        findUnique: jest.fn().mockResolvedValue(
          opts?.scheduleRow === undefined
            ? { id: 10, bookedSeats: 0 }
            : opts.scheduleRow,
        ),
        delete: jest.fn().mockResolvedValue({ id: 10 }),
      },
      tourItinerary: {
        findUnique: jest.fn().mockResolvedValue(
          opts?.itineraryRow === undefined ? { id: 20 } : opts.itineraryRow,
        ),
        delete: jest.fn().mockResolvedValue({ id: 20 }),
      },
      booking: {
        count: jest.fn().mockResolvedValue(opts?.bookingCount ?? 0),
      },
      tourAccommodation: {
        count: jest.fn().mockResolvedValue(opts?.accomCount ?? 0),
      },
      tourMeal: {
        count: jest.fn().mockResolvedValue(opts?.mealCount ?? 0),
      },
      $transaction: jest.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)),
    }
    return { prisma, tx }
  }

  it('throws NotFoundException when tour does not exist', async () => {
    const { prisma } = makeMockPrisma({ tourExists: false })
    const svc = new TourService(prisma as any, {} as any)
    await expect(svc.deleteTour(999)).rejects.toThrow(NotFoundException)
  })

  it('deleteTour blocks with BadRequestException when bookings exist', async () => {
    const { prisma, tx } = makeMockPrisma({
      scheduleIds: [10],
      bookingCount: 2,
    })
    const svc = new TourService(prisma as any, {} as any)
    await expect(svc.deleteTour(60002)).rejects.toThrow(BadRequestException)
    expect(tx.tour.delete).not.toHaveBeenCalled()
  })

  it('deleteTour cleans dependent records and deletes tour when no bookings exist', async () => {
    const { prisma, tx } = makeMockPrisma({
      scheduleIds: [10],
      bookingCount: 0,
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

  it('removeSchedule blocks when bookings reference the schedule', async () => {
    const { prisma } = makeMockPrisma({
      scheduleRow: { id: 10, bookedSeats: 3 },
      bookingCount: 1,
    })
    const svc = new TourService(prisma as any, {} as any)
    await expect(svc.removeSchedule(10)).rejects.toThrow(BadRequestException)
    expect(prisma.tourSchedule.delete).not.toHaveBeenCalled()
  })

  it('removeItinerary blocks when accommodations or meals exist', async () => {
    const { prisma } = makeMockPrisma({
      itineraryRow: { id: 20 },
      accomCount: 1,
      mealCount: 0,
    })
    const svc = new TourService(prisma as any, {} as any)
    await expect(svc.removeItinerary(20)).rejects.toThrow(BadRequestException)
    expect(prisma.tourItinerary.delete).not.toHaveBeenCalled()
  })
})
