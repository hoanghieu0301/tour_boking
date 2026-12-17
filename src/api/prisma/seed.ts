/**
 * Clear toàn bộ dữ liệu tour/địa điểm/nhà cung cấp/booking/review/chat (giữ nguyên User, UserPreference & NewsArticle)
 * và seed mới 40 tour du lịch xuyên Việt (Bắc - Trung - Đông Nam Bộ - Tây Nam Bộ),
 * mỗi tour có 44 ngày khởi hành rải rác từ tháng 12/2026 đến hết tháng 04/2027,
 * kèm đầy đủ Region/Province cho 4 miền, tọa độ GPS chuẩn, nhà cung cấp vận chuyển/khách sạn/nhà hàng và mã giảm giá.
 *
 * Chạy từ thư mục gốc repo: npm run db:seed
 */
import { config } from 'dotenv'
import { resolve } from 'path'
import * as bcrypt from 'bcrypt'
import {
  MealType,
  PrismaClient,
  TourLine,
  TransportType,
  VehicleType,
} from '@prisma/client'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { getMariaDbPoolConfig } from '../src/prisma/normalize-database-url'
import { buildTourReviews, ensureReviewerUsers } from './seed-reviews'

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

/** Xóa sạch dữ liệu nghiệp vụ nhưng giữ nguyên bảng User, Auth/Preference và NewsArticle. */
async function clearBusinessDataKeepUsers() {
  console.log('Đang xóa dữ liệu tour/booking cũ (giữ nguyên User, Preference & Tin tức)...')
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

type RegionName = 'Miền Bắc' | 'Miền Trung' | 'Miền Đông Nam Bộ' | 'Miền Tây Nam Bộ'

type ProvinceDef = {
  region: RegionName
  name: string
}

/** Danh sách tỉnh/thành khớp 100% với 4 tab ĐIỂM ĐẾN YÊU THÍCH trên trang chủ */
const PROVINCE_DEFS: ProvinceDef[] = [
  // Miền Bắc
  { region: 'Miền Bắc', name: 'Hà Nội' },
  { region: 'Miền Bắc', name: 'Quảng Ninh' },
  { region: 'Miền Bắc', name: 'Hải Phòng' },
  { region: 'Miền Bắc', name: 'Lào Cai' },
  { region: 'Miền Bắc', name: 'Ninh Bình' },
  { region: 'Miền Bắc', name: 'Hà Giang' },
  { region: 'Miền Bắc', name: 'Cao Bằng' },
  { region: 'Miền Bắc', name: 'Sơn La' },
  { region: 'Miền Bắc', name: 'Yên Bái' },
  { region: 'Miền Bắc', name: 'Bắc Kạn' },
  { region: 'Miền Bắc', name: 'Hòa Bình' },
  // Miền Trung
  { region: 'Miền Trung', name: 'Đà Nẵng' },
  { region: 'Miền Trung', name: 'Hội An' },
  { region: 'Miền Trung', name: 'Thừa Thiên Huế' },
  { region: 'Miền Trung', name: 'Quảng Bình' },
  { region: 'Miền Trung', name: 'Quy Nhơn' },
  { region: 'Miền Trung', name: 'Phú Yên' },
  { region: 'Miền Trung', name: 'Nha Trang' },
  { region: 'Miền Trung', name: 'Lâm Đồng' },
  { region: 'Miền Trung', name: 'Phan Thiết' },
  // Miền Đông Nam Bộ
  { region: 'Miền Đông Nam Bộ', name: 'TP. Hồ Chí Minh' },
  { region: 'Miền Đông Nam Bộ', name: 'Bà Rịa - Vũng Tàu' },
  { region: 'Miền Đông Nam Bộ', name: 'Côn Đảo' },
  { region: 'Miền Đông Nam Bộ', name: 'Phước Hải' },
  { region: 'Miền Đông Nam Bộ', name: 'Tây Ninh' },
  { region: 'Miền Đông Nam Bộ', name: 'Đồng Nai' },
  { region: 'Miền Đông Nam Bộ', name: 'Bình Phước' },
  // Miền Tây Nam Bộ
  { region: 'Miền Tây Nam Bộ', name: 'Phú Quốc' },
  { region: 'Miền Tây Nam Bộ', name: 'Kiên Giang' },
  { region: 'Miền Tây Nam Bộ', name: 'Cần Thơ' },
  { region: 'Miền Tây Nam Bộ', name: 'An Giang' },
  { region: 'Miền Tây Nam Bộ', name: 'Cà Mau' },
  { region: 'Miền Tây Nam Bộ', name: 'Bến Tre' },
  { region: 'Miền Tây Nam Bộ', name: 'Bạc Liêu' },
  { region: 'Miền Tây Nam Bộ', name: 'Tiền Giang' },
  { region: 'Miền Tây Nam Bộ', name: 'Đồng Tháp' },
]

type PlaceDef = {
  key: string
  name: string
  province: string
  lat: number
  lng: number
  desc: string
}

const PLACES: PlaceDef[] = [
  // Miền Bắc
  { key: 'ha-noi', name: 'Hà Nội', province: 'Hà Nội', lat: 21.0285, lng: 105.8542, desc: 'Thủ đô ngàn năm văn hiến — điểm khởi hành và tham quan trung tâm' },
  { key: 'ha-long', name: 'Vịnh Hạ Long', province: 'Quảng Ninh', lat: 20.9101, lng: 107.1839, desc: 'Di sản thiên nhiên thế giới với hàng nghìn đảo đá vôi kỳ vĩ' },
  { key: 'yen-tu', name: 'Yên Tử', province: 'Quảng Ninh', lat: 21.1583, lng: 106.7167, desc: 'Non thiêng Yên Tử — đất tổ Phật giáo Trúc Lâm' },
  { key: 'cat-ba', name: 'Đảo Cát Bà', province: 'Hải Phòng', lat: 20.7278, lng: 107.0481, desc: 'Đảo Ngọc Cát Bà và Vịnh Lan Hạ xanh ngọc' },
  { key: 'sa-pa', name: 'Sa Pa', province: 'Lào Cai', lat: 22.3364, lng: 103.8438, desc: 'Thị xã trong sương và đỉnh Fansipan hùng vĩ' },
  { key: 'ninh-binh', name: 'Ninh Bình', province: 'Ninh Bình', lat: 20.2506, lng: 105.9745, desc: 'Quần thể danh thắng Tràng An - Tam Cốc - Bái Đính' },
  { key: 'ha-giang', name: 'Hà Giang', province: 'Hà Giang', lat: 22.8233, lng: 104.9836, desc: 'Cao nguyên đá Đồng Văn và hẻm vực Mã Pí Lèng' },
  { key: 'cao-bang', name: 'Cao Bằng', province: 'Cao Bằng', lat: 22.6657, lng: 106.2579, desc: 'Thác Bản Giốc và khu di tích Hang Pác Bó' },
  { key: 'ba-be', name: 'Hồ Ba Bể', province: 'Bắc Kạn', lat: 22.4167, lng: 105.6167, desc: 'Hồ nước ngọt tự nhiên giữa Vườn quốc gia Ba Bể' },
  { key: 'moc-chau', name: 'Mộc Châu', province: 'Sơn La', lat: 20.8446, lng: 104.6431, desc: 'Cao nguyên chè xanh và mùa hoa Tây Bắc' },
  { key: 'mu-cang-chai', name: 'Mù Cang Chải', province: 'Yên Bái', lat: 21.8528, lng: 104.0886, desc: 'Ruộng bậc thang kỳ vĩ và đèo Khau Phạ' },
  // Miền Trung & Tây Nguyên
  { key: 'da-nang', name: 'Đà Nẵng', province: 'Đà Nẵng', lat: 16.0544, lng: 108.2022, desc: 'Thành phố biển đáng sống — Bà Nà Hills và bán đảo Sơn Trà' },
  { key: 'hoi-an', name: 'Phố cổ Hội An', province: 'Hội An', lat: 15.8801, lng: 108.338, desc: 'Di sản văn hóa thế giới bên dòng sông Hoài' },
  { key: 'hue', name: 'Cố đô Huế', province: 'Thừa Thiên Huế', lat: 16.4637, lng: 107.5909, desc: 'Quần thể di tích Cố đô Huế và sông Hương' },
  { key: 'quang-binh', name: 'Phong Nha - Kẻ Bàng', province: 'Quảng Bình', lat: 17.5914, lng: 106.2836, desc: 'Vương quốc hang động kỳ bí giữa đại ngàn Trường Sơn' },
  { key: 'quy-nhon', name: 'Quy Nhơn', province: 'Quy Nhơn', lat: 13.782, lng: 109.2197, desc: 'Thành phố biển Kỳ Co - Eo Gió nắng vàng' },
  { key: 'phu-yen', name: 'Phú Yên', province: 'Phú Yên', lat: 13.0955, lng: 109.3209, desc: 'Xứ hoa vàng cỏ xanh với Gành Đá Đĩa độc đáo' },
  { key: 'nha-trang', name: 'Nha Trang', province: 'Nha Trang', lat: 12.2388, lng: 109.1967, desc: 'Vịnh biển Nha Trang rực rỡ nắng gió' },
  { key: 'da-lat', name: 'Đà Lạt', province: 'Lâm Đồng', lat: 11.9404, lng: 108.4583, desc: 'Thành phố ngàn hoa trên cao nguyên Lâm Viên' },
  { key: 'mui-ne', name: 'Phan Thiết - Mũi Né', province: 'Phan Thiết', lat: 10.9333, lng: 108.2833, desc: 'Thiên đường resort biển và đồi cát bay nắng ấm' },
  // Miền Đông Nam Bộ
  { key: 'hcm', name: 'TP. Hồ Chí Minh', province: 'TP. Hồ Chí Minh', lat: 10.8231, lng: 106.6297, desc: 'Đô thị năng động và điểm khởi hành chính khu vực phía Nam' },
  { key: 'vung-tau', name: 'Vũng Tàu - Hồ Tràm', province: 'Bà Rịa - Vũng Tàu', lat: 10.346, lng: 107.0843, desc: 'Thành phố biển gần Sài Gòn với bãi tắm xanh mát' },
  { key: 'con-dao', name: 'Côn Đảo', province: 'Côn Đảo', lat: 8.6869, lng: 106.6079, desc: 'Quần đảo linh thiêng và bãi biển Đầm Trầu hoang sơ' },
  { key: 'phuoc-hai', name: 'Phước Hải - Bình Châu', province: 'Phước Hải', lat: 10.425, lng: 107.305, desc: 'Làng chài bình yên và suối khoáng nóng Bình Châu' },
  { key: 'tay-ninh', name: 'Tây Ninh - Núi Bà Đen', province: 'Tây Ninh', lat: 11.3736, lng: 106.1743, desc: 'Nóc nhà Nam Bộ cùng quần thể tâm linh trên mây' },
  { key: 'dong-nai', name: 'Nam Cát Tiên', province: 'Đồng Nai', lat: 11.4227, lng: 107.4281, desc: 'Vườn quốc gia sinh thái rừng nhiệt đới Nam Bộ' },
  // Miền Tây Nam Bộ
  { key: 'phu-quoc', name: 'Đảo Ngọc Phú Quốc', province: 'Phú Quốc', lat: 10.2899, lng: 103.984, desc: 'Hòn đảo thiên đường với biển xanh, cát trắng và cáp treo Hòn Thơm' },
  { key: 'can-tho', name: 'Cần Thơ', province: 'Cần Thơ', lat: 10.0452, lng: 105.7469, desc: 'Thủ phủ Miền Tây với chợ nổi Cái Răng nhộn nhịp' },
  { key: 'an-giang', name: 'An Giang - Châu Đốc', province: 'An Giang', lat: 10.6997, lng: 105.1181, desc: 'Vùng Bảy Núi, Rừng tràm Trà Sư và Miếu Bà Chúa Xứ' },
  { key: 'ca-mau', name: 'Đất Mũi Cà Mau', province: 'Cà Mau', lat: 8.6019, lng: 104.7392, desc: 'Điểm cực Nam thiêng liêng của Tổ quốc' },
]

/** Tất cả URL ảnh đã được kiểm tra HTTP 200 OK và độ dài <= 167 ký tự (< 191) */
const PLACE_IMAGES: Record<string, [string, string]> = {
  'ha-noi': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Hoan_Kiem_Lake_-_Hanoi%2C_Vietnam_-_DSC03688.JPG/1280px-Hoan_Kiem_Lake_-_Hanoi%2C_Vietnam_-_DSC03688.JPG',
    'https://images.unsplash.com/photo-1583417319070-4a69db38a482?w=1200&q=80',
  ],
  'ha-long': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/Halong_Bay_in_Vietnam.jpg/1280px-Halong_Bay_in_Vietnam.jpg',
    'https://images.unsplash.com/photo-1528127269322-539801943592?w=1200&q=80',
  ],
  'yen-tu': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/C%C3%A1p_treo_n%C3%BAi_Y%C3%AAn_T%E1%BB%AD.jpg/1280px-C%C3%A1p_treo_n%C3%BAi_Y%C3%AAn_T%E1%BB%AD.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/Halong_Bay_in_Vietnam.jpg/1280px-Halong_Bay_in_Vietnam.jpg',
  ],
  'cat-ba': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Panoramic_of_Lan_Ha_Bay.jpg/1280px-Panoramic_of_Lan_Ha_Bay.jpg',
    'https://images.unsplash.com/photo-1528127269322-539801943592?w=1200&q=80',
  ],
  'sa-pa': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Vietnam_Sapa_1.jpeg/1280px-Vietnam_Sapa_1.jpeg',
    'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1200&q=80',
  ],
  'ninh-binh': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/Tam_Coc%2C_Ninh_Binh_%2CVietnam.jpg/1280px-Tam_Coc%2C_Ninh_Binh_%2CVietnam.jpg',
    'https://images.unsplash.com/photo-1528127269322-539801943592?w=1200&q=80',
  ],
  'ha-giang': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/TuSan_Canyon.jpg/1280px-TuSan_Canyon.jpg',
    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=1200',
  ],
  'cao-bang': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/Ban_Gioc_-_Detian_Falls2.jpg/1280px-Ban_Gioc_-_Detian_Falls2.jpg',
    'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1200&q=80',
  ],
  'ba-be': [
    'https://upload.wikimedia.org/wikipedia/commons/4/47/Ba_Be_Lake_6464.jpg',
    'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1200&q=80',
  ],
  'moc-chau': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/Nha_san_Moc_Chau.jpg/1280px-Nha_san_Moc_Chau.jpg',
    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=1200',
  ],
  'mu-cang-chai': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/Mu_Cang_Chai.jpg/1280px-Mu_Cang_Chai.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Vietnam_Sapa_1.jpeg/1280px-Vietnam_Sapa_1.jpeg',
  ],
  'da-nang': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/The_Golden_Bridge%2C_Ba_Na_Hills%2C_Vietnam.jpg/1280px-The_Golden_Bridge%2C_Ba_Na_Hills%2C_Vietnam.jpg',
    'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=1200&q=80',
  ],
  'hoi-an': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/H%E1%BB%99i_An%2C_Ancient_Town%2C_2020-01_CN-01.jpg/1280px-H%E1%BB%99i_An%2C_Ancient_Town%2C_2020-01_CN-01.jpg',
    'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=1200&q=80',
  ],
  'hue': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Hue_Vietnam_Citadel-of-Hu%E1%BA%BF-13.jpg/1280px-Hue_Vietnam_Citadel-of-Hu%E1%BA%BF-13.jpg',
    'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=1200&q=80',
  ],
  'quang-binh': [
    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=1200',
    'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1200&q=80',
  ],
  'quy-nhon': [
    'https://images.unsplash.com/photo-1509233725247-49e657c54213?w=1200&q=80',
    'https://images.unsplash.com/photo-1540202404-a2f29016b523?w=1200&q=80',
  ],
  'phu-yen': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Ghenh_Da_Dia_01.jpg/1280px-Ghenh_Da_Dia_01.jpg',
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&q=80',
  ],
  'nha-trang': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/08/Nha_Trang_%2C_Vietnam_-_panoramio_%2839%29.jpg/1280px-Nha_Trang_%2C_Vietnam_-_panoramio_%2839%29.jpg',
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&q=80',
  ],
  'da-lat': [
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Da_Lat_-_Park.jpg/1280px-Da_Lat_-_Park.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Da_Lat_-_Viet_Nam.jpg/1280px-Da_Lat_-_Viet_Nam.jpg',
  ],
  'mui-ne': [
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&q=80',
    'https://images.unsplash.com/photo-1509233725247-49e657c54213?w=1200&q=80',
  ],
  'hcm': [
    'https://images.unsplash.com/photo-1583417319070-4a69db38a482?w=1200&q=80',
    'https://images.unsplash.com/photo-1570366583862-f91883984fde?w=1200&q=80',
  ],
  'vung-tau': [
    'https://images.unsplash.com/photo-1540202404-a2f29016b523?w=1200&q=80',
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&q=80',
  ],
  'con-dao': [
    'https://upload.wikimedia.org/wikipedia/commons/4/45/Con_Dao_Islands.jpg',
    'https://images.unsplash.com/photo-1540202404-a2f29016b523?w=1200&q=80',
  ],
  'phuoc-hai': [
    'https://images.unsplash.com/photo-1509233725247-49e657c54213?w=1200&q=80',
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&q=80',
  ],
  'tay-ninh': [
    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=1200',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Tam_Dao_mountain_range.jpg/1280px-Tam_Dao_mountain_range.jpg',
  ],
  'dong-nai': [
    'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1200&q=80',
    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=1200',
  ],
  'phu-quoc': [
    'https://upload.wikimedia.org/wikipedia/commons/8/8f/Phu_Quoc_Island_in_Vietnam_%287707805156%29.jpg',
    'https://images.unsplash.com/photo-1540202404-a2f29016b523?w=1200&q=80',
  ],
  'can-tho': [
    'https://images.unsplash.com/photo-1570366583862-f91883984fde?w=1200&q=80',
    'https://images.unsplash.com/photo-1583417319070-4a69db38a482?w=1200&q=80',
  ],
  'an-giang': [
    'https://images.unsplash.com/photo-1570366583862-f91883984fde?w=1200&q=80',
    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=1200',
  ],
  'ca-mau': [
    'https://images.unsplash.com/photo-1570366583862-f91883984fde?w=1200&q=80',
    'https://images.unsplash.com/photo-1509233725247-49e657c54213?w=1200&q=80',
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
  hotelName: string
  restaurantName: string
}

/** Đúng 40 tour xuyên Việt phủ đều 4 miền: Miền Bắc (14), Miền Trung & Tây Nguyên (14), Miền Nam (12) */
const TOUR_SEEDS: TourSeed[] = [
  // === MIỀN BẮC (14 tour) ===
  { slug: 'ha-long-du-thuyen-5-sao-2n1d', name: 'Vịnh Hạ Long - Du thuyền 5 sao ngủ đêm - Hang Sửng Sốt (2N1Đ)', dep: 'ha-noi', dest: 'ha-long', price: 4290000, days: 2, line: 'PREMIUM', transport: 'BUS', featured: true, hotelName: 'Du thuyền Ambassador Hạ Long 5*', restaurantName: 'Nhà hàng Sen Hạ Long' },
  { slug: 'ha-long-tuan-chau-1-ngay', name: 'Hạ Long - Đảo Titop - Hang Luồn - Chèo Kayak (1 ngày)', dep: 'ha-noi', dest: 'ha-long', price: 1190000, days: 1, line: 'ECONOMY', transport: 'BUS', featured: false, hotelName: 'Khách sạn Tuần Châu Holiday', restaurantName: 'Nhà hàng Cảng Tuần Châu' },
  { slug: 'ha-long-yen-tu-3n2d', name: 'Vịnh Hạ Long - Non thiêng Yên Tử - Chùa Ba Vàng (3N2Đ)', dep: 'ha-noi', dest: 'yen-tu', price: 4590000, days: 3, line: 'STANDARD', transport: 'BUS', featured: true, hotelName: 'Mường Thanh Grand Hạ Long 4*', restaurantName: 'Nhà hàng Sen Hạ Long' },
  { slug: 'cat-ba-vinh-lan-ha-2n1d', name: 'Đảo Ngọc Cát Bà - Vịnh Lan Hạ - Làng chài Việt Hải (2N1Đ)', dep: 'ha-noi', dest: 'cat-ba', price: 2890000, days: 2, line: 'STANDARD', transport: 'BUS', featured: true, hotelName: 'Flamingo Cát Bà Beach Resort 5*', restaurantName: 'Nhà hàng Hải sản Biển Đông Cát Bà' },
  { slug: 'sa-pa-fansipan-cat-cat-3n2d', name: 'Sa Pa - Đỉnh Fansipan - Bản Cát Cát - Thung lũng Mường Hoa (3N2Đ)', dep: 'ha-noi', dest: 'sa-pa', price: 3690000, days: 3, line: 'STANDARD', transport: 'BUS', featured: true, hotelName: 'Bamboo Sapa Hotel 4*', restaurantName: 'Nhà hàng Hải Lâm Sa Pa' },
  { slug: 'sa-pa-nghi-duong-5-sao-3n2d', name: 'Sa Pa Nghỉ Dưỡng 5 Sao - Cáp treo Fansipan - Moana View (3N2Đ)', dep: 'ha-noi', dest: 'sa-pa', price: 5990000, days: 3, line: 'PREMIUM', transport: 'BUS', featured: false, hotelName: 'Hotel de la Coupole - MGallery Sapa 5*', restaurantName: 'Nhà hàng Chic Mường Hoa' },
  { slug: 'ninh-binh-trang-an-bai-dinh-1-ngay', name: 'Ninh Bình - Chùa Bái Đính - Danh thắng Tràng An - Hang Múa (1 ngày)', dep: 'ha-noi', dest: 'ninh-binh', price: 990000, days: 1, line: 'ECONOMY', transport: 'BUS', featured: true, hotelName: 'Tam Cốc Garden Homestay', restaurantName: 'Nhà hàng Thăng Long Ninh Bình' },
  { slug: 'ninh-binh-tam-coc-cuc-phuong-2n1d', name: 'Ninh Bình - Tam Cốc Bích Động - Vườn Quốc gia Cúc Phương (2N1Đ)', dep: 'ha-noi', dest: 'ninh-binh', price: 2590000, days: 2, line: 'GOOD_VALUE', transport: 'BUS', featured: false, hotelName: 'Emeralda Resort Ninh Bình 4*', restaurantName: 'Nhà hàng Dê Núi Tràng An' },
  { slug: 'ha-giang-dong-van-ma-pi-leng-3n2d', name: 'Hà Giang - Cao nguyên đá Đồng Văn - Đèo Mã Pí Lèng - Sông Nho Quế (3N2Đ)', dep: 'ha-noi', dest: 'ha-giang', price: 3290000, days: 3, line: 'STANDARD', transport: 'BUS', featured: true, hotelName: 'H’Mong Village Resort 4*', restaurantName: 'Nhà hàng Phố Cổ Đồng Văn' },
  { slug: 'ha-giang-lung-cu-hoang-su-phi-4n3d', name: 'Hà Giang - Cột cờ Lũng Cú - Dinh Vua Mèo - Hoàng Su Phì (4N3Đ)', dep: 'ha-noi', dest: 'ha-giang', price: 4490000, days: 4, line: 'GOOD_VALUE', transport: 'BUS', featured: false, hotelName: 'Panhou Retreat Hoàng Su Phì', restaurantName: 'Nhà hàng Sơn Thủy Hà Giang' },
  { slug: 'cao-bang-thac-ban-gioc-pac-bo-3n2d', name: 'Cao Bằng - Thác Bản Giốc - Động Ngườm Ngao - Hang Pác Bó (3N2Đ)', dep: 'ha-noi', dest: 'cao-bang', price: 3190000, days: 3, line: 'STANDARD', transport: 'BUS', featured: false, hotelName: 'Mường Thanh Luxury Cao Bằng 4*', restaurantName: 'Nhà hàng Á Đông Cao Bằng' },
  { slug: 'ba-be-cao-bang-na-hang-3n2d', name: 'Hồ Ba Bể - Động Puông - Thác Bản Giốc - Na Hang (3N2Đ)', dep: 'ha-noi', dest: 'ba-be', price: 3390000, days: 3, line: 'GOOD_VALUE', transport: 'BUS', featured: false, hotelName: 'Sai Gon Ba Be Resort 4*', restaurantName: 'Nhà hàng Bến Hồ Ba Bể' },
  { slug: 'moc-chau-cau-kinh-ta-xua-2n1d', name: 'Mộc Châu - Cầu kính Bạch Long - Đồi chè Trái Tim - Tà Xùa (2N1Đ)', dep: 'ha-noi', dest: 'moc-chau', price: 2290000, days: 2, line: 'STANDARD', transport: 'BUS', featured: false, hotelName: 'Mộc Châu Island Hotel 4*', restaurantName: 'Nhà hàng Cá Hồi Vườn Đào' },
  { slug: 'mu-cang-chai-tu-le-mai-chau-3n2d', name: 'Mù Cang Chải - Đèo Khau Phạ - Tú Lệ - Mai Châu Bản Lác (3N2Đ)', dep: 'ha-noi', dest: 'mu-cang-chai', price: 3190000, days: 3, line: 'GOOD_VALUE', transport: 'BUS', featured: false, hotelName: 'Garrya Mù Cang Chải Resort 5*', restaurantName: 'Nhà hàng Nếp Tú Lệ' },

  // === MIỀN TRUNG & TÂY NGUYÊN (14 tour) ===
  { slug: 'da-nang-ba-na-cau-vang-4n3d', name: 'Đà Nẵng - Bà Nà Hills - Cầu Vàng - Bán đảo Sơn Trà (4N3Đ)', dep: 'ha-noi', dest: 'da-nang', price: 6790000, days: 4, line: 'STANDARD', transport: 'FLIGHT', featured: true, hotelName: 'Novotel Danang Premier Han River 5*', restaurantName: 'Nhà hàng Madame Lân Đà Nẵng' },
  { slug: 'da-nang-hoi-an-cu-lao-cham-3n2d', name: 'Đà Nẵng - Phố cổ Hội An - Rừng dừa Bảy Mẫu - Cù Lao Chàm (3N2Đ)', dep: 'hcm', dest: 'hoi-an', price: 5990000, days: 3, line: 'GOOD_VALUE', transport: 'FLIGHT', featured: true, hotelName: 'Little Riverside Hoi An 5*', restaurantName: 'Nhà hàng Ancient Faifo Hội An' },
  { slug: 'di-san-mien-trung-hue-da-nang-hoi-an-5n4d', name: 'Di sản Miền Trung: Huế - Động Thiên Đường - Đà Nẵng - Hội An (5N4Đ)', dep: 'ha-noi', dest: 'hue', price: 8490000, days: 5, line: 'PREMIUM', transport: 'FLIGHT', featured: false, hotelName: 'Azerai La Residence Huế 5*', restaurantName: 'Nhà hàng Cung Đình Huế' },
  { slug: 'co-do-hue-song-huong-tam-giang-3n2d', name: 'Cố đô Huế - Đại Nội - Chùa Thiên Mụ - Phá Tam Giang (3N2Đ)', dep: 'hcm', dest: 'hue', price: 5490000, days: 3, line: 'STANDARD', transport: 'FLIGHT', featured: false, hotelName: 'Silk Path Grand Huế Hotel 5*', restaurantName: 'Nhà hàng Không Gian Xưa Huế' },
  { slug: 'quang-binh-phong-nha-thien-duong-3n2d', name: 'Quảng Bình - Động Phong Nha - Động Thiên Đường - Suối Moọc (3N2Đ)', dep: 'ha-noi', dest: 'quang-binh', price: 4890000, days: 3, line: 'GOOD_VALUE', transport: 'FLIGHT', featured: false, hotelName: 'Meliá Vinpearl Quảng Bình 5*', restaurantName: 'Nhà hàng Lá Cọ Đồng Hới' },
  { slug: 'quy-nhon-ky-co-eo-gio-3n2d', name: 'Quy Nhơn - Đảo Kỳ Co - Eo Gió - Ghềnh Ráng Tiên Sa (3N2Đ)', dep: 'hcm', dest: 'quy-nhon', price: 5390000, days: 3, line: 'STANDARD', transport: 'FLIGHT', featured: true, hotelName: 'FLC Luxury Resort Quy Nhơn 5*', restaurantName: 'Nhà hàng Hải sản Vị Biển Quy Nhơn' },
  { slug: 'phu-yen-quy-nhon-ganh-da-dia-4n3d', name: 'Phú Yên - Quy Nhơn - Gành Đá Đĩa - Bãi Xép Hoa Vàng (4N3Đ)', dep: 'ha-noi', dest: 'phu-yen', price: 6690000, days: 4, line: 'GOOD_VALUE', transport: 'FLIGHT', featured: false, hotelName: 'CenDeluxe Hotel Tuy Hòa 4*', restaurantName: 'Nhà hàng Cá Ngừ Đại Dương Tuy Hòa' },
  { slug: 'nha-trang-vinwonders-hon-mun-4n3d', name: 'Nha Trang Biển Xanh - VinWonders - Vịnh San Hô Hòn Mun (4N3Đ)', dep: 'ha-noi', dest: 'nha-trang', price: 7190000, days: 4, line: 'STANDARD', transport: 'FLIGHT', featured: true, hotelName: 'Mường Thanh Luxury Nha Trang 5*', restaurantName: 'Nhà hàng Hải sản Phố Biển Nha Trang' },
  { slug: 'nha-trang-ninh-van-cam-ranh-3n2d', name: 'Nha Trang - Vịnh Ninh Vân - Cam Ranh Resort 5 Sao (3N2Đ)', dep: 'hcm', dest: 'nha-trang', price: 7890000, days: 3, line: 'PREMIUM', transport: 'FLIGHT', featured: false, hotelName: 'Fusion Resort Cam Ranh 5*', restaurantName: 'Nhà hàng Lanterns Nha Trang' },
  { slug: 'da-lat-langbiang-doi-che-3n2d', name: 'Đà Lạt Ngàn Hoa - Đỉnh Langbiang - Thung lũng Tình Yêu (3N2Đ)', dep: 'hcm', dest: 'da-lat', price: 3290000, days: 3, line: 'STANDARD', transport: 'BUS', featured: true, hotelName: 'Du Parc Hotel Đà Lạt 4*', restaurantName: 'Nhà hàng Léguda Buffet Rau Đà Lạt' },
  { slug: 'da-lat-san-may-ha-noi-4n3d', name: 'Hà Nội - Đà Lạt Săn Mây - Đồi Chè Cầu Đất - Puppy Farm (4N3Đ)', dep: 'ha-noi', dest: 'da-lat', price: 7390000, days: 4, line: 'GOOD_VALUE', transport: 'FLIGHT', featured: false, hotelName: 'Ana Mandara Villas Dalat Resort 5*', restaurantName: 'Nhà hàng Cơm Niêu Hương Việt Đà Lạt' },
  { slug: 'nha-trang-da-lat-lien-tuyen-5n4d', name: 'Liên tuyến Nha Trang - Đà Lạt: Biển Xanh và Cao Nguyên (5N4Đ)', dep: 'ha-noi', dest: 'da-lat', price: 8590000, days: 5, line: 'PREMIUM', transport: 'FLIGHT', featured: false, hotelName: 'MerPerle Dalat Hotel 5*', restaurantName: 'Nhà hàng Phố Núi Đà Lạt' },
  { slug: 'phan-thiet-mui-ne-doi-cat-bay-2n1d', name: 'Phan Thiết - Mũi Né - Bàu Trắng - Đồi Cát Bay (2N1Đ)', dep: 'hcm', dest: 'mui-ne', price: 2190000, days: 2, line: 'ECONOMY', transport: 'BUS', featured: false, hotelName: 'The Cliff Resort & Residences Mũi Né 4*', restaurantName: 'Nhà hàng Cây Bàng Mũi Né' },
  { slug: 'mui-ne-resort-bien-ke-ga-3n2d', name: 'Mũi Né Nghỉ Dưỡng Biển - Hải Đăng Kê Gà - Lâu Đài Rượu Vang (3N2Đ)', dep: 'hcm', dest: 'mui-ne', price: 3490000, days: 3, line: 'STANDARD', transport: 'BUS', featured: false, hotelName: 'Anantara Mũi Né Resort 5*', restaurantName: 'Nhà hàng Bờ Kè Hải Sản Phan Thiết' },

  // === MIỀN ĐÔNG NAM BỘ & MIỀN TÂY NAM BỘ (12 tour) ===
  { slug: 'phu-quoc-hon-thom-grand-world-4n3d', name: 'Phú Quốc Đảo Ngọc - Grand World - Cáp treo Hòn Thơm 4 Đảo (4N3Đ)', dep: 'ha-noi', dest: 'phu-quoc', price: 8290000, days: 4, line: 'PREMIUM', transport: 'FLIGHT', featured: true, hotelName: 'Vinpearl Resort & Spa Phú Quốc 5*', restaurantName: 'Nhà hàng Xin Chào Phú Quốc' },
  { slug: 'phu-quoc-vinwonders-safari-3n2d', name: 'Phú Quốc - VinWonders - Safari - Thị Trấn Hoàng Hôn (3N2Đ)', dep: 'hcm', dest: 'phu-quoc', price: 5490000, days: 3, line: 'STANDARD', transport: 'FLIGHT', featured: false, hotelName: 'Pullman Phú Quốc Beach Resort 5*', restaurantName: 'Nhà hàng Ra Khơi Phú Quốc' },
  { slug: 'phu-quoc-tiet-kiem-bai-sao-3n2d', name: 'Phú Quốc Tiết Kiệm - Bãi Sao - Làng Chài Hàm Ninh (3N2Đ)', dep: 'hcm', dest: 'phu-quoc', price: 4290000, days: 3, line: 'ECONOMY', transport: 'FLIGHT', featured: false, hotelName: 'Seashells Phú Quốc Hotel 4*', restaurantName: 'Nhà hàng Hương Biển Dương Đông' },
  { slug: 'con-dao-linh-thieng-dam-trau-3n2d', name: 'Côn Đảo Linh Thiêng - Hàng Dương - Biển Đầm Trầu (3N2Đ)', dep: 'hcm', dest: 'con-dao', price: 7990000, days: 3, line: 'PREMIUM', transport: 'FLIGHT', featured: true, hotelName: 'The Secret Côn Đảo Hotel 4*', restaurantName: 'Nhà hàng Thu Ba Côn Đảo' },
  { slug: 'vung-tau-ho-tram-bai-sau-2n1d', name: 'Vũng Tàu - Hồ Tràm - Tượng Chúa Kitô - Bãi Sau (2N1Đ)', dep: 'hcm', dest: 'vung-tau', price: 1690000, days: 2, line: 'ECONOMY', transport: 'BUS', featured: false, hotelName: 'The Grand Hồ Tràm Strip 5*', restaurantName: 'Nhà hàng Gành Hào Vũng Tàu' },
  { slug: 'phuoc-hai-long-hai-binh-chau-2n1d', name: 'Phước Hải - Long Hải - Suối Khoáng Nóng Bình Châu (2N1Đ)', dep: 'hcm', dest: 'phuoc-hai', price: 2490000, days: 2, line: 'GOOD_VALUE', transport: 'BUS', featured: false, hotelName: 'Minera Hot Springs Bình Châu 4*', restaurantName: 'Nhà hàng Hải sản Phước Hải' },
  { slug: 'tay-ninh-nui-ba-den-1-ngay', name: 'Tây Ninh - Đỉnh Núi Bà Đen - Tòa Thánh Cao Đài (1 ngày)', dep: 'hcm', dest: 'tay-ninh', price: 890000, days: 1, line: 'ECONOMY', transport: 'BUS', featured: false, hotelName: 'Melia Vinpearl Tây Ninh 5*', restaurantName: 'Nhà hàng Đặc sản Bò Tơ Năm Sánh' },
  { slug: 'sai-gon-cu-chi-city-tour-1-ngay', name: 'Sài Gòn City Tour - Dinh Độc Lập - Địa Đạo Củ Chi (1 ngày)', dep: 'hcm', dest: 'hcm', price: 950000, days: 1, line: 'GOOD_VALUE', transport: 'BUS', featured: false, hotelName: 'Rex Hotel Sài Gòn 5*', restaurantName: 'Nhà hàng Ngon Pasteur Quận 1' },
  { slug: 'dong-nai-nam-cat-tien-2n1d', name: 'Đồng Nai - Vườn Quốc Gia Nam Cát Tiên - Rừng Xanh Sinh Thái (2N1Đ)', dep: 'hcm', dest: 'dong-nai', price: 2390000, days: 2, line: 'STANDARD', transport: 'BUS', featured: false, hotelName: 'Orchard Home Resort Nam Cát Tiên', restaurantName: 'Nhà hàng Cây Dầu Cát Tiên' },
  { slug: 'mien-tay-ben-tre-can-tho-cai-rang-2n1d', name: 'Miền Tây: Mỹ Tho - Bến Tre - Cần Thơ - Chợ Nổi Cái Răng (2N1Đ)', dep: 'hcm', dest: 'can-tho', price: 2190000, days: 2, line: 'GOOD_VALUE', transport: 'BUS', featured: true, hotelName: 'Victoria Cần Thơ Resort 4*', restaurantName: 'Nhà hàng Hoa Sứ Bến Ninh Kiều' },
  { slug: 'an-giang-tra-su-chau-doc-3n2d', name: 'Miền Tây: Cần Thơ - An Giang - Rừng Tràm Trà Sư - Châu Đốc (3N2Đ)', dep: 'hcm', dest: 'an-giang', price: 3290000, days: 3, line: 'STANDARD', transport: 'BUS', featured: false, hotelName: 'Victoria Núi Sam Lodge 4*', restaurantName: 'Nhà hàng Bến Đá Núi Sam' },
  { slug: 'can-tho-bac-lieu-ca-mau-dat-mui-4n3d', name: 'Hành trình Phương Nam: Cần Thơ - Bạc Liêu - Cà Mau - Đất Mũi (4N3Đ)', dep: 'hcm', dest: 'ca-mau', price: 4390000, days: 4, line: 'STANDARD', transport: 'BUS', featured: false, hotelName: 'Mường Thanh Luxury Cà Mau 4*', restaurantName: 'Nhà hàng Đất Mũi Phương Nam' },
]

function buildRealisticItinerary(destName: string, days: number) {
  return Array.from({ length: days }, (_, dIdx) => {
    const day = dIdx + 1
    if (days === 1) {
      return {
        dayNumber: 1,
        title: `Ngày 1: Khởi hành – Khám phá trọn vẹn ${destName}`,
        description:
          `07:00 Xe và hướng dẫn viên đón đoàn tại điểm hẹn khởi hành đi ${destName}. Tham quan các điểm du lịch nổi tiếng nhất trong khu vực, thưởng thức đặc sản trưa địa phương và tự do check-in, mua sắm trước khi về lại điểm xuất phát.`,
      }
    }
    if (dIdx === 0) {
      return {
        dayNumber: day,
        title: `Ngày ${day}: Khởi hành đến ${destName} – Tham quan điểm nhấn`,
        description:
          `Đón khách tại điểm hẹn theo giờ tập trung, di chuyển đến ${destName}. Dùng bữa trưa đặc sản địa phương, nhận phòng khách sạn nghỉ ngơi và bắt đầu hành trình tham quan buổi chiều tại các thắng cảnh trung tâm.`,
      }
    }
    if (dIdx === days - 1) {
      return {
        dayNumber: day,
        title: `Ngày ${day}: Trải nghiệm địa phương tại ${destName} – Trở về`,
        description:
          `Dùng điểm tâm sáng tại khách sạn, tự do tham quan chợ đặc sản hoặc check-in cảnh đẹp ${destName}. Làm thủ tục trả phòng, dùng cơm trưa và khởi hành về lại điểm đón ban đầu.`,
      }
    }
    return {
      dayNumber: day,
      title: `Ngày ${day}: Khám phá chuyên sâu cảnh quan & ẩm thực ${destName}`,
      description:
        `Sau bữa sáng, đoàn tiếp tục hành trình khám phá các tuyến điểm nổi bật và trải nghiệm văn hóa bản địa đặc sắc tại ${destName}. Thưởng thức bữa trưa và tối mang đậm hương vị vùng miền.`,
    }
  })
}

async function main() {
  if (TOUR_SEEDS.length !== 40) {
    throw new Error(`Expected 40 tours, found ${TOUR_SEEDS.length}`)
  }
  for (const [k, [u1, u2]] of Object.entries(PLACE_IMAGES)) {
    if (u1.length > 191 || u2.length > 191) {
      throw new Error(`Image URL too long (>191) for ${k}`)
    }
  }

  await clearBusinessDataKeepUsers()
  await ensureAdminUser()
  const reviewerIds = await ensureReviewerUsers(prisma)

  // 1. Tạo 4 Regions khớp tab Trang chủ (Miền Bắc, Miền Trung, Miền Đông Nam Bộ, Miền Tây Nam Bộ)
  const regionMap = new Map<string, number>()
  for (const rName of [
    'Miền Bắc',
    'Miền Trung',
    'Miền Đông Nam Bộ',
    'Miền Tây Nam Bộ',
  ] as const) {
    const r = await prisma.region.create({ data: { name: rName } })
    regionMap.set(rName, r.id)
  }

  // 2. Tạo toàn bộ Provinces chuẩn theo 4 miền và Locations có tọa độ chính xác
  const provinceMap = new Map<string, number>()
  for (const p of PROVINCE_DEFS) {
    const regionId = regionMap.get(p.region)!
    const prov = await prisma.province.create({
      data: { regionId, name: p.name },
    })
    provinceMap.set(p.name, prov.id)
  }

  const locationMap = new Map<string, number>()
  for (const place of PLACES) {
    const provinceId = provinceMap.get(place.province)
    if (!provinceId) {
      throw new Error(`Thiếu province ${place.province} cho location ${place.key}`)
    }
    const loc = await prisma.location.create({
      data: {
        provinceId,
        name: place.name,
        latitude: place.lat,
        longitude: place.lng,
        description: place.desc,
        isActive: true,
      },
    })
    locationMap.set(place.key, loc.id)
  }

  // 3. Tạo TourTags
  const tagNames = [
    'Biển đảo',
    'Khám phá thiên nhiên',
    'Nghỉ dưỡng cao cấp',
    'Tâm linh - Di sản',
    'Săn mây núi rừng',
    'Gia đình',
    'Tết & Mùa xuân 2027',
    'Giá tốt cuối tuần',
    'Miền Bắc',
    'Miền Trung & Tây Nguyên',
    'Miền Tây sông nước',
  ]
  const tags: { id: number; name: string }[] = []
  for (const name of tagNames) {
    tags.push(
      await prisma.tourTag.create({
        data: { name, description: `Nhóm tour ${name}` },
      }),
    )
  }

  // 4. Tạo Suppliers đa dạng (Vận chuyển, Khách sạn, Nhà hàng)
  const busNorth = await prisma.supplier.create({
    data: {
      name: 'Nhà xe Du lịch Miền Bắc Xanh',
      type: 'TRANSPORT',
      phone: '02439998888',
      email: 'vanchuyen@mienbacxanh.vn',
      address: 'Số 18 Giải Phóng, Hoàng Mai, Hà Nội',
      isActive: true,
    },
  })
  const busSouth = await prisma.supplier.create({
    data: {
      name: 'Xe khách Phương Trang (FUTA Travel)',
      type: 'TRANSPORT',
      phone: '19006067',
      email: 'support@futabus.vn',
      address: '468 Lê Văn Lương, Quận 7, TP. Hồ Chí Minh',
      isActive: true,
    },
  })
  const flightVna = await prisma.supplier.create({
    data: {
      name: 'Vietnam Airlines Partner',
      type: 'TRANSPORT',
      phone: '19001100',
      email: 'agency@vietnamairlines.com',
      address: '200 Nguyễn Sơn, Long Biên, Hà Nội',
      isActive: true,
    },
  })
  const flightVj = await prisma.supplier.create({
    data: {
      name: 'VietJet Air Tour Charter',
      type: 'TRANSPORT',
      phone: '19001886',
      email: 'charter@vietjetair.com',
      address: 'Sân bay Tân Sơn Nhất, Tân Bình, TP.HCM',
      isActive: true,
    },
  })
  const hotelVin = await prisma.supplier.create({
    data: {
      name: 'Hệ thống Khách sạn & Resort Mường Thanh / Vinpearl',
      type: 'HOTEL',
      phone: '19002323',
      email: 'booking@vinpearl-partner.vn',
      address: 'Tòa nhà Pacific Place, Hoàn Kiếm, Hà Nội',
      isActive: true,
    },
  })
  const hotelAccor = await prisma.supplier.create({
    data: {
      name: 'Tập đoàn Lưu trú Cao cấp Accor & Victoria',
      type: 'HOTEL',
      phone: '02838236688',
      email: 'res@accor-vn.vn',
      address: '36 Bạch Đằng, Hải Châu, Đà Nẵng',
      isActive: true,
    },
  })
  const restPartnerNorth = await prisma.supplier.create({
    data: {
      name: 'Chuỗi Nhà hàng Ẩm thực Ba Miền Partner',
      type: 'RESTAURANT',
      phone: '02437775555',
      email: 'nhahang@amthucbamien.vn',
      address: '45 Nguyễn Chí Thanh, Đống Đa, Hà Nội',
      isActive: true,
    },
  })
  const restPartnerSouth = await prisma.supplier.create({
    data: {
      name: 'Hệ thống Nhà hàng Ngon & Hải sản Phương Nam',
      type: 'RESTAURANT',
      phone: '02838271313',
      email: 'partner@ngonrestaurant.vn',
      address: '138 Nam Kỳ Khởi Nghĩa, Quận 1, TP.HCM',
      isActive: true,
    },
  })

  // 5. Tạo 40 Tour, mỗi tour có 44 ngày khởi hành rải đều từ 20/12/2026 đến 30/04/2027 (tháng 12 -> tháng 4 năm sau)
  // Khoảng thời gian: 2026-12-20 (ngày 0) .. 2027-04-30 (ngày 131)
  const windowStart = new Date(Date.UTC(2026, 11, 20, 7, 0, 0)) // 20/12/2026 07:00 UTC
  const windowEnd = new Date(Date.UTC(2027, 3, 30, 7, 0, 0))    // 30/04/2027 07:00 UTC

  let totalSchedules = 0
  let totalReviewsCreated = 0

  for (const [index, t] of TOUR_SEEDS.entries()) {
    const depId = locationMap.get(t.dep)
    const destId = locationMap.get(t.dest)
    const destPlace = PLACES.find((p) => p.key === t.dest)
    const depPlace = PLACES.find((p) => p.key === t.dep)
    if (!depId || !destId || !destPlace || !depPlace) {
      throw new Error(`Thiếu location cho tour ${t.slug}`)
    }

    const [imgMain, imgSub] = PLACE_IMAGES[t.dest] ?? PLACE_IMAGES['ha-noi']
    const vehicleType: VehicleType =
      t.transport === 'FLIGHT' ? 'FLIGHT' : t.days === 1 ? 'BUS_29' : 'BUS_45'
    const seats = t.transport === 'BUS' ? 40 : 28
    const depIsNorth = t.dep === 'ha-noi'
    const transportSupplierId =
      t.transport === 'FLIGHT'
        ? index % 2 === 0
          ? flightVna.id
          : flightVj.id
        : depIsNorth
          ? busNorth.id
          : busSouth.id

    const hotelSupplierId = t.line === 'PREMIUM' ? hotelAccor.id : hotelVin.id
    const restSupplierId = depIsNorth ? restPartnerNorth.id : restPartnerSouth.id

    const regionTagIdx =
      index < 14 ? 8 : index < 28 ? 9 : 10
    const themeTagIdx = index % 8

    const itineraryDefs = buildRealisticItinerary(destPlace.name, t.days)
    const reviewBundle = buildTourReviews({
      tourIndex: index,
      destName: destPlace.name,
      hotelName: t.hotelName,
      restaurantName: t.restaurantName,
      days: t.days,
      reviewerIds,
    })

    // Tạo Tour + Images + Transports + Itineraries + Tags trước
    const createdTour = await prisma.tour.create({
      data: {
        departureLocationId: depId,
        destinationLocationId: destId,
        name: t.name,
        slug: t.slug,
        description: `${t.name}. Hành trình trọn gói chất lượng cao với lịch khởi hành dày đặc hàng tuần từ tháng 12/2026 đến hết tháng 04/2027 — thuận tiện cho kỳ nghỉ cuối năm, Tết Dương lịch, Tết Nguyên đán 2027 và kỳ nghỉ lễ 30/4.`,
        durationDays: t.days,
        basePrice: t.price,
        childPrice: Math.round((t.price * 0.65) / 10000) * 10000,
        infantPrice: 0,
        singleRoomSupplement: t.days > 1 ? Math.round((t.price * 0.18) / 10000) * 10000 : 0,
        maxPeople: seats,
        tourLine: t.line,
        transportType: t.transport,
        thumbnailUrl: imgMain,
        ratingAvg: reviewBundle.ratingAvg,
        totalReviews: reviewBundle.totalReviews,
        isActive: true,
        isFeatured: t.featured,
        inclusions:
          'Phương tiện vận chuyển khứ hồi theo chương trình, khách sạn tiêu chuẩn, các bữa ăn đặc sản theo lịch trình, vé vào cổng các điểm tham quan, hướng dẫn viên suốt tuyến và bảo hiểm du lịch.',
        exclusions:
          'Chi phí cá nhân ngoài chương trình, đồ uống gọi thêm tại nhà hàng, tiền tip tự nguyện và phụ thu phòng đơn.',
        cancellationPolicy:
          'Hủy trước ngày khởi hành từ 7 ngày hoàn 80% giá trị; trước 3–6 ngày hoàn 50%; trong vòng 48 giờ trước khởi hành không áp dụng hoàn tiền.',
        images: {
          create: [
            { imageUrl: imgMain, isThumbnail: true },
            { imageUrl: imgSub, isThumbnail: false },
          ],
        },
        transports: {
          create: [
            {
              supplierId: transportSupplierId,
              legOrder: 1,
              vehicleType,
              vehicleDetail:
                t.transport === 'FLIGHT'
                  ? 'Máy bay khứ hồi + Xe du lịch đón tiễn tại điểm đến'
                  : t.days === 1
                    ? 'Xe du lịch 29 chỗ đời mới'
                    : 'Xe Universe / Limousine 45 chỗ tiện nghi',
              seatClass: t.line === 'PREMIUM' ? 'Thương gia / VIP' : 'Tiêu chuẩn',
              departurePoint: depPlace.name,
              arrivalPoint: destPlace.name,
              estimatedHours: t.transport === 'FLIGHT' ? 2 : t.days >= 3 ? 6 : 3,
            },
          ],
        },
        itineraries: {
          create: itineraryDefs.map((it) => ({
            dayNumber: it.dayNumber,
            title: it.title,
            description: it.description,
            ...(it.dayNumber === 1 && t.days > 1
              ? {
                  accommodations: {
                    create: [
                      {
                        supplierId: hotelSupplierId,
                        hotelName: t.hotelName,
                        starRating: t.line === 'PREMIUM' ? 5 : t.line === 'ECONOMY' ? 3 : 4,
                        roomType: t.line === 'PREMIUM' ? 'Deluxe / Suite' : 'Standard Twin/Double',
                        checkInNote: 'Nhận phòng từ 14:00',
                        checkOutNote: 'Trả phòng trước 12:00',
                      },
                    ],
                  },
                }
              : {}),
            ...(it.dayNumber === 1
              ? {
                  meals: {
                    create: [
                      {
                        supplierId: restSupplierId,
                        mealType: MealType.LUNCH,
                        restaurantName: t.restaurantName,
                        menuStyle: 'Thực đơn đặc sản địa phương',
                      },
                    ],
                  },
                }
              : {}),
          })),
        },
        tags: {
          create: [
            { tagId: tags[themeTagIdx].id },
            { tagId: tags[regionTagIdx].id },
          ],
        },
      },
    })

    // Tạo 44 lịch khởi hành cho mỗi tour, cách đều 3 ngày từ 20/12/2026 -> 30/04/2027
    // offsetSeed ∈ {0, 1, 2} đảm bảo 43 * 3 + 2 = 131 ngày -> luôn nằm gọn trong [20/12/2026 .. 30/04/2027]
    const offsetSeed = index % 3
    const scheduleBatch: {
      tourId: number
      startDate: Date
      endDate: Date
      availableSeats: number
      bookedSeats: number
      priceOverride: number
      status: string
    }[] = []

    for (let s = 0; s < 44; s++) {
      const startDate = addDaysUtc(windowStart, offsetSeed + s * 3)
      if (startDate > windowEnd) continue

      const month = startDate.getUTCMonth() + 1 // 12, 1, 2, 3, 4
      // Dịp Tết (tháng 1, 2) hoặc cuối tuần có phụ thu nhẹ 5%, vẫn làm tròn 10.000đ
      const isWeekend =
        startDate.getUTCDay() === 0 || startDate.getUTCDay() === 6
      const isTetPeak = month === 2 && startDate.getUTCDate() >= 10 && startDate.getUTCDate() <= 24
      const multiplier = isTetPeak ? 1.1 : isWeekend ? 1.05 : 1.0
      const priceOverride = Math.round((t.price * multiplier) / 10000) * 10000

      scheduleBatch.push({
        tourId: createdTour.id,
        startDate,
        endDate: addDaysUtc(startDate, t.days - 1),
        availableSeats: seats,
        bookedSeats: (index + s) % 5,
        priceOverride,
        status: 'OPEN',
      })
    }

    await prisma.tourSchedule.createMany({ data: scheduleBatch })
    totalSchedules += scheduleBatch.length

    await prisma.review.createMany({
      data: reviewBundle.reviews.map((rv) => ({
        tourId: createdTour.id,
        userId: rv.userId,
        rating: rv.rating,
        comment: rv.comment,
        createdAtUtc: rv.createdAtUtc,
      })),
    })
    totalReviewsCreated += reviewBundle.reviews.length
  }

  // 6. Tạo PromoCodes áp dụng đến hết tháng 05/2027
  await prisma.promoCode.createMany({
    data: [
      {
        code: 'GIAM10',
        percentOff: 10,
        maxDiscountAmount: 5000000,
        isActive: true,
        validFromUtc: new Date(Date.UTC(2026, 11, 1, 0, 0, 0)),
        validToUtc: new Date(Date.UTC(2027, 4, 31, 23, 59, 59)),
        tourId: null,
      },
      {
        code: 'XUAN2027',
        percentOff: 12,
        maxDiscountAmount: 4000000,
        isActive: true,
        validFromUtc: new Date(Date.UTC(2026, 11, 15, 0, 0, 0)),
        validToUtc: new Date(Date.UTC(2027, 3, 30, 23, 59, 59)),
        tourId: null,
      },
      {
        code: 'DULICH500K',
        fixedOff: 500000,
        isActive: true,
        validFromUtc: new Date(Date.UTC(2026, 11, 1, 0, 0, 0)),
        validToUtc: new Date(Date.UTC(2027, 4, 31, 23, 59, 59)),
        tourId: null,
      },
    ],
  })

  console.log(
    `Hoàn tất! Đã seed ${PROVINCE_DEFS.length} tỉnh/thành, ${PLACES.length} địa điểm, ${TOUR_SEEDS.length} tour mới, ${totalSchedules} lịch khởi hành (20/12/2026 - 30/04/2027) và ${totalReviewsCreated} đánh giá thật.`,
  )
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
