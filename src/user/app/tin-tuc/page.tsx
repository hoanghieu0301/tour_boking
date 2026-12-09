import Link from "next/link";
import { CalendarDays, Newspaper, Search, ArrowRight } from "lucide-react";
import { MotionInView } from "@/components/motion-in-view";
import { SimplePageBanner } from "@/components/simple-page-banner";
import { API_BASE_URL } from "@/lib/env";

export const dynamic = "force-dynamic";

type NewsArticleItem = {
  id: number;
  title: string;
  slug: string;
  summary: string | null;
  thumbnailUrl: string | null;
  category: string | null;
  publishedAtUtc: string | null;
  createdAtUtc: string;
};

type NewsListPayload = {
  items: NewsArticleItem[];
  total: number;
  page: number;
  pageSize: number;
};

const CATEGORIES = [
  "Tất cả",
  "Cẩm nang du lịch",
  "Điểm đến nổi bật",
  "Khám phá",
  "Kinh nghiệm phượt",
];

function formatDateVi(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

async function fetchPublicNews(params: {
  page: number;
  category?: string;
  search?: string;
}): Promise<NewsListPayload> {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: "9",
  });
  if (params.category && params.category !== "Tất cả") {
    qs.set("category", params.category);
  }
  if (params.search?.trim()) {
    qs.set("search", params.search.trim());
  }

  try {
    const res = await fetch(`${API_BASE_URL}/news?${qs.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) {
      return { items: [], total: 0, page: params.page, pageSize: 9 };
    }
    return (await res.json()) as NewsListPayload;
  } catch {
    return { items: [], total: 0, page: params.page, pageSize: 9 };
  }
}

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const activeCategory = sp.category?.trim() || "Tất cả";
  const search = sp.search?.trim() || "";
  const page = Math.max(1, Number(sp.page) || 1);

  const data = await fetchPublicNews({
    page,
    category: activeCategory,
    search,
  });

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  const buildUrl = (next: { category?: string; search?: string; page?: number }) => {
    const q = new URLSearchParams();
    const cat = next.category !== undefined ? next.category : activeCategory;
    const s = next.search !== undefined ? next.search : search;
    const p = next.page ?? 1;
    if (cat && cat !== "Tất cả") q.set("category", cat);
    if (s) q.set("search", s);
    if (p > 1) q.set("page", String(p));
    const qs = q.toString();
    return qs ? `/tin-tuc?${qs}` : "/tin-tuc";
  };

  return (
    <>
      <SimplePageBanner title="Tin tức" />

      <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:px-8">
        <MotionInView className="mb-8 flex flex-col gap-4 rounded-2xl border border-[#e5dfd3] bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <Link
                  key={cat}
                  href={buildUrl({ category: cat, page: 1 })}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[#008273] text-white"
                      : "bg-[#f5f2eb] text-[#3d3a35] hover:bg-[#e8e3d7]"
                  }`}
                >
                  {cat}
                </Link>
              );
            })}
          </div>

          <form action="/tin-tuc" method="GET" className="flex w-full gap-2 lg:w-80">
            {activeCategory !== "Tất cả" ? (
              <input type="hidden" name="category" value={activeCategory} />
            ) : null}
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b655c]" />
              <input
                type="text"
                name="search"
                defaultValue={search}
                placeholder="Tìm bài viết du lịch..."
                className="w-full rounded-xl border border-[#ddd6c8] bg-[#faf8f4] py-2 pl-9 pr-3 text-sm text-[#1e1e1e] outline-none focus:border-[#008273]"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-[#008273] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#006b5e]"
            >
              Tìm
            </button>
          </form>
        </MotionInView>

        {data.items.length === 0 ? (
          <MotionInView className="rounded-2xl border border-[#e5dfd3] bg-white px-6 py-16 text-center">
            <Newspaper className="mx-auto mb-3 h-10 w-10 text-[#008273]/70" />
            <h2 className="text-lg font-semibold text-[#1e1e1e]">
              Chưa có bài viết phù hợp
            </h2>
            <p className="mt-2 text-sm text-[#5f5a52]">
              {search || activeCategory !== "Tất cả"
                ? "Thử xóa bộ lọc hoặc tìm với từ khóa khác."
                : "Các bài viết cẩm nang du lịch đang được cập nhật."}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              {search || activeCategory !== "Tất cả" ? (
                <Link
                  href="/tin-tuc"
                  className="inline-flex rounded-xl border border-[#008273] px-5 py-2.5 text-sm font-semibold text-[#008273] hover:bg-[#008273]/5"
                >
                  Xem tất cả tin tức
                </Link>
              ) : null}
              <Link
                href="/tours"
                className="inline-flex rounded-xl bg-[#008273] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#006b5e]"
              >
                Khám phá tour
              </Link>
            </div>
          </MotionInView>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((item) => {
                const href = `/tin-tuc/${encodeURIComponent(item.slug || String(item.id))}`;
                const dateLabel = formatDateVi(item.publishedAtUtc || item.createdAtUtc);
                return (
                  <article
                    key={item.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#e5dfd3] bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <Link href={href} className="relative block aspect-[16/10] overflow-hidden bg-[#efeae0]">
                      {item.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#8a8275]">
                          <Newspaper className="h-10 w-10" />
                        </div>
                      )}
                      {item.category ? (
                        <span className="absolute left-3 top-3 rounded-full bg-[#008273]/90 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                          {item.category}
                        </span>
                      ) : null}
                    </Link>

                    <div className="flex flex-1 flex-col p-5">
                      {dateLabel ? (
                        <div className="mb-2 flex items-center gap-1.5 text-xs text-[#726b60]">
                          <CalendarDays className="h-3.5 w-3.5 text-[#008273]" />
                          <span>{dateLabel}</span>
                        </div>
                      ) : null}

                      <h2 className="line-clamp-2 text-lg font-bold leading-snug text-[#1e1e1e] transition-colors group-hover:text-[#008273]">
                        <Link href={href}>{item.title}</Link>
                      </h2>

                      {item.summary ? (
                        <p className="mt-2.5 line-clamp-3 flex-1 text-sm leading-relaxed text-[#57524a]">
                          {item.summary}
                        </p>
                      ) : (
                        <div className="flex-1" />
                      )}

                      <div className="mt-4 border-t border-[#f0ece3] pt-3">
                        <Link
                          href={href}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#008273] transition-colors hover:text-[#006b5e]"
                        >
                          Đọc chi tiết
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {totalPages > 1 ? (
              <div className="mt-10 flex items-center justify-center gap-2">
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((p) => (
                  <Link
                    key={p}
                    href={buildUrl({ page: p })}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg text-sm font-semibold transition-colors ${
                      p === page
                        ? "bg-[#008273] text-white"
                        : "border border-[#ddd6c8] bg-white text-[#3d3a35] hover:bg-[#f5f2eb]"
                    }`}
                  >
                    {p}
                  </Link>
                ))}
              </div>
            ) : null}
          </>
        )}
      </section>
    </>
  );
}
