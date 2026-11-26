/**
 * Clear toàn bộ dữ liệu tour/địa điểm/booking/review (giữ nguyên toàn bộ User & Admin)
 * và seed mới 50 tour du lịch (chủ yếu Miền Bắc) với lịch khởi hành từ 28/11/2026 đến 28/02/2027,
 * kèm tọa độ Location chuẩn và ảnh thật của từng địa danh.
 *
 * Chạy từ thư mục gốc repo: npm run db:seed
 */
import { config } from 'dotenv'
import { resolve } from 'path'
import * as bcrypt from 'bcrypt'
import { PrismaClient, TourLine, TransportType, VehicleType } from '@prisma/client'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { getMariaDbPoolConfig } from '../src/prisma/normalize-database-url'

config({ path: resolve(process.cwd(), 'src/api/.env') })

const raw = process.env.DATABASE_URL
if (!raw) {
  throw new Error(
    'Missing DATABASE_URL. Tạo src/api/.env với DATABASE_URL hoặc export biến môi trường.',
  )
}

const dbConfig = getMariaDbPoolConfig(raw)
const prisma = new PrismaClient({
  adapter: new PrismaMariaDb(dbConfig),
})

function addDaysUtc(d: Date, days: number): Date {
  const x = new Date(d.getTime())
  x.setUTCDate(x.getUTCDate() + days)
  return x
}

/** Xóa sạch dữ liệu nghiệp vụ nhưng giữ nguyên bảng User và các bảng Auth/Preference. */
async function clearBusinessDataKeepUsers() {
  console.log('Đang xóa dữ liệu cũ (giữ nguyên toàn bộ User & Admin)...')
  await prisma.payment.deleteMany()
  await prisma.bookingStatusHistory.deleteMany()
  await prisma.bookingPassenger.deleteMany()
  await prisma.booking.deleteMany()
  await prisma.notification.deleteMany()
  await prisma.review.deleteMany()
  await prisma.wishlist.deleteMany()
  await prisma.userBehavior.deleteMany()
  await prisma.chatMessage.deleteMany()
  await prisma.chatSession.deleteMany()

  await prisma.tourAccommodation.deleteMany()
  await prisma.tourMeal.deleteMany()
  await prisma.tourItinerary.deleteMany()
  await prisma.tourTransport.deleteMany()
  await prisma.tourSchedule.deleteMany()
  await prisma.tourTagMapping.deleteMany()
  await prisma.tourImage.deleteMany()
  await prisma.tourVideo.deleteMany()
  await prisma.tourEmbedding.deleteMany()
  await prisma.promoCode.deleteMany()
  await prisma.tour.deleteMany()

  await prisma.supplier.deleteMany()
  await prisma.tourTag.deleteMany()
  await prisma.location.deleteMany()
  await prisma.province.deleteMany()
  await prisma.region.deleteMany()
  console.log('Đã clear xong dữ liệu cũ.')
}

async function ensureAdminUser() {
  const email = 'admin@example.com'
  const passwordPlain = 'Admin123!'
  const existing = await prisma.user.findUnique({ where: { email } })
  if (!existing) {
    const passwordHash = await bcrypt.hash(passwordPlain, 10)
    await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: 'Quản trị',
        lastName: 'Hệ thống',
        status: 'ACTIVE',
        role: 'ADMIN',
        emailVerified: true,
      },
    })
    console.log(`Đã tạo ADMIN: ${email} / ${passwordPlain}`)
  } else {
    await prisma.user.update({
      where: { id: existing.id },
      data: { role: 'ADMIN', status: 'ACTIVE' },
    })
    console.log(`Đã giữ nguyên tài khoản ADMIN: ${email}`)
  }
}

type PlaceDef = {
  key: string
  name: string
  province: string
  region: 'Miền Bắc' | 'Miền Trung' | 'Miền Nam'
  lat: number
  lng: number
  desc: string
}

const PLACES: PlaceDef[] = [
  { key: 'ha-noi', name: 'Hà Nội', province: 'Hà Nội', region: 'Miền Bắc', lat: 21.0285, lng: 105.8542, desc: 'Thủ đô ngàn năm văn hiến — điểm khởi hành & tham quan chính' },
  { key: 'hai-phong', name: 'Hải Phòng', province: 'Hải Phòng', region: 'Miền Bắc', lat: 20.8449, lng: 106.6881, desc: 'Thành phố Cảng — cửa ngõ vịnh Bắc Bộ' },
  { key: 'ha-long', name: 'Hạ Long', province: 'Quảng Ninh', region: 'Miền Bắc', lat: 20.9101, lng: 107.1839, desc: 'Vịnh Hạ Long — di sản thiên nhiên thế giới' },
  { key: 'cat-ba', name: 'Cát Bà', province: 'Hải Phòng', region: 'Miền Bắc', lat: 20.7278, lng: 107.0481, desc: 'Đảo Ngọc Cát Bà & Vịnh Lan Hạ' },
  { key: 'yen-tu', name: 'Yên Tử', province: 'Quảng Ninh', region: 'Miền Bắc', lat: 21.1583, lng: 106.7167, desc: 'Non thiêng Yên Tử — đất tổ Trúc Lâm' },
  { key: 'sa-pa', name: 'Sa Pa', province: 'Lào Cai', region: 'Miền Bắc', lat: 22.3364, lng: 103.8438, desc: 'Thị xã trong mây & đỉnh Fansipan' },
  { key: 'ninh-binh', name: 'Ninh Bình', province: 'Ninh Bình', region: 'Miền Bắc', lat: 20.2506, lng: 105.9745, desc: 'Quần thể danh thắng Tràng An - Tam Cốc - Bái Đính' },
  { key: 'ha-giang', name: 'Hà Giang', province: 'Hà Giang', region: 'Miền Bắc', lat: 22.8233, lng: 104.9836, desc: 'Cao nguyên đá Đồng Văn & đèo Mã Pí Lèng' },
  { key: 'cao-bang', name: 'Cao Bằng', province: 'Cao Bằng', region: 'Miền Bắc', lat: 22.6657, lng: 106.2579, desc: 'Thác Bản Giốc & Hang Pác Bó' },
  { key: 'moc-chau', name: 'Mộc Châu', province: 'Sơn La', region: 'Miền Bắc', lat: 20.8446, lng: 104.6431, desc: 'Cao nguyên Mộc Châu — đồi chè & mùa hoa Tây Bắc' },
  { key: 'mai-chau', name: 'Mai Châu', province: 'Hòa Bình', region: 'Miền Bắc', lat: 20.6606, lng: 105.0833, desc: 'Thung lũng Mai Châu — bản Lác yên bình' },
  { key: 'mu-cang-chai', name: 'Mù Cang Chải', province: 'Yên Bái', region: 'Miền Bắc', lat: 21.8528, lng: 104.0886, desc: 'Ruộng bậc thang Mù Cang Chải & đèo Khau Phạ' },
  { key: 'ba-be', name: 'Ba Bể', province: 'Bắc Kạn', region: 'Miền Bắc', lat: 22.4167, lng: 105.6167, desc: 'Vườn quốc gia & Hồ Ba Bể' },
  { key: 'tam-dao', name: 'Tam Đảo', province: 'Vĩnh Phúc', region: 'Miền Bắc', lat: 21.4567, lng: 105.6439, desc: 'Thị trấn mờ sương Tam Đảo' },
  { key: 'dien-bien', name: 'Điện Biên', province: 'Điện Biên', region: 'Miền Bắc', lat: 21.386, lng: 103.023, desc: 'Chiến trường Điện Biên Phủ & cực Tây A Pa Chải' },
  { key: 'pu-luong', name: 'Pù Luông', province: 'Thanh Hóa', region: 'Miền Trung', lat: 20.4492, lng: 105.1742, desc: 'Khu bảo tồn thiên nhiên Pù Luông' },
  { key: 'da-nang', name: 'Đà Nẵng', province: 'Đà Nẵng', region: 'Miền Trung', lat: 16.0544, lng: 108.2022, desc: 'Thành phố đáng sống — Bà Nà Hills & bán đảo Sơn Trà' },
  { key: 'hoi-an', name: 'Hội An', province: 'Quảng Nam', region: 'Miền Trung', lat: 15.8801, lng: 108.338, desc: 'Phố cổ Hội An di sản văn hóa' },
  { key: 'hue', name: 'Huế', province: 'Thừa Thiên Huế', region: 'Miền Trung', lat: 16.4637, lng: 107.5909, desc: 'Cố đô Huế & sông Hương' },
  { key: 'phu-quoc', name: 'Phú Quốc', province: 'Kiên Giang', region: 'Miền Nam', lat: 10.2899, lng: 103.984, desc: 'Đảo Ngọc Phú Quốc' },
  { key: 'nha-trang', name: 'Nha Trang', province: 'Khánh Hòa', region: 'Miền Trung', lat: 12.2388, lng: 109.1967, desc: 'Vịnh biển Nha Trang' },
  { key: 'hcm', name: 'TP. Hồ Chí Minh', province: 'TP. Hồ Chí Minh', region: 'Miền Nam', lat: 10.8231, lng: 106.6297, desc: 'Điểm khởi hành phía Nam' },
]

/** Ảnh thật của từng địa danh Việt Nam (Wikimedia Commons, đã kiểm tra < 191 ký tự) */
const PLACE_IMAGES: Record<string, [string, string]> = {
  'ha-noi': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Hoan_Kiem_Lake_-_Hanoi%2C_Vietnam_-_DSC03688.JPG/1280px-Hoan_Kiem_Lake_-_Hanoi%2C_Vietnam_-_DSC03688.JPG',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Hoan_Kiem_Lake_-_Hanoi%2C_Vietnam_-_DSC03687.JPG/1280px-Hoan_Kiem_Lake_-_Hanoi%2C_Vietnam_-_DSC03687.JPG',
  ],
  'hai-phong': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Panoramic_of_Lan_Ha_Bay.jpg/1280px-Panoramic_of_Lan_Ha_Bay.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/f/fa/Lan_Ha_Bay.JPG',
  ],
  'ha-long': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/Halong_Bay_in_Vietnam.jpg/1280px-Halong_Bay_in_Vietnam.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Ha_Long_Bay%2C_Vietnam%2C_Islands.jpg/1280px-Ha_Long_Bay%2C_Vietnam%2C_Islands.jpg',
  ],
  'cat-ba': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Panoramic_of_Lan_Ha_Bay.jpg/1280px-Panoramic_of_Lan_Ha_Bay.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/f/fa/Lan_Ha_Bay.JPG',
  ],
  'yen-tu': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/C%C3%A1p_treo_n%C3%BAi_Y%C3%AAn_T%E1%BB%AD.jpg/1280px-C%C3%A1p_treo_n%C3%BAi_Y%C3%AAn_T%E1%BB%AD.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/%C4%90%C6%B0%E1%BB%9Dng_l%C3%AAn_Y%C3%AAn_T%E1%BB%AD.jpg/1280px-%C4%90%C6%B0%E1%BB%9Dng_l%C3%AAn_Y%C3%AAn_T%E1%BB%AD.jpg',
  ],
  'sa-pa': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Vietnam_Sapa_1.jpeg/1280px-Vietnam_Sapa_1.jpeg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Rice_fields_near_Sapa%2C_Vi%C3%AAt_Nam.jpg/1280px-Rice_fields_near_Sapa%2C_Vi%C3%AAt_Nam.jpg',
  ],
  'ninh-binh': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/Tam_Coc%2C_Ninh_Binh_%2CVietnam.jpg/1280px-Tam_Coc%2C_Ninh_Binh_%2CVietnam.jpg',
    'https://commons.wikimedia.org/wiki/Special:FilePath/Trang_An_Landscape_Complex,_Ninh_Binh_Province,_Vietnam,_20240202_1456_5313.jpg?width=1200',
  ],
  'ha-giang': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/TuSan_Canyon.jpg/1280px-TuSan_Canyon.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/MaPiLeng%2CHaGiang%2CVietnam.jpg/1280px-MaPiLeng%2CHaGiang%2CVietnam.jpg',
  ],
  'cao-bang': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/Ban_Gioc_-_Detian_Falls2.jpg/1280px-Ban_Gioc_-_Detian_Falls2.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1e/Ban_Gioc_-_Detian_Falls7.jpg/1280px-Ban_Gioc_-_Detian_Falls7.jpg',
  ],
  'moc-chau': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/Nha_san_Moc_Chau.jpg/1280px-Nha_san_Moc_Chau.jpg',
    'https://commons.wikimedia.org/wiki/Special:FilePath/Th%E1%BB%8B_tr%E1%BA%A5n_M%E1%BB%99c_Ch%C3%A2u,_S%C6%A1n_La.jpg?width=1200',
  ],
  'mai-chau': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/Mu_Cang_Chai.jpg/1280px-Mu_Cang_Chai.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/Nha_san_Moc_Chau.jpg/1280px-Nha_san_Moc_Chau.jpg',
  ],
  'mu-cang-chai': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/Mu_Cang_Chai.jpg/1280px-Mu_Cang_Chai.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/b/bf/Rice_terrace.png',
  ],
  'ba-be': [
    'https://upload.wikimedia.org/wikipedia/commons/4/47/Ba_Be_Lake_6464.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/a/a0/Ba_Be_Lake_1.jpg',
  ],
  'tam-dao': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Tam_Dao_mountain_range.jpg/1280px-Tam_Dao_mountain_range.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Khu_du_l%E1%BB%8Bch_Tam_%C4%90%E1%BA%A3o.jpg/1280px-Khu_du_l%E1%BB%8Bch_Tam_%C4%90%E1%BA%A3o.jpg',
  ],
  'dien-bien': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/M%C6%B0%E1%BB%9Dng_Thanh_Valley.jpg/1280px-M%C6%B0%E1%BB%9Dng_Thanh_Valley.jpg',
    'https://commons.wikimedia.org/wiki/Special:FilePath/Landscape_on_Edge_of_Dien_Bien_Phu_-_Vietnam_(48168741986).jpg?width=1200',
  ],
  'pu-luong': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Rice_fields_near_Sapa%2C_Vi%C3%AAt_Nam.jpg/1280px-Rice_fields_near_Sapa%2C_Vi%C3%AAt_Nam.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/Mu_Cang_Chai.jpg/1280px-Mu_Cang_Chai.jpg',
  ],
  'da-nang': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/The_Golden_Bridge%2C_Ba_Na_Hills%2C_Vietnam.jpg/1280px-The_Golden_Bridge%2C_Ba_Na_Hills%2C_Vietnam.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Golden_Bridge_at_Ba_Na_Hills_20250718.jpg/1280px-Golden_Bridge_at_Ba_Na_Hills_20250718.jpg',
  ],
  'hoi-an': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/H%E1%BB%99i_An%2C_Ancient_Town%2C_2020-01_CN-01.jpg/1280px-H%E1%BB%99i_An%2C_Ancient_Town%2C_2020-01_CN-01.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d7/H%E1%BB%99i_An%2C_Ancient_Town%2C_2020-01_CN-05.jpg/1280px-H%E1%BB%99i_An%2C_Ancient_Town%2C_2020-01_CN-05.jpg',
  ],
  'hue': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Hue_Vietnam_Citadel-of-Hu%E1%BA%BF-13.jpg/1280px-Hue_Vietnam_Citadel-of-Hu%E1%BA%BF-13.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/Hue_Vietnam_Citadel-of-Hu%E1%BA%BF-14.jpg/1280px-Hue_Vietnam_Citadel-of-Hu%E1%BA%BF-14.jpg',
  ],
  'phu-quoc': [
    'https://upload.wikimedia.org/wikipedia/commons/8/8f/Phu_Quoc_Island_in_Vietnam_%287707805156%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/A_tree_in_Phu_Quoc_Island.jpg/1280px-A_tree_in_Phu_Quoc_Island.jpg',
  ],
  'nha-trang': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/08/Nha_Trang_%2C_Vietnam_-_panoramio_%2839%29.jpg/1280px-Nha_Trang_%2C_Vietnam_-_panoramio_%2839%29.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Tri_Nguyen_Aquarium%2C_Nha_Trang_Bay%2C_Vietnam_%281%29.jpg/1280px-Tri_Nguyen_Aquarium%2C_Nha_Trang_Bay%2C_Vietnam_%281%29.jpg',
  ],
}

type TourSeed = {
  slug: string
  name: string
  dep: string
  dest: string
  price: number
  days: number
  line: TourLine
  transport: TransportType
  featured: boolean
}

/** 50 tour du lịch: 45 tour Miền Bắc + 5 tour Miền Trung/Nam nổi bật, đủ 4 dòng tour */
const TOUR_SEEDS: TourSeed[] = [
  // --- Hạ Long & Quảng Ninh (8 tour) ---
  { slug: 'ha-long-du-thuyen-5-sao-2n1d', name: 'Vịnh Hạ Long - Du thuyền 5 sao ngủ đêm - Hang Sửng Sốt (2N1Đ)', dep: 'ha-noi', dest: 'ha-long', price: 4290000, days: 2, line: 'PREMIUM', transport: 'BUS', featured: true },
  { slug: 'ha-long-tuan-chau-1-ngay', name: 'Hạ Long - Đảo Titop - Hang Luồn - Chèo Kayak (1 ngày)', dep: 'ha-noi', dest: 'ha-long', price: 1190000, days: 1, line: 'ECONOMY', transport: 'BUS', featured: false },
  { slug: 'ha-long-bai-tu-long-3n2d', name: 'Vịnh Hạ Long - Vịnh Bái Tử Long - Công viên Sun World (3N2Đ)', dep: 'ha-noi', dest: 'ha-long', price: 5490000, days: 3, line: 'STANDARD', transport: 'BUS', featured: false },
  { slug: 'ha-long-yen-tu-3n2d', name: 'Hạ Long - Non thiêng Yên Tử - Chùa Ba Vàng (3N2Đ)', dep: 'ha-noi', dest: 'yen-tu', price: 4590000, days: 3, line: 'STANDARD', transport: 'BUS', featured: true },
  { slug: 'yen-tu-hanh-huong-1-ngay', name: 'Hành hương Yên Tử - Chùa Đồng - Thiền viện Trúc Lâm (1 ngày)', dep: 'ha-noi', dest: 'yen-tu', price: 990000, days: 1, line: 'GOOD_VALUE', transport: 'BUS', featured: false },
  { slug: 'ha-long-binh-lieu-3n2d', name: 'Hạ Long - Bình Liêu - Sống lưng khủng long - Cột mốc 1305 (3N2Đ)', dep: 'ha-noi', dest: 'ha-long', price: 3890000, days: 3, line: 'GOOD_VALUE', transport: 'BUS', featured: false },
  { slug: 'ha-long-tu-hai-phong-2n1d', name: 'Hải Phòng - Vịnh Hạ Long - Bảo tàng Quảng Ninh (2N1Đ)', dep: 'hai-phong', dest: 'ha-long', price: 2790000, days: 2, line: 'STANDARD', transport: 'BUS', featured: false },
  { slug: 'ha-long-bay-tu-hcm-4n3d', name: 'TP.HCM - Hà Nội - Vịnh Hạ Long - Yên Tử (4N3Đ)', dep: 'hcm', dest: 'ha-long', price: 8990000, days: 4, line: 'PREMIUM', transport: 'FLIGHT', featured: false },

  // --- Cát Bà & Hải Phòng (4 tour) ---
  { slug: 'cat-ba-vinh-lan-ha-2n1d', name: 'Đảo Ngọc Cát Bà - Vịnh Lan Hạ - Làng chài Việt Hải (2N1Đ)', dep: 'ha-noi', dest: 'cat-ba', price: 2890000, days: 2, line: 'STANDARD', transport: 'BUS', featured: true },
  { slug: 'cat-ba-du-thuyen-lan-ha-3n2d', name: 'Cát Bà Resort - Du thuyền Vịnh Lan Hạ - Vườn Quốc gia (3N2Đ)', dep: 'ha-noi', dest: 'cat-ba', price: 5190000, days: 3, line: 'PREMIUM', transport: 'MIXED', featured: false },
  { slug: 'hai-phong-food-tour-cat-ba-2n1d', name: 'Food Tour Hải Phòng - Đảo Cát Bà - Pháo đài Thần Công (2N1Đ)', dep: 'ha-noi', dest: 'cat-ba', price: 2390000, days: 2, line: 'ECONOMY', transport: 'BUS', featured: false },
  { slug: 'hai-phong-do-son-1-ngay', name: 'Khám phá Hải Phòng - Đồ Sơn - Đảo Hòn Dấu (1 ngày)', dep: 'ha-noi', dest: 'hai-phong', price: 890000, days: 1, line: 'GOOD_VALUE', transport: 'BUS', featured: false },

  // --- Sa Pa & Lào Cai (7 tour) ---
  { slug: 'sa-pa-fansipan-cat-cat-3n2d', name: 'Sa Pa - Đỉnh Fansipan - Bản Cát Cát - Cầu kính Rồng Mây (3N2Đ)', dep: 'ha-noi', dest: 'sa-pa', price: 3690000, days: 3, line: 'STANDARD', transport: 'BUS', featured: true },
  { slug: 'sa-pa-san-may-2n1d', name: 'Sa Pa cuối tuần - Bản Cát Cát - Núi Hàm Rồng (2N1Đ)', dep: 'ha-noi', dest: 'sa-pa', price: 2190000, days: 2, line: 'ECONOMY', transport: 'BUS', featured: false },
  { slug: 'sa-pa-nghi-duong-5-sao-3n2d', name: 'Sa Pa Nghỉ Dưỡng 5 Sao - Cáp treo Fansipan - Moana (3N2Đ)', dep: 'ha-noi', dest: 'sa-pa', price: 5990000, days: 3, line: 'PREMIUM', transport: 'BUS', featured: true },
  { slug: 'sa-pa-bac-ha-3n2d', name: 'Sa Pa - Chợ phiên Bắc Hà - Thung lũng Mường Hoa (3N2Đ)', dep: 'ha-noi', dest: 'sa-pa', price: 3390000, days: 3, line: 'GOOD_VALUE', transport: 'BUS', featured: false },
  { slug: 'sa-pa-y-ty-san-may-3n2d', name: 'Sa Pa - Săn mây Y Tý - Cột mốc Lũng Pô (3N2Đ)', dep: 'ha-noi', dest: 'sa-pa', price: 3990000, days: 3, line: 'STANDARD', transport: 'BUS', featured: false },
  { slug: 'sa-pa-ta-van-trekking-2n1d', name: 'Trekking Sa Pa - Lao Chải - Tả Van - Suối Mường Hoa (2N1Đ)', dep: 'ha-noi', dest: 'sa-pa', price: 2490000, days: 2, line: 'GOOD_VALUE', transport: 'BUS', featured: false },
  { slug: 'sa-pa-tu-hcm-4n3d', name: 'TP.HCM - Hà Nội - Sa Pa - Đỉnh Fansipan (4N3Đ)', dep: 'hcm', dest: 'sa-pa', price: 8490000, days: 4, line: 'PREMIUM', transport: 'FLIGHT', featured: false },

  // --- Ninh Bình (6 tour) ---
  { slug: 'ninh-binh-trang-an-bai-dinh-1-ngay', name: 'Ninh Bình - Chùa Bái Đính - Danh thắng Tràng An (1 ngày)', dep: 'ha-noi', dest: 'ninh-binh', price: 950000, days: 1, line: 'ECONOMY', transport: 'BUS', featured: true },
  { slug: 'ninh-binh-hoa-lu-tam-coc-hang-mua-1-ngay', name: 'Cố đô Hoa Lư - Tam Cốc - Đỉnh Hang Múa (1 ngày)', dep: 'ha-noi', dest: 'ninh-binh', price: 1090000, days: 1, line: 'GOOD_VALUE', transport: 'BUS', featured: false },
  { slug: 'ninh-binh-trang-an-tam-chuc-2n1d', name: 'Ninh Bình - Tràng An - Hang Múa - Chùa Tam Chúc (2N1Đ)', dep: 'ha-noi', dest: 'ninh-binh', price: 2590000, days: 2, line: 'STANDARD', transport: 'BUS', featured: false },
  { slug: 'ninh-binh-cuc-phuong-2n1d', name: 'Ninh Bình - Vườn Quốc gia Cúc Phương - Vân Long (2N1Đ)', dep: 'ha-noi', dest: 'ninh-binh', price: 2790000, days: 2, line: 'STANDARD', transport: 'BUS', featured: false },
  { slug: 'ninh-binh-resort-trang-an-3n2d', name: 'Nghỉ dưỡng Emeralda Ninh Bình - Tràng An - Bái Đính (3N2Đ)', dep: 'ha-noi', dest: 'ninh-binh', price: 5490000, days: 3, line: 'PREMIUM', transport: 'BUS', featured: false },
  { slug: 'ninh-binh-ha-long-4n3d', name: 'Liên tuyến Miền Bắc: Hà Nội - Ninh Bình - Hạ Long (4N3Đ)', dep: 'hcm', dest: 'ninh-binh', price: 7990000, days: 4, line: 'STANDARD', transport: 'FLIGHT', featured: false },

  // --- Hà Giang (6 tour) ---
  { slug: 'ha-giang-dong-van-ma-pi-leng-3n2d', name: 'Hà Giang - Cao nguyên đá Đồng Văn - Đèo Mã Pí Lèng - Sông Nho Quế (3N2Đ)', dep: 'ha-noi', dest: 'ha-giang', price: 3290000, days: 3, line: 'STANDARD', transport: 'BUS', featured: true },
  { slug: 'ha-giang-lung-cu-hoang-su-phi-4n3d', name: 'Hà Giang - Cột cờ Lũng Cú - Dinh Vua Mèo - Hoàng Su Phì (4N3Đ)', dep: 'ha-noi', dest: 'ha-giang', price: 4490000, days: 4, line: 'STANDARD', transport: 'BUS', featured: false },
  { slug: 'ha-giang-hoa-tam-giac-mach-2n1d', name: 'Hà Giang mùa hoa - Quản Bạ - Yên Minh - Phố cổ Đồng Văn (2N1Đ)', dep: 'ha-noi', dest: 'ha-giang', price: 2490000, days: 2, line: 'ECONOMY', transport: 'BUS', featured: false },
  { slug: 'ha-giang-limousine-cao-cap-3n2d', name: 'Hà Giang Limousine VIP - Du thuyền Hẻm Tu Sản - P’apiu Resort (3N2Đ)', dep: 'ha-noi', dest: 'ha-giang', price: 6290000, days: 3, line: 'PREMIUM', transport: 'BUS', featured: false },
  { slug: 'ha-giang-du-gia-4n3d', name: 'Khám phá Hà Giang - Đồng Văn - Thác Du Già (4N3Đ)', dep: 'ha-noi', dest: 'ha-giang', price: 3990000, days: 4, line: 'GOOD_VALUE', transport: 'BUS', featured: false },
  { slug: 'ha-giang-cao-bang-dong-bac-5n4d', name: 'Vòng cung Đông Bắc: Hà Giang - Mã Pí Lèng - Thác Bản Giốc (5N4Đ)', dep: 'ha-noi', dest: 'ha-giang', price: 5890000, days: 5, line: 'STANDARD', transport: 'BUS', featured: true },

  // --- Cao Bằng & Bắc Kạn (4 tour) ---
  { slug: 'cao-bang-thac-ban-gioc-pac-bo-3n2d', name: 'Cao Bằng - Thác Bản Giốc - Động Ngườm Ngao - Hang Pác Bó (3N2Đ)', dep: 'ha-noi', dest: 'cao-bang', price: 3190000, days: 3, line: 'STANDARD', transport: 'BUS', featured: true },
  { slug: 'cao-bang-mat-than-nui-2n1d', name: 'Cao Bằng - Thác Bản Giốc - Núi Mắt Thần - Hồ Thang Hen (2N1Đ)', dep: 'ha-noi', dest: 'cao-bang', price: 2390000, days: 2, line: 'ECONOMY', transport: 'BUS', featured: false },
  { slug: 'ba-be-cao-bang-3n2d', name: 'Hồ Ba Bể - Thác Bản Giốc - Động Ngườm Ngao (3N2Đ)', dep: 'ha-noi', dest: 'ba-be', price: 3390000, days: 3, line: 'GOOD_VALUE', transport: 'BUS', featured: false },
  { slug: 'ho-ba-be-tham-dong-puong-2n1d', name: 'Vườn Quốc gia Ba Bể - Động Puông - Thác Đầu Đẳng (2N1Đ)', dep: 'ha-noi', dest: 'ba-be', price: 2090000, days: 2, line: 'ECONOMY', transport: 'BUS', featured: false },

  // --- Tây Bắc: Mộc Châu, Mai Châu, Mù Cang Chải, Điện Biên, Pù Luông (7 tour) ---
  { slug: 'moc-chau-cau-kinh-bach-long-2n1d', name: 'Mộc Châu - Cầu kính Bạch Long - Đồi chè Trái Tim - Thác Dải Yếm (2N1Đ)', dep: 'ha-noi', dest: 'moc-chau', price: 2190000, days: 2, line: 'STANDARD', transport: 'BUS', featured: true },
  { slug: 'moc-chau-ta-xua-san-may-3n2d', name: 'Mộc Châu - Săn mây Tà Xùa - Sống lưng khủng long Háng Đồng (3N2Đ)', dep: 'ha-noi', dest: 'moc-chau', price: 3290000, days: 3, line: 'GOOD_VALUE', transport: 'BUS', featured: false },
  { slug: 'mai-chau-moc-chau-2n1d', name: 'Thung lũng Mai Châu - Bản Lác - Cao nguyên Mộc Châu (2N1Đ)', dep: 'ha-noi', dest: 'mai-chau', price: 1990000, days: 2, line: 'ECONOMY', transport: 'BUS', featured: false },
  { slug: 'mai-chau-hideaway-nghi-duong-2n1d', name: 'Nghỉ dưỡng Mai Châu Hideaway - Chèo Kayak Hồ Hòa Bình (2N1Đ)', dep: 'ha-noi', dest: 'mai-chau', price: 3690000, days: 2, line: 'PREMIUM', transport: 'BUS', featured: false },
  { slug: 'mu-cang-chai-tu-le-3n2d', name: 'Mù Cang Chải - Đèo Khau Phạ - Tú Lệ - Đồi Mâm Xôi (3N2Đ)', dep: 'ha-noi', dest: 'mu-cang-chai', price: 3190000, days: 3, line: 'STANDARD', transport: 'BUS', featured: false },
  { slug: 'dien-bien-pha-din-son-la-4n3d', name: 'Huyền thoại Điện Biên Phủ - Đèo Pha Đin - Sơn La - Mộc Châu (4N3Đ)', dep: 'ha-noi', dest: 'dien-bien', price: 4690000, days: 4, line: 'STANDARD', transport: 'BUS', featured: false },
  { slug: 'pu-luong-ban-don-2n1d', name: 'Pù Luông - Bản Đôn - Guồng nước Suối Chàm - Thác Hiêu (2N1Đ)', dep: 'ha-noi', dest: 'pu-luong', price: 2290000, days: 2, line: 'GOOD_VALUE', transport: 'BUS', featured: false },

  // --- Hà Nội & Tam Đảo (3 tour) ---
  { slug: 'ha-noi-city-tour-36-pho-phuong-1-ngay', name: 'Hà Nội City Tour - Lăng Bác - Văn Miếu - Hồ Hoàn Kiếm (1 ngày)', dep: 'ha-noi', dest: 'ha-noi', price: 850000, days: 1, line: 'ECONOMY', transport: 'BUS', featured: false },
  { slug: 'tam-dao-tay-thien-2n1d', name: 'Tam Đảo mờ sương - Thiền viện Trúc Lâm Tây Thiên (2N1Đ)', dep: 'ha-noi', dest: 'tam-dao', price: 1890000, days: 2, line: 'GOOD_VALUE', transport: 'BUS', featured: false },
  { slug: 'ha-noi-bat-trang-duong-lam-2n1d', name: 'Làng cổ Đường Lâm - Làng gốm Bát Tràng - Chùa Hương (2N1Đ)', dep: 'ha-noi', dest: 'ha-noi', price: 2150000, days: 2, line: 'STANDARD', transport: 'BUS', featured: false },

  // --- 5 tour Miền Trung & Miền Nam khởi hành từ Hà Nội cho đa dạng ---
  { slug: 'ha-noi-da-nang-ba-na-4n3d', name: 'Hà Nội - Đà Nẵng - Bà Nà Hills - Cầu Vàng - Sơn Trà (4N3Đ)', dep: 'ha-noi', dest: 'da-nang', price: 6790000, days: 4, line: 'STANDARD', transport: 'FLIGHT', featured: false },
  { slug: 'ha-noi-hoi-an-cu-lao-cham-3n2d', name: 'Hà Nội - Phố cổ Hội An - Rừng dừa Bảy Mẫu - Cù Lao Chàm (3N2Đ)', dep: 'ha-noi', dest: 'hoi-an', price: 5990000, days: 3, line: 'GOOD_VALUE', transport: 'FLIGHT', featured: false },
  { slug: 'ha-noi-co-do-hue-3n2d', name: 'Hà Nội - Cố đô Huế - Đại Nội - Chùa Thiên Mụ - Sông Hương (3N2Đ)', dep: 'ha-noi', dest: 'hue', price: 5690000, days: 3, line: 'STANDARD', transport: 'FLIGHT', featured: false },
  { slug: 'ha-noi-phu-quoc-4n3d', name: 'Hà Nội - Đảo Ngọc Phú Quốc - Grand World - Cáp treo Hòn Thơm (4N3Đ)', dep: 'ha-noi', dest: 'phu-quoc', price: 8290000, days: 4, line: 'PREMIUM', transport: 'FLIGHT', featured: false },
  { slug: 'ha-noi-nha-trang-vinwonders-4n3d', name: 'Hà Nội - Nha Trang - VinWonders - Vịnh San Hô (4N3Đ)', dep: 'ha-noi', dest: 'nha-trang', price: 7190000, days: 4, line: 'STANDARD', transport: 'FLIGHT', featured: false },
]

async function main() {
  await clearBusinessDataKeepUsers()
  await ensureAdminUser()

  // 1. Tạo Regions
  const regionMap = new Map<string, number>()
  for (const rName of ['Miền Bắc', 'Miền Trung', 'Miền Nam']) {
    const r = await prisma.region.create({ data: { name: rName } })
    regionMap.set(rName, r.id)
  }

  // 2. Tạo Provinces & Locations (không trùng lặp, đủ tọa độ chuẩn)
  const provinceMap = new Map<string, number>()
  const locationMap = new Map<string, number>()

  for (const p of PLACES) {
    const regionId = regionMap.get(p.region)!
    let provinceId = provinceMap.get(p.province)
    if (!provinceId) {
      const prov = await prisma.province.create({
        data: { regionId, name: p.province },
      })
      provinceId = prov.id
      provinceMap.set(p.province, provinceId)
    }

    const loc = await prisma.location.create({
      data: {
        provinceId,
        name: p.name,
        latitude: p.lat,
        longitude: p.lng,
        description: p.desc,
        isActive: true,
      },
    })
    locationMap.set(p.key, loc.id)
  }

  // 3. Tạo TourTags
  const tagNames = [
    'Miền Bắc',
    'Du thuyền',
    'Khám phá núi rừng',
    'Nghỉ dưỡng cao cấp',
    'Tâm linh - Di sản',
    'Săn mây',
    'Cuối tuần',
    'Gia đình',
    'Tết 2027',
    'Giá tốt',
  ]
  const tags: { id: number; name: string }[] = []
  for (const name of tagNames) {
    tags.push(
      await prisma.tourTag.create({
        data: { name, description: `Nhóm tour ${name}` },
      }),
    )
  }

  // 4. Tạo Suppliers mẫu
  const busSupplier = await prisma.supplier.create({
    data: {
      name: 'Nhà xe Du lịch Miền Bắc Xanh',
      type: 'TRANSPORT',
      phone: '02439998888',
      address: 'Hà Nội',
      isActive: true,
    },
  })
  const flightSupplier = await prisma.supplier.create({
    data: {
      name: 'Vietnam Airlines Partner',
      type: 'TRANSPORT',
      phone: '19001100',
      address: 'Sân bay Nội Bài, Hà Nội',
      isActive: true,
    },
  })

  // 5. Tạo 50 Tour với lịch khởi hành từ 28/11/2026 đến 28/02/2027
  const windowStart = new Date(Date.UTC(2026, 10, 28, 7, 0, 0)) // 2026-11-28
  const windowEnd = new Date(Date.UTC(2027, 1, 28, 7, 0, 0))   // 2027-02-28

  for (const [index, t] of TOUR_SEEDS.entries()) {
    const depId = locationMap.get(t.dep)
    const destId = locationMap.get(t.dest)
    if (!depId || !destId) {
      throw new Error(`Thiếu location cho tour ${t.slug}`)
    }

    const [imgMain, imgSub] = PLACE_IMAGES[t.dest] ?? PLACE_IMAGES['ha-noi']

    // Tạo 5 lịch khởi hành nằm gọn trong [2026-11-28, 2027-02-28]
    const schedules: {
      startDate: Date
      endDate: Date
      availableSeats: number
      bookedSeats: number
      priceOverride: number
      status: string
    }[] = []
    const offsetSeed = (index * 3) % 14
    for (let s = 0; s < 5; s++) {
      const startDate = addDaysUtc(windowStart, offsetSeed + s * 18)
      if (startDate > windowEnd) continue
      const seats = t.transport === 'BUS' ? 40 : 28
      schedules.push({
        startDate,
        endDate: addDaysUtc(startDate, t.days - 1),
        availableSeats: seats,
        bookedSeats: (index + s) % 6,
        priceOverride: t.price,
        status: 'OPEN',
      })
    }

    const itinerary = Array.from({ length: t.days }, (_, dIdx) => ({
      dayNumber: dIdx + 1,
      title: `Ngày ${dIdx + 1}: Hành trình khám phá ${PLACES.find((p) => p.key === t.dest)?.name ?? ''}`,
      description:
        dIdx === 0
          ? 'Đón khách tại điểm hẹn, khởi hành tham quan các điểm nổi bật theo lịch trình, ăn trưa đặc sản địa phương và nhận phòng khách sạn.'
          : dIdx === t.days - 1
            ? 'Ăn sáng, tự do tham quan mua sắm đặc sản địa phương, trả phòng và di chuyển về lại điểm khởi hành.'
            : 'Tham quan các danh thắng nổi tiếng trong ngày, trải nghiệm văn hóa bản địa và thưởng thức ẩm thực vùng miền.',
    }))

    const vehicleType: VehicleType =
      t.transport === 'FLIGHT' ? 'FLIGHT' : t.days === 1 ? 'BUS_29' : 'BUS_45'

    await prisma.tour.create({
      data: {
        departureLocationId: depId,
        destinationLocationId: destId,
        name: t.name,
        slug: t.slug,
        description: `${t.name}. Lịch khởi hành liên tục từ cuối tháng 11/2026 đến hết tháng 02/2027, phù hợp du lịch cuối năm và dịp Tết Dương lịch / Tết Nguyên đán.`,
        durationDays: t.days,
        basePrice: t.price,
        singleRoomSupplement: t.days > 1 ? Math.round(t.price * 0.2) : 0,
        maxPeople: t.transport === 'BUS' ? 40 : 28,
        tourLine: t.line,
        transportType: t.transport,
        thumbnailUrl: imgMain,
        ratingAvg: Number((4.3 + (index % 7) * 0.1).toFixed(1)),
        totalReviews: 18 + index * 5,
        isActive: true,
        isFeatured: t.featured,
        inclusions:
          'Xe du lịch / vé máy bay khứ hồi, khách sạn tiêu chuẩn theo dòng tour, các bữa ăn theo chương trình, vé tham quan và bảo hiểm du lịch.',
        exclusions: 'Chi phí cá nhân, đồ uống ngoài thực đơn và phụ thu phòng đơn.',
        cancellationPolicy:
          'Hủy trước 7 ngày hoàn 80%; trước 3–6 ngày hoàn 50%; trong vòng 48 giờ không hoàn tiền.',
        itineraries: { create: itinerary },
        schedules: { create: schedules },
        images: {
          create: [
            { imageUrl: imgMain, isThumbnail: true },
            { imageUrl: imgSub, isThumbnail: false },
          ],
        },
        transports: {
          create: [
            {
              supplierId: t.transport === 'FLIGHT' ? flightSupplier.id : busSupplier.id,
              legOrder: 1,
              vehicleType,
              departurePoint: PLACES.find((p) => p.key === t.dep)?.name ?? 'Hà Nội',
              arrivalPoint: PLACES.find((p) => p.key === t.dest)?.name ?? 'Điểm đến',
              estimatedHours: t.transport === 'FLIGHT' ? 2 : t.days >= 3 ? 6 : 3,
            },
          ],
        },
        tags: {
          create: [
            { tagId: tags[index % 5].id },
            { tagId: tags[5 + (index % 5)].id },
          ],
        },
      },
    })
  }

  // 6. Tạo PromoCodes
  await prisma.promoCode.createMany({
    data: [
      { code: 'GIAM10', percentOff: 10, maxDiscountAmount: 5000000, isActive: true, tourId: null },
      { code: 'MIENBAC15', percentOff: 15, maxDiscountAmount: 3000000, isActive: true, tourId: null },
      { code: 'TET2027', percentOff: 12, maxDiscountAmount: 4000000, isActive: true, tourId: null },
    ],
  })

  console.log(`Hoàn tất! Đã tạo ${PLACES.length} địa điểm có tọa độ chuẩn và ${TOUR_SEEDS.length} tour mới (lịch khởi hành 28/11/2026 - 28/02/2027).`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
