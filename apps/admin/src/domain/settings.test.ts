import { describe, expect, it } from "vitest"
import { sender } from "../../tests/fixtures"
import { changedLabels, cleanSettings, listOf, type Settings, settingsErrors } from "./settings"

const good: Settings = { ...sender, prefix: "SS" }
const errors = (change: Partial<Settings>) => settingsErrors({ ...good, ...change })

describe("settings errors", () => {
  it("accepts complete details, with the optional ones left out", () => {
    expect(errors({})).toEqual({})
    expect(errors({ swift: "", website: "", instagram: "", youtube: "", signature: null })).toEqual({})
  })
  it.each([
    [{ name: " " }, { name: "Add the name." }],
    [{ address: "" }, { address: "Add the address." }],
    [{ pan: "ABCDE1234" }, { pan: "A PAN has 10 characters. This has 9." }],
    [{ pan: "ABCDE12345" }, { pan: "This PAN has a typo." }],
    [{ mobile: "900000000" }, { mobile: "A mobile number has 10 digits. This has 9." }],
    [{ email: "asha@example" }, { email: "Enter the full email address." }],
    [{ accountNo: "0123456" }, { accountNo: "An account number has 9 to 18 digits. This has 7." }],
    [{ ifsc: "EXAM000001" }, { ifsc: "An IFSC code has 11 characters. This has 10." }],
    [{ ifsc: "EXAM1000001" }, { ifsc: "This IFSC code has a typo." }],
    [{ swift: "EXAMINBBX" }, { swift: "A SWIFT code has 8 or 11 characters. This has 9." }],
    [{ prefix: "" }, { prefix: "Add the prefix." }],
    [{ prefix: "ABCDEF" }, { prefix: "A prefix has 1 to 5 letters." }],
    [{ prefix: "S1" }, { prefix: "A prefix has 1 to 5 letters." }],
  ])("%j", (change, expected) => expect(errors(change)).toEqual(expected))
  it("asks for every required field when nothing is filled in", () => {
    const empty = Object.fromEntries(Object.keys(good).map((key) => [key, ""])) as unknown as Settings
    expect(Object.keys(settingsErrors({ ...empty, signature: null }))).toEqual([
      "name",
      "pan",
      "address",
      "mobile",
      "email",
      "bank",
      "branch",
      "accountNo",
      "ifsc",
      "accountType",
      "prefix",
    ])
  })
})

describe("tidying what was typed", () => {
  it.each([
    [{ mobile: "+91 90000 00000" }, { mobile: "9000000000" }],
    [{ accountNo: "0000 0000 0012 34" }, { accountNo: "00000000001234" }],
    [{ ifsc: "exam 0000001" }, { ifsc: "EXAM0000001" }],
    [{ prefix: " ss " }, { prefix: "SS" }],
    [{ website: "https://example.com/" }, { website: "example.com" }],
    [{ instagram: "https://www.instagram.com/ashaexample/" }, { instagram: "@ashaexample" }],
    [{ youtube: "youtube.com/@ashaexample?x=1" }, { youtube: "@ashaexample" }],
    [{ instagram: "@" }, { instagram: "" }],
    [{ name: " Asha Example " }, { name: "Asha Example" }],
  ])("%j", (change, expected) => expect(cleanSettings({ ...good, ...change })).toMatchObject(expected))
})

describe("naming the changed fields", () => {
  it("lists them in page order", () => {
    expect(changedLabels(good, { ...good, ifsc: "X", branch: "Y" })).toEqual(["Branch", "IFSC code"])
    expect(changedLabels(good, { ...good, signature: null })).toEqual(["Signature"])
    expect(changedLabels(good, structuredClone(good))).toEqual([])
  })
  it("reads as a sentence", () => {
    expect(listOf(["Branch"])).toBe("Branch")
    expect(listOf(["Branch", "IFSC code"])).toBe("Branch and IFSC code")
    expect(listOf(["Name", "Branch", "IFSC code"])).toBe("Name, Branch and IFSC code")
    expect(listOf(["Name", "Address", "Bank", "Branch", "IFSC code"])).toBe("Name, Address and 3 more fields")
  })
})
