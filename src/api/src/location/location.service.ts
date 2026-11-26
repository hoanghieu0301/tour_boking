import {
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common'
import { PrismaService } from '../prisma/prima.service'

@Injectable()
export class LocationService {
    constructor(private prisma: PrismaService) { }

    // REGION
    async getRegions() {
        return this.prisma.region.findMany()
    }

    async getRegionById(id: number) {
        const region = await this.prisma.region.findUnique({
            where: { id }
        })
        if (!region) {
            throw new NotFoundException('Region not found')
        }

        return {
            id: region.id,
            name: region.name,
        }
    }

    async createRegion(data: { name?: string | null }) {
        const isExist = await this.prisma.region.findFirst({
            where: { name: data.name }
        })

        if (isExist) {
            throw new ConflictException('Region already exists')
        }

        const region = await this.prisma.region.create({
            data: {
                name: data.name,
            }
        })
        return {
            id: region.id,
            name: region.name,
        }
    }

    async updateRegion(id: number, data: { name?: string | null }) {
        const region = await this.prisma.region.update({
            where: { id },
            data: {
                name: data.name,
            }
        })
        return {
            id: region.id,
            name: region.name,
        }
    }

    async deleteRegion(id: number) {
        const isExist = await this.prisma.region.findUnique({
            where: { id }
        })

        if (!isExist) {
            throw new NotFoundException('Region not found')
        }

        await this.prisma.region.delete({
            where: { id }
        })

        return {
            message: 'Region deleted successfully'
        }
    }

    // PROVINCE
    async getProvinces() {
        return this.prisma.province.findMany()
    }

    async getProvinceById(id: number) {
        const province = await this.prisma.province.findUnique({
            where: { id }
        })

        if (!province) {
            throw new NotFoundException('Province not found')
        }

        return {
            id: province.id,
            regionId: province.regionId,
            name: province.name,
        }
    }

    async createProvince(data: { regionId: number, name: string }) {
        const isExist = await this.prisma.province.findFirst({
            where: { name: data.name }
        })

        if (isExist) {
            throw new ConflictException('Province already exists')
        }

        const province = await this.prisma.province.create({
            data: { regionId: data.regionId, name: data.name }
        })
        return {
            id: province.id,
            regionId: province.regionId,
            name: province.name,
        }
    }

    async updateProvince(id: number, data: { regionId?: number, name?: string }) {
        const province = await this.prisma.province.update({
            where: { id },
            data: { regionId: data.regionId, name: data.name }
        })
        return {
            id: province.id,
            regionId: province.regionId,
            name: province.name,
        }
    }

    async deleteProvince(id: number) {
        const isExist = await this.prisma.province.findUnique({
            where: { id }
        })

        if (!isExist) {
            throw new NotFoundException('Province not found')
        }

        await this.prisma.province.delete({
            where: { id }
        })
        return {
            message: 'Province deleted successfully'
        }
    }

    // Location
    async getLocations() {
        const locations = await this.prisma.location.findMany()
        return locations.map((location) => ({
            id: location.id,
            provinceId: location.provinceId,
            name: location.name,
            latitude: location.latitude !== null && location.latitude !== undefined ? Number(location.latitude) : null,
            longitude: location.longitude !== null && location.longitude !== undefined ? Number(location.longitude) : null,
            description: location.description,
            isActive: location.isActive,
        }))
    }

    async getLocationById(id: number) {
        const location = await this.prisma.location.findUnique({
            where: { id },
        })
        if (!location) {
            throw new NotFoundException('Location not found')
        }
        return {
            id: location.id,
            provinceId: location.provinceId,
            name: location.name,
            latitude: location.latitude !== null && location.latitude !== undefined ? Number(location.latitude) : null,
            longitude: location.longitude !== null && location.longitude !== undefined ? Number(location.longitude) : null,
            description: location.description,
            isActive: location.isActive,
        }
    }

    async createLocation(data: { provinceId: number, name: string, latitude?: number, longitude?: number, description?: string, isActive?: boolean }) {
        const isExist = await this.prisma.location.findFirst({
            where: { name: data.name }
        })

        if (isExist) {
            throw new ConflictException('Location already exists')
        }

        const location = await this.prisma.location.create({
            data: {
                provinceId: data.provinceId,
                name: data.name,
                latitude: data.latitude,
                longitude: data.longitude,
                description: data.description,
                isActive: data.isActive,
            },
        })
        return {
            id: location.id,
            provinceId: location.provinceId,
            name: location.name,
            latitude: location.latitude !== null && location.latitude !== undefined ? Number(location.latitude) : null,
            longitude: location.longitude !== null && location.longitude !== undefined ? Number(location.longitude) : null,
            description: location.description,
            isActive: location.isActive,
        }
    }

    async updateLocation(id: number, data: { provinceId?: number, name?: string | null, latitude?: number | null, longitude?: number | null, description?: string | null, isActive?: boolean | null }) {
        const location = await this.prisma.location.update({
            where: { id },
            data: {
                provinceId: data.provinceId,
                name: data.name,
                latitude: data.latitude,
                longitude: data.longitude,
                description: data.description,
                isActive: data.isActive,
            },
        })

        return {
            id: location.id,
            provinceId: location.provinceId,
            name: location.name,
            latitude: location.latitude !== null && location.latitude !== undefined ? Number(location.latitude) : null,
            longitude: location.longitude !== null && location.longitude !== undefined ? Number(location.longitude) : null,
            description: location.description,
            isActive: location.isActive,
        }
    }

    async deleteLocation(id: number) {
        const isExist = await this.prisma.location.findUnique({
            where: { id }
        })

        if (!isExist) {
            throw new NotFoundException('Location not found')
        }

        await this.prisma.location.delete({
            where: { id }
        })

        return {
            message: 'Location deleted successfully'
        }
    }

    // SUGGEST & RESOLVE PLACES (OpenStreetMap Nominatim - miễn phí)
    async suggestPlaces(query: string) {
        const q = (query ?? '').trim()
        const dbLocations = await this.prisma.location.findMany({
            include: { province: { include: { region: true } } },
        })

        const normalize = (s: string) =>
            s
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase()
                .trim()

        const qNorm = normalize(q)
        const matchedDb = dbLocations
            .filter((loc) => !qNorm || normalize(loc.name ?? '').includes(qNorm))
            .slice(0, 12)
            .map((loc) => ({
                name: loc.name ?? '',
                displayName: loc.province?.name && loc.province.name !== loc.name
                    ? `${loc.name}, ${loc.province.name}`
                    : (loc.name ?? ''),
                provinceName: loc.province?.name ?? null,
                regionName: loc.province?.region?.name ?? null,
                latitude: loc.latitude !== null && loc.latitude !== undefined ? Number(loc.latitude) : null,
                longitude: loc.longitude !== null && loc.longitude !== undefined ? Number(loc.longitude) : null,
                source: 'db' as const,
                locationId: loc.id,
            }))

        if (!q || q.length < 2) {
            return matchedDb
        }

        const externalResults: Array<{
            name: string
            displayName: string
            provinceName: string | null
            regionName: string | null
            latitude: number | null
            longitude: number | null
            source: 'db' | 'nominatim'
            locationId?: number
        }> = []

        try {
            const controller = new AbortController()
            const timer = setTimeout(() => controller.abort(), 4000)
            const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=vn&accept-language=vi&addressdetails=1&limit=8&q=${encodeURIComponent(q)}`
            const res = await fetch(url, {
                headers: {
                    'User-Agent': 'TourBookingApp/1.0 (https://tourdulich.io.vn)',
                    Accept: 'application/json',
                },
                signal: controller.signal,
            })
            clearTimeout(timer)

            if (res.ok) {
                const rows = (await res.json()) as Array<{
                    name?: string
                    display_name?: string
                    lat?: string
                    lon?: string
                    address?: {
                        city?: string
                        town?: string
                        village?: string
                        county?: string
                        state?: string
                        province?: string
                    }
                }>

                for (const row of rows) {
                    const shortName =
                        row.name?.trim() ||
                        row.display_name?.split(',')[0]?.trim() ||
                        ''
                    if (!shortName) continue

                    const provinceName =
                        row.address?.province ||
                        row.address?.state ||
                        row.address?.city ||
                        shortName

                    const existing = dbLocations.find(
                        (loc) => normalize(loc.name ?? '') === normalize(shortName),
                    )

                    externalResults.push({
                        name: shortName,
                        displayName: row.display_name || shortName,
                        provinceName,
                        regionName: this.inferRegionName(provinceName),
                        latitude: row.lat ? Number(row.lat) : null,
                        longitude: row.lon ? Number(row.lon) : null,
                        source: existing ? 'db' : 'nominatim',
                        ...(existing ? { locationId: existing.id } : {}),
                    })
                }
            }
        } catch {
            // Fallback êm sang kết quả DB nếu Nominatim timeout/mất mạng
        }

        const seen = new Set<string>()
        const merged: typeof externalResults = []
        for (const item of [...matchedDb, ...externalResults]) {
            const key = normalize(item.name)
            if (!key || seen.has(key)) continue
            seen.add(key)
            merged.push(item)
        }
        return merged.slice(0, 15)
    }

    async resolvePlace(data: {
        name: string
        provinceName?: string | null
        regionName?: string | null
        latitude?: number | null
        longitude?: number | null
        description?: string | null
    }) {
        const cleanName = data.name.trim()
        const existing = await this.prisma.location.findFirst({
            where: { name: cleanName },
        })
        if (existing) {
            if (
                (existing.latitude == null || existing.longitude == null) &&
                data.latitude != null &&
                data.longitude != null
            ) {
                const updated = await this.prisma.location.update({
                    where: { id: existing.id },
                    data: {
                        latitude: data.latitude,
                        longitude: data.longitude,
                    },
                })
                return {
                    id: updated.id,
                    provinceId: updated.provinceId,
                    name: updated.name,
                    latitude: updated.latitude !== null ? Number(updated.latitude) : null,
                    longitude: updated.longitude !== null ? Number(updated.longitude) : null,
                    description: updated.description,
                    isActive: updated.isActive,
                }
            }
            return {
                id: existing.id,
                provinceId: existing.provinceId,
                name: existing.name,
                latitude: existing.latitude !== null ? Number(existing.latitude) : null,
                longitude: existing.longitude !== null ? Number(existing.longitude) : null,
                description: existing.description,
                isActive: existing.isActive,
            }
        }

        const regionName = data.regionName?.trim() || this.inferRegionName(data.provinceName || cleanName)
        let region = await this.prisma.region.findFirst({ where: { name: regionName } })
        if (!region) {
            region = await this.prisma.region.create({ data: { name: regionName } })
        }

        const provinceName = data.provinceName?.trim() || cleanName
        let province = await this.prisma.province.findFirst({
            where: { name: provinceName, regionId: region.id },
        })
        if (!province) {
            province = await this.prisma.province.create({
                data: { regionId: region.id, name: provinceName },
            })
        }

        const created = await this.prisma.location.create({
            data: {
                provinceId: province.id,
                name: cleanName,
                latitude: data.latitude ?? null,
                longitude: data.longitude ?? null,
                description: data.description ?? `Địa điểm ${cleanName}`,
                isActive: true,
            },
        })

        return {
            id: created.id,
            provinceId: created.provinceId,
            name: created.name,
            latitude: created.latitude !== null ? Number(created.latitude) : null,
            longitude: created.longitude !== null ? Number(created.longitude) : null,
            description: created.description,
            isActive: created.isActive,
        }
    }

    private inferRegionName(placeName: string): string {
        const s = placeName
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
        const southKeywords = [
            'ho chi minh', 'sai gon', 'can tho', 'phu quoc', 'kien giang',
            'vung tau', 'ba ria', 'dong nai', 'binh duong', 'tay ninh',
            'long an', 'tien giang', 'ben tre', 'vinh long', 'an giang',
            'ca mau', 'bac lieu', 'soc trang', 'con dao', 'mui ne', 'phan thiet',
        ]
        const centralKeywords = [
            'da nang', 'hue', 'thua thien', 'hoi an', 'quang nam', 'quang binh',
            'phong nha', 'quang tri', 'quang ngai', 'binh dinh', 'quy nhon',
            'phu yen', 'nha trang', 'khanh hoa', 'ninh thuan', 'da lat', 'lam dong',
            'buon ma thuot', 'dak lak', 'gia lai', 'kon tum', 'nghe an', 'ha tinh', 'thanh hoa',
        ]
        if (southKeywords.some((k) => s.includes(k))) return 'Miền Nam'
        if (centralKeywords.some((k) => s.includes(k))) return 'Miền Trung'
        return 'Miền Bắc'
    }
}