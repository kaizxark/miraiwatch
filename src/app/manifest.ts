import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MiraiWatch — Watch English Anime",
    short_name: "MiraiWatch",
    description:
      "Fast cinema-grade anime streaming in 1080p HLS with English subtitles, connected seasons, and intro skip.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    prefer_related_applications: false,
    orientation: "any",
    background_color: "#07090f",
    theme_color: "#07090f",
    categories: ["entertainment", "video"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
    shortcuts: [
      {
        name: "Browse Action Anime",
        short_name: "Action",
        url: "/search?genre=Action",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Search Anime",
        short_name: "Search",
        url: "/search",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
