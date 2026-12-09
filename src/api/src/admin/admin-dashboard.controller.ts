import { Controller, Get, Query, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { RolesGuard } from '../../common/guards/roles.guard'
import { Roles } from '../../common/decorators/roles.decorator'
import { AdminDashboardService } from './admin-dashboard.service'

@Controller('admin/dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'STAFF')
export class AdminDashboardController {
  constructor(private readonly dashboard: AdminDashboardService) {}

  /** Thá»‘ng kÃª + chuá»—i doanh thu + top tour â€” lá»c theo ngÃ y / thÃ¡ng / nÄƒm */
  @Get('stats')
  stats(
    @Query('granularity') granularity?: string,
    @Query('start') start?: string,
    @Query('end') end?: string,
    @Query('year') year?: string,
    @Query('yearFrom') yearFrom?: string,
    @Query('yearTo') yearTo?: string,
  ) {
    const g = granularity === 'day' || granularity === 'month' || granularity === 'year'
      ? granularity
      : 'month'
    return this.dashboard.getStats({
      granularity: g,
      start,
      end,
      year,
      yearFrom,
      yearTo,
    })
  }

  /** Báo cáo thống kê chuyên sâu + đối soát doanh thu, cổng thanh toán, voucher */
  @Get('report')
  report(
    @Query('granularity') granularity?: string,
    @Query('start') start?: string,
    @Query('end') end?: string,
    @Query('year') year?: string,
    @Query('yearFrom') yearFrom?: string,
    @Query('yearTo') yearTo?: string,
  ) {
    const g =
      granularity === 'day' || granularity === 'month' || granularity === 'year'
        ? granularity
        : 'month'
    return this.dashboard.getReport({
      granularity: g,
      start,
      end,
      year,
      yearFrom,
      yearTo,
    })
  }
}
