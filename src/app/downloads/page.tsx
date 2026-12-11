import type { Metadata } from "next";
import DownloadLibraryClient from "@/components/DownloadLibraryClient";

export const metadata: Metadata = {
  title: "Downloads — MiraiWatch",
  description: "Manage anime episodes saved in this browser on MiraiWatch.",
};

export default function DownloadsPage() {
  return <DownloadLibraryClient />;
}
