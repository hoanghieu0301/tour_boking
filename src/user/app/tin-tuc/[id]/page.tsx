import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Compass, Tag } from "lucide-react";
import { SimplePageBanner } from "@/components/simple-page-banner";
import { API_BASE_URL } from "@/lib/env";

export const dynamic = "force-dynamic";

type NewsArticleDetail = {
  id: number;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  thumbnailUrl: string | null;
  category: string | null;
  publishedAtUtc: string | null;
  createdAtUtc: string;
};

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

async function fetchArticle(slugOrId: string): Promise<NewsArticleDetail | null> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/news/${encodeURIComponent(slugOrId)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    return (await res.json()) as NewsArticleDetail;
  } catch {
    return null;
  }
}

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const article = await fetchArticle(id);

  if (!article) {
    notFound();
  }

  const dateLabel = formatDateVi(article.publishedAtUtc || article.createdAtUtc);
  const paragraphs = article.content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <>
      <SimplePageBanner title="Chi tiết tin tức" />

      <article className="mx-auto max-w-[900px] px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href="/tin-tuc"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#008273] hover:text-[#006b5e]"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại danh sách tin tức
        </Link>

        <header className="mb-6">
          <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-[#6d675c]">
            {article.category ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#008273]/10 px-3 py-1 font-semibold text-[#008273]">
                <Tag className="h-3.5 w-3.5" />
                {article.category}
              </span>
            ) : null}
            {dateLabel ? (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-[#008273]" />
                Đăng ngày {dateLabel}
              </span>
            ) : null}
          </div>

          <h1 className="text-2xl font-bold leading-tight text-[#1e1e1e] sm:text-3xl">
            {article.title}
          </h1>

          {article.summary ? (
            <p className="mt-4 rounded-xl border-l-4 border-[#008273] bg-[#f7f4ec] px-4 py-3 text-base leading-relaxed text-[#3d3a35]">
              {article.summary}
            </p>
          ) : null}
        </header>

        {article.thumbnailUrl ? (
          <div className="mb-8 overflow-hidden rounded-2xl border border-[#e5dfd3] bg-[#efeae0]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={article.thumbnailUrl}
              alt={article.title}
              className="max-h-[460px] w-full object-cover"
            />
          </div>
        ) : null}

        <div className="space-y-4 text-base leading-relaxed text-[#2b2926]">
          {paragraphs.map((block, index) => (
            <p key={index} className="whitespace-pre-line">
              {block}
            </p>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#e5dfd3] bg-[#f7f4ec] p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-[#1e1e1e]">
              Sẵn sàng cho chuyến đi tiếp theo?
            </h2>
            <p className="mt-1 text-sm text-[#57524a]">
              Khám phá các tour du lịch chọn lọc với lịch khởi hành linh hoạt.
            </p>
          </div>
          <Link
            href="/tours"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#008273] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#006b5e]"
          >
            <Compass className="h-4 w-4" />
            Xem các tour nổi bật
          </Link>
        </div>
      </article>
    </>
  );
}
