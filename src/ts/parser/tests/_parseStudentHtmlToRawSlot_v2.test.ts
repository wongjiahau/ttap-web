const last = require("lodash.last");
const uniqWith = require("lodash.uniqwith");
import * as fs from "fs";
import ParseStudentHtmlToRawSlot_v2 from "../parseStudentHtmlToRawSlot_v2";
import { IsRawSlotEquals } from "../parseFgoHtmlToRawSlot";

describe("ParseStudentHtmlToRawSlot_v2", () => {
  const html = fs.readFileSync("./testData/student-2020-Sept.html").toString();
  const rawSlots = ParseStudentHtmlToRawSlot_v2(html);
  it("should not contain duplicates", () => {
    const uniques = uniqWith(rawSlots, IsRawSlotEquals);
    expect(uniques.length).toEqual(rawSlots.length);
  });

  it("case 1", () => {
    const slot = rawSlots.find((slot) => slot.Uid === 76);
    expect(slot).toEqual({
      Uid: 76,
      SubjectCode: "UALL3033",
      SubjectName: "PUBLIC SPEAKING AND ORAL PRESENTATION",
      Number: "55",
      Type: "L",
      Group: "1",
      TimePeriod: "10:00 AM - 12:00 PM",
      Day: "Tue",
      WeekNumber: "1-7",
      Room: "To be arranged",
      CreditHour: "3.00",
      ClassMode: "OTL",
    });
  });

  it("case 2", () => {
    expect(rawSlots[0]).toEqual({
      Uid: 0,
      SubjectCode: "MPU3113",
      SubjectName: "HUBUNGAN ETNIK (FOR LOCAL STUDENTS)",
      Number: "1",
      Type: "L",
      Group: "2",
      TimePeriod: "08:00 AM - 11:00 AM",
      Day: "Tue",
      WeekNumber: "1-7",
      Room: "To be arranged",
      CreditHour: "3.00",
      ClassMode: "OTL",
      ClassSize: "130",
      Remark: "",
    });

    expect(last(rawSlots)).toEqual({
      Uid: 148,
      SubjectCode: "UKTC1013",
      SubjectName: "CROSS CULTURAL MANAGEMENT",
      Number: "115",
      Type: "T",
      Group: "3",
      TimePeriod: "01:00 PM - 03:00 PM",
      Day: "Tue",
      WeekNumber: "1-7",
      Room: "To be arranged",
      CreditHour: "3.00",
      ClassMode: "OTL",
      ClassSize: "20",
      Remark: "",
    });
  });

  it("case 3", () => {
    const maxSlotNumber = 115; // The slot number of the last slot

    // By counting occurence of subRows in the raw HTML by running `document.querySelectorAll("[id^=subRow]").length`
    const numberOfSubSlots = 34;

    expect(rawSlots).toHaveLength(maxSlotNumber + numberOfSubSlots);
  });

  it("should be able to parse subjects noted with 'Subject to change'", () => {
    const html = fs
      .readFileSync("./testData/unitreg-2023-04-25-ng-kai-en.html")
      .toString();

    const rawSlots = ParseStudentHtmlToRawSlot_v2(html);

    const assert = (
      subjectCode: string,
      lectureCount: number,
      tutorialCount: number
    ) => {
      const slots = rawSlots.filter(
        (rawSlot) => rawSlot.SubjectCode === subjectCode
      );
      expect(slots.filter((slot) => slot.Type === "L")).toHaveLength(
        lectureCount
      );
      expect(slots.filter((slot) => slot.Type === "T")).toHaveLength(
        tutorialCount
      );
    };

    // The following subjects are noted with "Subject to change" in the page
    assert("UALJ2013", 1, 2);
    assert("UBFB3743", 1, 1);
    assert("UBFF2033", 1, 2);
    assert("UBFF2083", 1, 3);
    assert("UBFF3713", 1, 2);
    assert("UBFF3763", 1, 2);
    assert("UBFF3983", 1, 3);
    assert("UBFF3993", 1, 4);
    assert("UBFF4014", 1, 3);
  });

  describe("subject header with multi-line 'Additional Information' and 'No record found!!!' rows", () => {
    const html = fs
      .readFileSync(
        "./testData/unitreg-2026-12-07-multi-line-additional-info.html"
      )
      .toString();
    const rawSlots = ParseStudentHtmlToRawSlot_v2(html);

    const countByType = (subjectCode: string) => {
      const slots = rawSlots.filter((s) => s.SubjectCode === subjectCode);
      return {
        L: slots.filter((s) => s.Type === "L").length,
        T: slots.filter((s) => s.Type === "T").length,
        total: slots.length,
      };
    };

    it("parses subjects without additional information", () => {
      expect(countByType("MPU33053")).toEqual({ L: 1, T: 1, total: 2 });
      expect(countByType("UAPP2023")).toEqual({ L: 1, T: 1, total: 2 });
    });

    it("parses subject with 1 line of additional information", () => {
      expect(countByType("UAPP1063")).toEqual({ L: 1, T: 2, total: 3 });
    });

    it("parses subject with 3 lines of additional information", () => {
      expect(countByType("UAPP2013")).toEqual({ L: 1, T: 3, total: 4 });
    });

    it("does not leak the multi-line header into the previous subject", () => {
      expect(countByType("UAPP1093")).toEqual({ L: 1, T: 3, total: 4 });
    });

    it("does not produce slots for 'No record found!!!' rows", () => {
      expect(countByType("MPU33063").total).toEqual(0);
      expect(countByType("UBMH2013").total).toEqual(0);
      expect(
        rawSlots.filter((s) => s.Number.includes("No record found"))
      ).toHaveLength(0);
    });

    it("only produces slots with valid time periods", () => {
      expect(rawSlots).toHaveLength(15);
      rawSlots.forEach((slot) =>
        expect(slot.TimePeriod).toMatch(
          /^\d{2}:\d{2} [AP]M - \d{2}:\d{2} [AP]M$/
        )
      );
    });

    it("parses slot fields correctly", () => {
      const slot = rawSlots.find((s) => s.Number === "41");
      expect(slot).toMatchObject({
        SubjectCode: "UAPP2013",
        SubjectName: "PSYCHOLOGICAL TESTING AND MEASUREMENT",
        CreditHour: "3.00",
        Type: "T",
        Group: "2",
        ClassMode: "Physical",
        ClassSize: "22",
        Day: "Tue",
        TimePeriod: "11:00 AM - 12:00 PM",
        WeekNumber: "1-14",
        Room: "N103",
      });
    });
  });
});
