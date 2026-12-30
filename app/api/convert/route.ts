import { isWebUrl } from "@/lib/convert/document";
import { ConvertError, type ConvertErrorCode } from "@/lib/convert/errors";
import { extractArticle, toFetchUrl } from "@/lib/convert/extract";
import { fetchPage } from "@/lib/convert/fetch-page";

export const maxDuration = 30;

const MAX_URL_LENGTH = 2048;

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const input = (body as { url?: unknown } | null)?.url;

  if (typeof input !== "string" || input.length > MAX_URL_LENGTH || !isWebUrl(input)) {
    return failure("invalid-url", 400);
  }

  try {
    const url = input.trim();
    const fetchUrl = toFetchUrl(url);
    const page = await fetchPage(fetchUrl);
    const article = await extractArticle(page.html, page.url);
    // 가져오는 주소를 바꾼 경우에도 원본 주소는 입력한 그대로 보여 준다.
    return Response.json(fetchUrl === url ? article : { ...article, url });
  } catch (error) {
    if (error instanceof ConvertError) return failure(error.code, 422);
    console.error("convert failed", error);
    return failure("no-content", 422);
  }
}

function failure(code: ConvertErrorCode, status: number) {
  return Response.json({ error: code }, { status });
}
