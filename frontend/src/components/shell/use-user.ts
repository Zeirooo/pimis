import { useSuspenseQuery } from "@tanstack/react-query";
import { meQuery } from "@/api/queries";

/** Pengguna yang sedang masuk. Datanya sudah dimuat oleh rute `_app`. */
export const useUser = () => useSuspenseQuery(meQuery()).data;
