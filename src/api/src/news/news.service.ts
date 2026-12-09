import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prima.service'

function toSlug(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export type NewsPayload = {
  title: string
  slug?: string | null
  summary?: string | null
  content: string
  thumbnailUrl?: string | null
  category?: string | null
  isPublished?: boolean
}

@Injectable()
export class NewsService {
  constructor(private readonly prisma: PrismaService) {}

  private mapRow(row: {
    id: number
    title: string
    slug: string
    summary: string | null
    content: string
    thumbnailUrl: string | null
    category: string | null
    isPublished: boolean
    publishedAtUtc: Date | null
    createdAtUtc: Date
    updatedAtUtc: Date
  }) {
    return {
      id: row.id,
      title: row.title,
      slug: row.slug,
      summary: row.summary,
      content: row.content,
      thumbnailUrl: row.thumbnailUrl,
      category: row.category,
      isPublished: row.isPublished,
      publishedAtUtc: row.publishedAtUtc ? row.publishedAtUtc.toISOString() : null,
      createdAtUtc: row.createdAtUtc.toISOString(),
      updatedAtUtc: row.updatedAtUtc.toISOString(),
    }
  }

  async listPublic(query: {
    page?: number
    pageSize?: number
    category?: string
    search?: string
  }) {
    const page = Math.max(1, Number(query.page) || 1)
    const pageSize = Math.min(50, Math.max(1, Number(query.pageSize) || 12))
    const skip = (page - 1) * pageSize

    const where: Prisma.NewsArticleWhereInput = { isPublished: true }
    if (query.category?.trim()) {
      where.category = query.category.trim()
    }
    if (query.search?.trim()) {
      const q = query.search.trim()
      where.OR = [
        { title: { contains: q } },
        { summary: { contains: q } },
      ]
    }

    const [total, items] = await Promise.all([
      this.prisma.newsArticle.count({ where }),
      this.prisma.newsArticle.findMany({
        where,
        orderBy: [{ publishedAtUtc: 'desc' }, { id: 'desc' }],
        skip,
        take: pageSize,
      }),
    ])

    return {
      items: items.map((r) => this.mapRow(r)),
      total,
      page,
      pageSize,
    }
  }

  async getPublicBySlugOrId(slugOrId: string) {
    const isId = /^\d+$/.test(slugOrId)
    const row = await this.prisma.newsArticle.findFirst({
      where: {
        isPublished: true,
        ...(isId ? { id: Number(slugOrId) } : { slug: slugOrId }),
      },
    })
    if (!row) throw new NotFoundException('Không tìm thấy bài viết')
    return this.mapRow(row)
  }

  async listAdmin(query: {
    page?: number
    pageSize?: number
    isPublished?: string
    search?: string
  }) {
    const page = Math.max(1, Number(query.page) || 1)
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 10))
    const skip = (page - 1) * pageSize

    const where: Prisma.NewsArticleWhereInput = {}
    if (query.isPublished === 'true') where.isPublished = true
    else if (query.isPublished === 'false') where.isPublished = false

    if (query.search?.trim()) {
      const q = query.search.trim()
      where.OR = [
        { title: { contains: q } },
        { category: { contains: q } },
      ]
    }

    const [total, items] = await Promise.all([
      this.prisma.newsArticle.count({ where }),
      this.prisma.newsArticle.findMany({
        where,
        orderBy: [{ createdAtUtc: 'desc' }, { id: 'desc' }],
        skip,
        take: pageSize,
      }),
    ])

    return {
      items: items.map((r) => this.mapRow(r)),
      total,
      page,
      pageSize,
    }
  }

  async create(body: NewsPayload) {
    const title = body.title?.trim()
    const content = body.content?.trim()
    if (!title) throw new BadRequestException('Vui lòng nhập tiêu đề bài viết')
    if (!content) throw new BadRequestException('Vui lòng nhập nội dung bài viết')

    let slug = toSlug(body.slug?.trim() || title)
    if (!slug) slug = `tin-tuc-${Date.now()}`

    const existingSlug = await this.prisma.newsArticle.findUnique({
      where: { slug },
      select: { id: true },
    })
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`
    }

    const isPublished = body.isPublished ?? true
    const created = await this.prisma.newsArticle.create({
      data: {
        title,
        slug,
        summary: body.summary?.trim() || null,
        content,
        thumbnailUrl: body.thumbnailUrl?.trim() || null,
        category: body.category?.trim() || 'Cẩm nang du lịch',
        isPublished,
        publishedAtUtc: isPublished ? new Date() : null,
      },
    })

    return this.mapRow(created)
  }

  async update(id: number, body: Partial<NewsPayload>) {
    const current = await this.prisma.newsArticle.findUnique({ where: { id } })
    if (!current) throw new NotFoundException('Không tìm thấy bài viết')

    let nextSlug: string | undefined
    if (body.slug !== undefined && body.slug?.trim()) {
      nextSlug = toSlug(body.slug.trim())
      const conflict = await this.prisma.newsArticle.findFirst({
        where: { slug: nextSlug, id: { not: id } },
        select: { id: true },
      })
      if (conflict) {
        throw new ConflictException('Slug bài viết đã tồn tại')
      }
    }

    const nextPublished =
      body.isPublished !== undefined ? body.isPublished : current.isPublished

    const updated = await this.prisma.newsArticle.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: body.title.trim() } : {}),
        ...(nextSlug ? { slug: nextSlug } : {}),
        ...(body.summary !== undefined
          ? { summary: body.summary?.trim() || null }
          : {}),
        ...(body.content !== undefined ? { content: body.content.trim() } : {}),
        ...(body.thumbnailUrl !== undefined
          ? { thumbnailUrl: body.thumbnailUrl?.trim() || null }
          : {}),
        ...(body.category !== undefined
          ? { category: body.category?.trim() || null }
          : {}),
        ...(body.isPublished !== undefined
          ? {
              isPublished: nextPublished,
              publishedAtUtc:
                nextPublished && !current.publishedAtUtc
                  ? new Date()
                  : current.publishedAtUtc,
            }
          : {}),
      },
    })

    return this.mapRow(updated)
  }

  async togglePublish(id: number) {
    const current = await this.prisma.newsArticle.findUnique({ where: { id } })
    if (!current) throw new NotFoundException('Không tìm thấy bài viết')

    const next = !current.isPublished
    const updated = await this.prisma.newsArticle.update({
      where: { id },
      data: {
        isPublished: next,
        publishedAtUtc: next && !current.publishedAtUtc ? new Date() : current.publishedAtUtc,
      },
    })
    return this.mapRow(updated)
  }

  async remove(id: number) {
    const current = await this.prisma.newsArticle.findUnique({ where: { id } })
    if (!current) throw new NotFoundException('Không tìm thấy bài viết')
    await this.prisma.newsArticle.delete({ where: { id } })
    return { message: 'Đã xóa bài viết' }
  }
}
