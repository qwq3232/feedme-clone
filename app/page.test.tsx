import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import Home from "@/app/page";

const article = {
  title: "파일이 앱보다 오래 남는다",
  author: "Steph Ango",
  url: "https://example.com/post",
  markdown:
    "## 소제목\n\n- 하나\n\n> 인용\n\n```\ncode\n```\n\n|a|b|\n|-|-|\n|1|2|\n\n[링크](https://example.com/x) [나쁜 링크](javascript:alert(1))\n\n<script>window.pwned = 1</script><img src=x onerror=alert(1)>\n\n<table><tr><th rowspan=\"2\">병합</th></tr></table>",
};

const writeText = vi.fn();
const open = vi.fn();
const fetchMock = vi.fn();

beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined);
  open.mockReset().mockReturnValue({});
  fetchMock.mockReset().mockImplementation(async () => Response.json(article));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("open", open);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
});
afterEach(() => vi.unstubAllGlobals());

const input = () => screen.getByRole("textbox", { name: "웹 페이지 주소" });
const exportButton = () => screen.getByRole("button", { name: /내보내기/ });

function submit(url: string) {
  fireEvent.change(input(), { target: { value: url } });
  fireEvent.click(screen.getByRole("button", { name: /^변환/ }));
}

async function convert() {
  submit(article.url);
  await screen.findByRole("heading", { level: 2, name: article.title });
}

async function openMenu() {
  fireEvent.click(exportButton());
  return screen.findByRole("dialog", { name: "내보내기" });
}

describe("입력과 변환", () => {
  test("웹 주소가 아니면 요청하지 않고 안내한다", () => {
    render(<Home />);
    submit("example.com");
    expect(screen.getByRole("alert")).toHaveTextContent("http:// 또는 https://");
    expect(input()).toHaveAttribute("aria-invalid", "true");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("변환 중에는 로딩 자리표시가 보이고 변환 버튼이 비활성이다", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    render(<Home />);
    submit(article.url);
    expect(screen.getByRole("status", { name: "변환 중" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^변환/ })).toBeDisabled();
  });

  test("결과에 제목, 저자, 원본 주소, 본문이 보인다", async () => {
    render(<Home />);
    expect(exportButton()).toBeDisabled();
    await convert();
    expect(screen.getByText("Steph Ango")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "example.com/post" })).toHaveAttribute("href", article.url);
    expect(screen.getByRole("heading", { name: "소제목" })).toBeInTheDocument();
    expect(exportButton()).toBeEnabled();
  });

  test.each([
    ["no-content", "본문을 추출할 수 없는 페이지입니다"],
    ["timeout", "시간 안에 응답하지 않았습니다"],
    ["blocked", "접근할 수 없는 주소입니다"],
    ["too-large", "페이지가 너무 큽니다"],
    ["bad-status", "오류를 응답했습니다"],
    ["not-html", "웹 페이지가 아닙니다"],
    ["fetch-failed", "연결하지 못했습니다"],
  ])("%s 실패는 이유를 알려 주고 다시 시도할 수 있다", async (code, message) => {
    fetchMock.mockImplementation(async () => Response.json({ error: code }, { status: 422 }));
    render(<Home />);
    submit(article.url);
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("button", { name: /^변환/ })).toBeEnabled();
  });

  test("서버가 JSON이 아닌 오류를 돌려줘도 안내가 보인다", async () => {
    fetchMock.mockImplementation(async () => new Response("<html>502</html>", { status: 502 }));
    render(<Home />);
    submit(article.url);
    expect(await screen.findByRole("alert")).toHaveTextContent("페이지를 가져오지 못했습니다");
  });

  test("지우면 처음 상태가 되고 늦게 온 결과는 나타나지 않는다", async () => {
    let resolve!: (response: Response) => void;
    fetchMock.mockReturnValue(new Promise((done) => (resolve = done)));
    render(<Home />);
    submit(article.url);
    fireEvent.click(screen.getByRole("button", { name: "지우기" }));
    await act(async () => resolve(Response.json(article)));
    expect(input()).toHaveValue("");
    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "변환 중" })).not.toBeInTheDocument();
    expect(exportButton()).toBeDisabled();
  });
});

describe("렌더링", () => {
  test("Markdown 형식을 갖춰 보이고 원본의 스크립트는 남지 않는다", async () => {
    const { container } = render(<Home />);
    await convert();
    for (const selector of ["ul li", "blockquote", "pre code", "table td", "th[rowspan='2']"]) {
      expect(container.querySelector(selector), selector).not.toBeNull();
    }
    expect(screen.getByRole("link", { name: "링크" })).toHaveAttribute("href", "https://example.com/x");
    expect(container.querySelector("script, [onerror], a[href^='javascript']")).toBeNull();
  });
});

describe("내보내기", () => {
  const document = "# 파일이 앱보다 오래 남는다\n\n- 저자: Steph Ango\n- 원본: https://example.com/post\n\n## 소제목";

  test("복사하기는 프롬프트 없이 Markdown을 복사하고 알린 뒤 닫는다", async () => {
    render(<Home />);
    await convert();
    await openMenu();
    fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));
    expect(screen.getByRole("dialog", { name: "내보내기" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "복사하기" }));
    expect(writeText.mock.calls[0][0].startsWith(document)).toBe(true);
    expect((await screen.findAllByText("Markdown을 복사했습니다.")).length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "내보내기" })).not.toBeInTheDocument());
  });

  test("복사에 실패하면 성공 안내 없이 실패를 알린다", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    render(<Home />);
    await convert();
    await openMenu();
    fireEvent.click(screen.getByRole("button", { name: "복사하기" }));
    expect((await screen.findAllByText(/복사하지 못했습니다/)).length).toBeGreaterThan(0);
    expect(screen.queryByText("Markdown을 복사했습니다.")).not.toBeInTheDocument();
  });

  test.each([
    ["ChatGPT", "https://chatgpt.com/"],
    ["Claude", "https://claude.ai/new"],
  ])("%s로 열기는 프롬프트와 본문을 복사하고 새 채팅을 연다", async (service, url) => {
    render(<Home />);
    await convert();
    await openMenu();
    fireEvent.click(screen.getByRole("button", { name: "한국어로 번역해줘" }));
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`${service}로 열기`) }));
    expect(writeText.mock.calls[0][0].startsWith(`한국어로 번역해줘\n\n${document}`)).toBe(true);
    expect(open).toHaveBeenCalledWith(url, "_blank");
    expect((await screen.findAllByText(new RegExp(`${service} 입력창에 붙여넣으세요`))).length).toBeGreaterThan(0);
  });

  test.each([
    ["핵심만 뽑아줘", "핵심만 뽑아줘\n\n# "],
    ["", "# "],
  ])("직접 입력 %j 로 열면 본문 앞이 %j 로 시작한다", async (prompt, prefix) => {
    render(<Home />);
    await convert();
    await openMenu();
    fireEvent.click(screen.getByRole("button", { name: "직접 입력" }));
    fireEvent.change(screen.getByRole("textbox", { name: "직접 입력 프롬프트" }), { target: { value: prompt } });
    fireEvent.click(screen.getByRole("button", { name: /Claude로 열기/ }));
    expect(writeText.mock.calls[0][0].startsWith(prefix)).toBe(true);
  });

  test(".md 다운로드는 제목으로 만든 이름의 파일을 저장한다", async () => {
    const createObjectURL = vi.fn((_blob: Blob) => "blob:x");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    let downloaded = "";
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloaded = this.download;
    });
    render(<Home />);
    await convert();
    await openMenu();
    fireEvent.click(screen.getByRole("button", { name: ".md 다운로드" }));
    expect(downloaded).toBe("파일이 앱보다 오래 남는다.md");
    expect((await createObjectURL.mock.calls[0][0].text()).startsWith(document)).toBe(true);
    click.mockRestore();
  });
});

test("다크모드 토글은 테마를 바꾸고 저장한다", () => {
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: "다크모드 전환" }));
  expect(window.document.documentElement).toHaveClass("dark");
  expect(localStorage.getItem("theme")).toBe("dark");
  fireEvent.click(screen.getByRole("button", { name: "다크모드 전환" }));
  expect(window.document.documentElement).not.toHaveClass("dark");
  expect(localStorage.getItem("theme")).toBe("light");
});
