"use client";

import { XIcon } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldError } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { isWebUrl } from "@/lib/convert/document";
import type { ConvertErrorCode } from "@/lib/convert/errors";
import type { Article } from "@/lib/convert/extract";

import { ArticleView } from "./article-view";
import { ExportMenu } from "./export-menu";
import { ThemeToggle } from "./theme-toggle";

const FAILED = "페이지를 가져오지 못했습니다";
const ERRORS: Record<Exclude<ConvertErrorCode, "invalid-url">, [title: string, reason: string]> = {
  "no-content": [
    "본문을 추출할 수 없는 페이지입니다",
    "로그인이 필요하거나 JavaScript로 화면을 그리는 페이지는 지원하지 않습니다. 다른 주소를 입력해 보세요.",
  ],
  timeout: [FAILED, "페이지가 시간 안에 응답하지 않았습니다. 잠시 후 다시 시도해 주세요."],
  blocked: [FAILED, "내부 네트워크처럼 접근할 수 없는 주소입니다. 공개된 웹 페이지 주소를 입력해 주세요."],
  "too-large": [FAILED, "페이지가 너무 큽니다. 5MB가 넘는 페이지는 변환할 수 없습니다."],
  "bad-status": [FAILED, "사이트가 오류를 응답했습니다. 주소를 확인하거나 잠시 후 다시 시도해 주세요."],
  "not-html": [FAILED, "웹 페이지가 아닙니다. HTML 문서 주소를 입력해 주세요."],
  "fetch-failed": [FAILED, "사이트에 연결하지 못했습니다. 주소를 확인하고 다시 시도해 주세요."],
};
const UNKNOWN: [string, string] = [FAILED, "네트워크 상태를 확인하고 다시 시도해 주세요."];

type State =
  | { status: "idle" | "invalid" | "loading" }
  | { status: "done"; article: Article }
  | { status: "error"; message: [string, string] };

export function Converter() {
  const [url, setUrl] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });
  const request = useRef<AbortController>(null);
  const input = useRef<HTMLInputElement>(null);

  async function convert(event: FormEvent) {
    event.preventDefault();
    request.current?.abort();
    if (!isWebUrl(url)) return setState({ status: "invalid" });

    const controller = new AbortController();
    request.current = controller;
    setState({ status: "loading" });

    let next: State;
    try {
      const response = await fetch("/api/convert", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
        signal: controller.signal,
      });
      const body = await response.json();
      next = response.ok
        ? { status: "done", article: body as Article }
        : { status: "error", message: ERRORS[body.error as keyof typeof ERRORS] ?? UNKNOWN };
    } catch {
      next = { status: "error", message: UNKNOWN };
    }
    // 지우기나 새 변환 뒤에 도착한 결과는 버린다.
    if (!controller.signal.aborted) setState(next);
  }

  function clear() {
    request.current?.abort();
    setUrl("");
    setState({ status: "idle" });
    input.current?.focus();
  }

  const invalid = state.status === "invalid";
  const loading = state.status === "loading";

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-heading text-lg font-semibold tracking-tight">URL → Markdown</h1>
        <div className="flex items-center gap-1">
          <ExportMenu article={state.status === "done" ? state.article : null} />
          <ThemeToggle />
        </div>
      </header>

      <form noValidate onSubmit={convert}>
        <Field data-invalid={invalid || undefined}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <InputGroup className="sm:flex-1">
              <InputGroupInput
                ref={input}
                inputMode="url"
                autoComplete="off"
                aria-label="웹 페이지 주소"
                aria-invalid={invalid}
                placeholder="https://example.com/article"
                value={url}
                onChange={(event) => {
                  setUrl(event.target.value);
                  if (invalid) setState({ status: "idle" });
                }}
              />
              {(url || state.status !== "idle") && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="icon-xs" aria-label="지우기" onClick={clear}>
                    <XIcon />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
            <Button type="submit" disabled={loading}>
              {loading ? "변환 중…" : "변환"}
            </Button>
          </div>
          {invalid && <FieldError>http:// 또는 https://로 시작하는 웹 페이지 주소를 입력하세요.</FieldError>}
        </Field>
      </form>

      {state.status === "idle" && (
        <p className="text-sm text-muted-foreground">웹 페이지 주소를 붙여넣으면 본문만 Markdown으로 바꿔 드립니다.</p>
      )}
      {loading && (
        <Card role="status" aria-label="변환 중" aria-busy="true">
          <CardContent>
            <Skeleton className="h-6 w-3/5" />
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3.5" />
            <Skeleton className="h-3.5" />
            <Skeleton className="h-3.5 w-4/5" />
          </CardContent>
        </Card>
      )}
      {state.status === "error" && (
        <Alert>
          <AlertTitle className="text-destructive">{state.message[0]}</AlertTitle>
          <AlertDescription>{state.message[1]}</AlertDescription>
        </Alert>
      )}
      {state.status === "done" && <ArticleView article={state.article} />}
    </main>
  );
}
