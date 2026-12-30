import Markdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { Article } from "@/lib/convert/extract";

export function ArticleView({ article }: { article: Article }) {
  return (
    <Card>
      <CardHeader>
        <h2 className="font-heading text-2xl leading-snug font-semibold tracking-tight wrap-anywhere">
          {article.title}
        </h2>
        <CardDescription className="flex flex-wrap gap-x-1 wrap-anywhere">
          {article.author && (
            <>
              <span>{article.author}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <a href={article.url} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
            {displayUrl(article.url)}
          </a>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Separator />
        <div className="markdown">
          {/* 복잡한 표는 원시 HTML로 오므로 해석하되, 반드시 sanitize를 거친다. */}
          <Markdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeRaw, rehypeSanitize]}
            // 각주 id의 접두사는 sanitize가 한 번만 붙인다.
            remarkRehypeOptions={{ clobberPrefix: "" }}
            components={{
              a: ({ node: _node, href, ...props }) =>
                href?.startsWith("#") ? (
                  <a href={href.startsWith("#user-content-") ? href : `#user-content-${href.slice(1)}`} {...props} />
                ) : (
                  <a href={href} target="_blank" rel="noopener noreferrer" {...props} />
                ),
              // 일부 이미지 서버는 다른 사이트의 referrer를 거절한다.
              img: ({ node: _node, alt, ...props }) => (
                // eslint-disable-next-line @next/next/no-img-element -- 임의의 외부 이미지라 최적화 대상이 아니다.
                <img alt={alt ?? ""} referrerPolicy="no-referrer" loading="lazy" {...props} />
              ),
              table: ({ node: _node, ...props }) => (
                <div className="overflow-x-auto">
                  <table {...props} />
                </div>
              ),
            }}
          >
            {article.markdown}
          </Markdown>
        </div>
      </CardContent>
    </Card>
  );
}

function displayUrl(url: string) {
  const bare = url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  try {
    return decodeURI(bare);
  } catch {
    return bare;
  }
}
