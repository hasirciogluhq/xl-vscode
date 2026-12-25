import { expect, test } from "bun:test";
import { runnables } from "../src/runnables";

test("the entry and the inline tests are found, comments and strings are not", () => {
  const source = `/* @test fn no() { } */
// @test fn neither() { }
@test fn addWorks() { }
@allow(W0601)
@test
fn onItsOwnLine() {
    local s = "@test fn text() { }"
}
@inline fn plain() { }
@init fn boot() { }
export unsafe fn other() { }
@entry fn main(argc: i32, argv: **u8) -> i32 { return 0 }
`;
  expect(runnables(source)).toEqual([
    { kind: "test", name: "addWorks", line: 2 },
    { kind: "test", name: "onItsOwnLine", line: 5 },
    { kind: "entry", name: "main", line: 11 },
  ]);
});
