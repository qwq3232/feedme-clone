import { expect, test } from "vitest";

import { isBlockedAddress } from "./address";

test.each([
  "127.0.0.1", "0.0.0.0", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.0.1",
  "169.254.169.254", "100.64.0.1", "224.0.0.1", "255.255.255.255",
  "::1", "::", "fe80::1", "fc00::1", "fd00:ec2::254", "ff02::1",
  "::ffff:127.0.0.1", "::ffff:a9fe:a9fe", "64:ff9b::7f00:1", "2002:7f00:1::", "not-an-ip",
])("내부·특수 주소 %s 는 막는다", (address) => {
  expect(isBlockedAddress(address)).toBe(true);
});

test.each(["8.8.8.8", "1.1.1.1", "172.32.0.1", "2606:4700:4700::1111"])(
  "공개 주소 %s 는 허용한다",
  (address) => expect(isBlockedAddress(address)).toBe(false),
);
