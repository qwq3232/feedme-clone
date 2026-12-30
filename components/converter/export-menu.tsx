"use client";

import { ArrowUpRightIcon, ChevronDownIcon, CopyIcon, DownloadIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { toFileName, toMarkdownDocument, withPrompt } from "@/lib/convert/document";
import type { Article } from "@/lib/convert/extract";

const CUSTOM = "직접 입력";
const PROMPTS = ["없음", "요약해줘", "한국어로 번역해줘", "쉽게 설명해줘", CUSTOM];
// 본문은 길어서 URL에 담지 않고, 복사한 뒤 새 채팅을 연다.
const SERVICES = [
  { name: "ChatGPT", url: "https://chatgpt.com/" },
  { name: "Claude", url: "https://claude.ai/new" },
];
const COPY_FAILED = "클립보드에 복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요.";

export function ExportMenu({ article }: { article: Article | null }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(PROMPTS[0]);
  const [custom, setCustom] = useState("");

  const prompt = selected === CUSTOM ? custom : selected === PROMPTS[0] ? "" : selected;

  async function copy() {
    setOpen(false);
    const ok = await writeClipboard(toMarkdownDocument(article!));
    toast.add(ok ? { title: "Markdown을 복사했습니다.", type: "success" } : { title: COPY_FAILED, type: "error" });
  }

  async function openIn({ name, url }: (typeof SERVICES)[number]) {
    setOpen(false);
    // 새 창이 포커스를 가져가기 전에 복사를 시작하고, 팝업 차단을 피해 바로 연다.
    const copying = writeClipboard(withPrompt(prompt, toMarkdownDocument(article!)));
    const tab = window.open(url, "_blank");
    if (tab) tab.opener = null;

    if (!(await copying)) {
      toast.add({ title: COPY_FAILED, type: "error" });
    } else if (!tab) {
      toast.add({ title: `복사했지만 새 창이 차단되었습니다. ${name}를 직접 열어 붙여넣으세요.`, type: "warning" });
    } else {
      toast.add({ title: `복사했습니다. 열린 ${name} 입력창에 붙여넣으세요 (Ctrl+V).`, type: "success" });
    }
  }

  function download() {
    setOpen(false);
    const name = toFileName(article!.title);
    const href = URL.createObjectURL(
      new Blob([toMarkdownDocument(article!)], { type: "text/markdown;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = href;
    link.download = name;
    link.click();
    // 바로 해제하면 브라우저가 파일을 읽기 전에 내려받기가 취소될 수 있다.
    setTimeout(() => URL.revokeObjectURL(href), 10_000);
    toast.add({ title: `${name} 파일을 내려받았습니다.`, type: "success" });
  }

  return (
    <Popover open={open && article !== null} onOpenChange={setOpen}>
      <PopoverTrigger disabled={!article} render={<Button variant="outline" />}>
        내보내기
        <ChevronDownIcon data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-(--available-height) w-90 max-w-(--available-width) overflow-y-auto">
        <PopoverTitle className="sr-only">내보내기</PopoverTitle>
        <p className="text-muted-foreground">앞에 붙일 프롬프트 (ChatGPT·Claude로 열 때)</p>
        <ToggleGroup
          aria-label="프롬프트"
          variant="chip"
          size="sm"
          className="w-full flex-wrap"
          value={[selected]}
          // 이미 고른 항목을 다시 누르면 빈 배열이 온다. 항상 하나는 고른 상태로 둔다.
          onValueChange={([next]) => next && setSelected(next as string)}
        >
          {PROMPTS.map((item) => (
            <ToggleGroupItem key={item} value={item}>
              {item}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {selected === CUSTOM && (
          <Input
            autoFocus
            aria-label="직접 입력 프롬프트"
            placeholder="예: 핵심 주장 3가지만 뽑아줘"
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
          />
        )}
        <div className="flex flex-wrap gap-2">
          {SERVICES.map((service) => (
            <Button key={service.name} className="flex-1" onClick={() => openIn(service)}>
              {service.name}로 열기
              <ArrowUpRightIcon data-icon="inline-end" />
            </Button>
          ))}
        </div>
        <Separator />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="flex-1" onClick={copy}>
            <CopyIcon data-icon="inline-start" />
            복사하기
          </Button>
          <Button variant="outline" className="flex-1" onClick={download}>
            <DownloadIcon data-icon="inline-start" />
            .md 다운로드
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
