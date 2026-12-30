import { describe, expect, it } from "vitest";
import { onlyAllowed } from "./index";

describe("onlyAllowed", () => {
  it("membuang alamat, judul, dan isi yang tidak ada di daftar", () => {
    expect(
      onlyAllowed({
        halaman: "/inventori/$id",
        peran: "staf",
        $current_url: "https://pimis.example/inventori/med-4412",
        $pathname: "/inventori/med-4412",
        $referrer: "https://pimis.example/",
        title: "Amoxicillin 500 mg, PIMIS",
        nama: "Dimas Arya",
        jumlah: 20,
      }),
    ).toEqual({ halaman: "/inventori/$id", peran: "staf" });
  });
});
